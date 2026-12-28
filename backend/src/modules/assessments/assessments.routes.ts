import { Router } from 'express';
import { EnrollmentStatus, NotificationType, QuestionStatus, RoleName } from '@prisma/client';
import crypto from 'crypto';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { authenticate } from '../../middleware/auth';
import { requireRoles } from '../../middleware/rbac';
import { validateBody } from '../../middleware/validate';
import { recordAudit } from '../../middleware/audit';
import { badRequest, notFound } from '../../utils/errors';

export const assessmentsRouter = Router();
assessmentsRouter.use(authenticate);

const addQuestionSchema = z.object({
  prompt: z.string().min(5).max(1000),
  options: z.array(z.string().min(1)).min(2).max(6),
  correctIndex: z.number().int().min(0),
  explanation: z.string().max(1000).optional().nullable(),
  sourceRef: z.string().max(250).optional().nullable(),
  points: z.number().int().min(1).max(10).optional(),
});

const submitSchema = z.object({
  answers: z.record(z.string(), z.number().int().min(0)),
  durationSec: z.number().int().min(0).optional(),
});

assessmentsRouter.get('/:id', async (req, res, next) => {
  try {
    const isEditor = ([RoleName.SUPER_ADMIN, RoleName.BANK_ADMIN, RoleName.TRAINER] as RoleName[]).includes(req.user!.role);

    const assessment = await prisma.assessment.findUnique({
      where: { id: req.params.id },
      include: {
        course: { select: { id: true, code: true, title: true, category: true, passScore: true } },
        questions: {
          where: isEditor ? {} : { status: QuestionStatus.APPROVED },
          orderBy: { createdAt: 'asc' },
        },
      },
    });
    if (!assessment) throw notFound('Assessment not found');

    const mySubmissions = await prisma.submission.findMany({
      where: { assessmentId: assessment.id, userId: req.user!.id },
      orderBy: { submittedAt: 'desc' },
    });

    // Security: NEVER leak correctIndex to learners taking an assessment
    const safeQuestions = assessment.questions.map((q) => {
      if (isEditor) return q;
      const { correctIndex: _hidden, explanation: _exp, ...rest } = q;
      return rest;
    });

    res.json({
      assessment: {
        ...assessment,
        questions: safeQuestions,
      },
      mySubmissions,
    });
  } catch (err) {
    next(err);
  }
});

assessmentsRouter.get('/by-course/:courseId', async (req, res, next) => {
  try {
    const assessment = await prisma.assessment.findFirst({
      where: { courseId: req.params.courseId },
      include: { _count: { select: { questions: true } } },
    });
    if (!assessment) throw notFound('Assessment not found for course');
    res.json({ assessment });
  } catch (err) {
    next(err);
  }
});

assessmentsRouter.post(
  '/:id/questions',
  requireRoles(RoleName.SUPER_ADMIN, RoleName.BANK_ADMIN, RoleName.TRAINER),
  validateBody(addQuestionSchema),
  async (req, res, next) => {
    try {
      if (req.body.correctIndex >= req.body.options.length) {
        throw badRequest('correctIndex must refer to an existing option');
      }
      const question = await prisma.question.create({
        data: {
          assessmentId: req.params.id,
          prompt: req.body.prompt,
          options: req.body.options,
          correctIndex: req.body.correctIndex,
          explanation: req.body.explanation ?? null,
          sourceRef: req.body.sourceRef ?? null,
          points: req.body.points ?? 1,
          isAiGenerated: false,
          status: QuestionStatus.APPROVED,
        },
      });
      res.status(201).json({ question });
    } catch (err) {
      next(err);
    }
  }
);

assessmentsRouter.patch(
  '/questions/:questionId/status',
  requireRoles(RoleName.SUPER_ADMIN, RoleName.BANK_ADMIN, RoleName.TRAINER),
  async (req, res, next) => {
    try {
      const status = String(req.body.status || '').toUpperCase() as QuestionStatus;
      if (!Object.values(QuestionStatus).includes(status)) {
        throw badRequest('Status must be DRAFT, APPROVED, or REJECTED');
      }
      const question = await prisma.question.update({
        where: { id: req.params.questionId },
        data: { status },
      });
      await recordAudit({
        actorId: req.user!.id,
        action: `QUESTION_${status}`,
        entityType: 'Question',
        entityId: question.id,
        summary: `Trainer marked question as ${status}`,
        ipAddress: req.ip,
      });
      res.json({ question });
    } catch (err) {
      next(err);
    }
  }
);

assessmentsRouter.post('/:id/submit', validateBody(submitSchema), async (req, res, next) => {
  try {
    const assessment = await prisma.assessment.findUnique({
      where: { id: req.params.id },
      include: {
        course: true,
        questions: { where: { status: QuestionStatus.APPROVED }, orderBy: { createdAt: 'asc' } },
      },
    });
    if (!assessment) throw notFound('Assessment not found');
    if (assessment.questions.length === 0) {
      throw badRequest('This assessment has no approved questions yet');
    }

    const previousAttempts = await prisma.submission.count({
      where: { assessmentId: assessment.id, userId: req.user!.id },
    });

    let correctCount = 0;
    let totalPoints = 0;
    let earnedPoints = 0;

    const feedback = assessment.questions.map((q) => {
      const selected = req.body.answers[q.id];
      const isCorrect = selected === q.correctIndex;
      totalPoints += q.points;
      if (isCorrect) {
        correctCount++;
        earnedPoints += q.points;
      }
      return {
        questionId: q.id,
        prompt: q.prompt,
        selectedIndex: selected ?? null,
        correctIndex: q.correctIndex,
        isCorrect,
        explanation: q.explanation,
        sourceRef: q.sourceRef,
      };
    });

    const score = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 0;
    const passed = score >= assessment.passScore;

    const submission = await prisma.submission.create({
      data: {
        assessmentId: assessment.id,
        userId: req.user!.id,
        answers: req.body.answers,
        score,
        correctCount,
        totalQuestions: assessment.questions.length,
        passed,
        attemptNumber: previousAttempts + 1,
        durationSec: req.body.durationSec ?? 0,
      },
    });

    let certificate = null;
    if (passed) {
      await prisma.enrollment.upsert({
        where: { userId_courseId: { userId: req.user!.id, courseId: assessment.courseId } },
        update: {
          status: EnrollmentStatus.COMPLETED,
          progressPercent: 100,
          completedAt: new Date(),
        },
        create: {
          userId: req.user!.id,
          courseId: assessment.courseId,
          status: EnrollmentStatus.COMPLETED,
          isMandatory: assessment.course.isMandatory,
          progressPercent: 100,
          startedAt: new Date(),
          completedAt: new Date(),
        },
      });

      const certNum = `BS-${new Date().getFullYear()}-${assessment.course.code.slice(0, 3)}-${Math.floor(100000 + Math.random() * 900000)}`;
      const vCode = `VRF-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

      certificate = await prisma.certificate.upsert({
        where: { userId_courseId: { userId: req.user!.id, courseId: assessment.courseId } },
        update: { score: Math.max(score, 0) },
        create: {
          certificateNumber: certNum,
          userId: req.user!.id,
          courseId: assessment.courseId,
          score,
          issuedAt: new Date(),
          expiresAt: new Date(Date.now() + 365 * 86400000),
          verificationCode: vCode,
        },
      });

      await prisma.notification.create({
        data: {
          userId: req.user!.id,
          type: NotificationType.CERTIFICATE_ISSUED,
          title: `Certificate Earned: ${assessment.course.code}`,
          message: `You passed "${assessment.course.title}" with ${score}%! Your certificate is ready to download.`,
          link: '/certificates',
        },
      });

      await recordAudit({
        actorId: req.user!.id,
        action: 'CERTIFICATE_ISSUED',
        entityType: 'Certificate',
        entityId: certificate.id,
        summary: `Issued certificate ${certificate.certificateNumber} for ${assessment.course.code} (${score}%)`,
        ipAddress: req.ip,
      });
    } else {
      await prisma.notification.create({
        data: {
          userId: req.user!.id,
          type: NotificationType.ASSESSMENT_GRADED,
          title: `Assessment Result: ${assessment.course.code}`,
          message: `You scored ${score}% (pass threshold: ${assessment.passScore}%). Review lesson materials and try again.`,
          link: `/assessments/${assessment.id}`,
        },
      });
    }

    res.status(201).json({
      submission,
      passed,
      score,
      passScore: assessment.passScore,
      feedback,
      certificate,
    });
  } catch (err) {
    next(err);
  }
});

assessmentsRouter.get(
  '/submissions/recent',
  requireRoles(RoleName.SUPER_ADMIN, RoleName.BANK_ADMIN, RoleName.TRAINER, RoleName.BRANCH_MANAGER),
  async (req, res, next) => {
    try {
      const where: any = {};
      if (req.user!.role === RoleName.BRANCH_MANAGER && req.user!.branchId) {
        where.user = { branchId: req.user!.branchId };
      }
      const submissions = await prisma.submission.findMany({
        where,
        include: {
          user: { select: { id: true, fullName: true, employeeCode: true, branch: { select: { name: true, code: true } } } },
          assessment: { select: { id: true, title: true, passScore: true, course: { select: { id: true, code: true, title: true } } } },
        },
        orderBy: { submittedAt: 'desc' },
        take: 50,
      });
      res.json({ submissions });
    } catch (err) {
      next(err);
    }
  }
);
