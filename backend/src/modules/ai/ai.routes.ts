import { Router } from 'express';
import { AIInteractionType, EnrollmentStatus, QuestionStatus, RoleName } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { authenticate } from '../../middleware/auth';
import { requireRoles } from '../../middleware/rbac';
import { validateBody } from '../../middleware/validate';
import { recordAudit } from '../../middleware/audit';
import { notFound } from '../../utils/errors';
import { env } from '../../config/env';
import { CourseSourceChunk, generateDraftQuizQuestions, generateGroundedAnswer } from './aiService';

export const aiRouter = Router();
aiRouter.use(authenticate);

aiRouter.get('/status', (_req, res) => {
  res.json({
    provider: env.AI_PROVIDER === 'openai' && env.OPENAI_API_KEY ? 'openai' : 'demo',
    demoMode: !(env.AI_PROVIDER === 'openai' && env.OPENAI_API_KEY),
    requireHumanApproval: true,
    note: 'AI outputs are grounded strictly in authorized course materials. No real KYC, AML, fraud, or lending decisions are performed.',
  });
});

const chatSchema = z.object({
  question: z.string().min(3).max(1000),
  courseId: z.string().optional(),
});

aiRouter.post('/assistant', validateBody(chatSchema), async (req, res, next) => {
  try {
    const { question, courseId } = req.body;

    // Restrict answers strictly to the user's authorized learning content
    let courseWhere: any = { status: 'PUBLISHED' };
    if (req.user!.role === RoleName.EMPLOYEE) {
      const enrollments = await prisma.enrollment.findMany({
        where: { userId: req.user!.id },
        select: { courseId: true },
      });
      const allowedIds = enrollments.map((e) => e.courseId);
      if (courseId) {
        courseWhere = { id: allowedIds.includes(courseId) ? courseId : '__none__' };
      } else {
        courseWhere = { id: { in: allowedIds } };
      }
    } else if (courseId) {
      courseWhere = { id: courseId };
    }

    const courses = await prisma.course.findMany({
      where: courseWhere,
      include: {
        modules: {
          include: { lessons: { orderBy: { orderIndex: 'asc' } } },
          orderBy: { orderIndex: 'asc' },
        },
      },
    });

    const chunks: CourseSourceChunk[] = [];
    for (const c of courses) {
      for (const m of c.modules) {
        for (const l of m.lessons) {
          chunks.push({
            courseId: c.id,
            courseCode: c.code,
            courseTitle: c.title,
            moduleTitle: m.title,
            lessonTitle: l.title,
            content: l.contentBody,
          });
        }
      }
    }

    const result = await generateGroundedAnswer(question, chunks);

    await prisma.aIInteraction.create({
      data: {
        userId: req.user!.id,
        courseId: courseId || null,
        interactionType: AIInteractionType.ASSISTANT_CHAT,
        prompt: question,
        response: result.answer,
        sources: result.sources,
        provider: result.provider,
      },
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
});

aiRouter.get('/history', async (req, res, next) => {
  try {
    const interactions = await prisma.aIInteraction.findMany({
      where: { userId: req.user!.id, interactionType: AIInteractionType.ASSISTANT_CHAT },
      orderBy: { createdAt: 'desc' },
      take: 25,
    });
    res.json({ interactions });
  } catch (err) {
    next(err);
  }
});

const quizGenSchema = z.object({
  courseId: z.string(),
  count: z.number().int().min(1).max(6).optional(),
});

aiRouter.post(
  '/generate-quiz',
  requireRoles(RoleName.SUPER_ADMIN, RoleName.BANK_ADMIN, RoleName.TRAINER),
  validateBody(quizGenSchema),
  async (req, res, next) => {
    try {
      const course = await prisma.course.findUnique({
        where: { id: req.body.courseId },
        include: {
          modules: { include: { lessons: { orderBy: { orderIndex: 'asc' } } }, orderBy: { orderIndex: 'asc' } },
          assessments: { take: 1 },
        },
      });
      if (!course) throw notFound('Course not found');

      let assessment = course.assessments[0];
      if (!assessment) {
        assessment = await prisma.assessment.create({
          data: {
            courseId: course.id,
            title: `${course.title} Assessment`,
            passScore: course.passScore,
          },
        });
      }

      const chunks: CourseSourceChunk[] = [];
      for (const m of course.modules) {
        for (const l of m.lessons) {
          chunks.push({
            courseId: course.id,
            courseCode: course.code,
            courseTitle: course.title,
            moduleTitle: m.title,
            lessonTitle: l.title,
            content: l.contentBody,
          });
        }
      }

      const { questions, provider } = await generateDraftQuizQuestions(
        course.code,
        course.title,
        chunks,
        req.body.count ?? 3
      );

      // Save STRICTLY as DRAFT requiring human Trainer approval before publishing
      const created = [];
      for (const q of questions) {
        const rec = await prisma.question.create({
          data: {
            assessmentId: assessment.id,
            prompt: q.prompt,
            options: q.options,
            correctIndex: q.correctIndex,
            explanation: q.explanation,
            sourceRef: q.sourceRef,
            isAiGenerated: true,
            status: QuestionStatus.DRAFT,
          },
        });
        created.push(rec);
      }

      await prisma.aIInteraction.create({
        data: {
          userId: req.user!.id,
          courseId: course.id,
          interactionType: AIInteractionType.QUIZ_GENERATION,
          prompt: `Generate ${questions.length} draft MCQs for ${course.code}`,
          response: `Created ${created.length} DRAFT questions pending trainer approval.`,
          provider,
          approved: false,
        },
      });

      await recordAudit({
        actorId: req.user!.id,
        action: 'AI_QUIZ_GENERATED',
        entityType: 'Assessment',
        entityId: assessment.id,
        summary: `Generated ${created.length} draft AI MCQ(s) for ${course.code} (awaiting human approval)`,
        ipAddress: req.ip,
      });

      res.status(201).json({
        assessmentId: assessment.id,
        provider,
        draftQuestions: created,
        message: 'Draft questions saved. Trainer review and approval is required before publishing to learners.',
      });
    } catch (err) {
      next(err);
    }
  }
);

aiRouter.get('/skill-gaps', async (req, res, next) => {
  try {
    const targetUserId =
      req.query.userId && req.user!.role !== RoleName.EMPLOYEE ? String(req.query.userId) : req.user!.id;

    const [enrollments, submissions, allCourses] = await Promise.all([
      prisma.enrollment.findMany({
        where: { userId: targetUserId },
        include: { course: true },
      }),
      prisma.submission.findMany({
        where: { userId: targetUserId },
        include: { assessment: { include: { course: true } } },
        orderBy: { submittedAt: 'desc' },
      }),
      prisma.course.findMany({ where: { status: 'PUBLISHED' } }),
    ]);

    const gaps: Array<{
      courseId: string;
      courseCode: string;
      courseTitle: string;
      category: string;
      severity: 'HIGH' | 'MEDIUM' | 'LOW';
      reason: string;
      recommendedAction: string;
      latestScore: number | null;
      progressPercent: number;
    }> = [];

    for (const e of enrollments) {
      const courseSubs = submissions.filter((s) => s.assessment.courseId === e.courseId);
      const latest = courseSubs[0] ?? null;

      if (e.status === EnrollmentStatus.OVERDUE) {
        gaps.push({
          courseId: e.courseId,
          courseCode: e.course.code,
          courseTitle: e.course.title,
          category: e.course.category,
          severity: 'HIGH',
          reason: latest && !latest.passed ? `Overdue mandatory course with failed assessment (${latest.score}%)` : 'Mandatory training past due date',
          recommendedAction: `Review ${e.course.code} lessons immediately and retake assessment (target: ${e.course.passScore}%+).`,
          latestScore: latest?.score ?? null,
          progressPercent: e.progressPercent,
        });
      } else if (latest && !latest.passed) {
        gaps.push({
          courseId: e.courseId,
          courseCode: e.course.code,
          courseTitle: e.course.title,
          category: e.course.category,
          severity: 'HIGH',
          reason: `Assessment score ${latest.score}% is below passing threshold (${e.course.passScore}%)`,
          recommendedAction: 'Use the AI Learning Assistant to clarify missed topics before re-attempting.',
          latestScore: latest.score,
          progressPercent: e.progressPercent,
        });
      } else if (e.status === EnrollmentStatus.ASSIGNED && e.isMandatory) {
        gaps.push({
          courseId: e.courseId,
          courseCode: e.course.code,
          courseTitle: e.course.title,
          category: e.course.category,
          severity: 'MEDIUM',
          reason: 'Mandatory compliance module has not been started yet',
          recommendedAction: 'Schedule 30 minutes to begin Module 1 this week.',
          latestScore: null,
          progressPercent: e.progressPercent,
        });
      } else if (latest && latest.score < 85 && latest.passed) {
        gaps.push({
          courseId: e.courseId,
          courseCode: e.course.code,
          courseTitle: e.course.title,
          category: e.course.category,
          severity: 'LOW',
          reason: `Passed with ${latest.score}% — opportunity to strengthen mastery above 85%`,
          recommendedAction: 'Revisit PDF reference sheet during quarterly refresh.',
          latestScore: latest.score,
          progressPercent: e.progressPercent,
        });
      }
    }

    // Recommendations: unenrolled published courses + high-severity gaps
    const enrolledIds = new Set(enrollments.map((e) => e.courseId));
    const recommendations = [
      ...gaps.slice(0, 3).map((g) => ({
        courseId: g.courseId,
        courseCode: g.courseCode,
        courseTitle: g.courseTitle,
        category: g.category,
        priority: g.severity,
        reason: g.reason,
        type: 'REMEDIATION',
      })),
      ...allCourses
        .filter((c) => !enrolledIds.has(c.id))
        .slice(0, 3)
        .map((c) => ({
          courseId: c.id,
          courseCode: c.code,
          courseTitle: c.title,
          category: c.category,
          priority: c.isMandatory ? 'HIGH' : 'MEDIUM',
          reason: c.isMandatory ? 'Core mandatory banking compliance curriculum not yet enrolled' : 'Recommended elective to broaden retail banking proficiency',
          type: 'NEXT_SKILL',
        })),
    ];

    res.json({
      gaps: gaps.sort((a, b) => (a.severity === 'HIGH' ? -1 : b.severity === 'HIGH' ? 1 : 0)),
      recommendations,
      provider: env.AI_PROVIDER === 'openai' && env.OPENAI_API_KEY ? 'openai' : 'demo',
      disclaimer: 'AI analytics highlight learning priorities only and do not constitute formal HR or compliance determinations.',
    });
  } catch (err) {
    next(err);
  }
});
