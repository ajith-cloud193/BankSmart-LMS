import { Router } from 'express';
import { CourseCategory, CourseStatus, LessonContentType, RoleName } from '@prisma/client';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { env } from '../../config/env';
import { authenticate } from '../../middleware/auth';
import { requireRoles } from '../../middleware/rbac';
import { validateBody } from '../../middleware/validate';
import { recordAudit } from '../../middleware/audit';
import { badRequest, notFound } from '../../utils/errors';

export const coursesRouter = Router();
coursesRouter.use(authenticate);

// Safe local file upload configuration
if (!fs.existsSync(env.UPLOAD_DIR)) {
  fs.mkdirSync(env.UPLOAD_DIR, { recursive: true });
}

const allowedExtensions = new Set(['.pdf', '.mp4', '.webm', '.png', '.jpg', '.jpeg', '.svg', '.txt', '.md']);
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, env.UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${Date.now()}-${crypto.randomUUID().slice(0, 8)}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: env.MAX_UPLOAD_MB * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!allowedExtensions.has(ext)) {
      return cb(new Error('Unsupported file type. Allowed: PDF, MP4, WEBM, PNG, JPG, SVG, TXT, MD'));
    }
    cb(null, true);
  },
});

const createCourseSchema = z.object({
  code: z.string().min(3).max(25),
  title: z.string().min(3).max(160),
  description: z.string().min(10).max(2000),
  category: z.nativeEnum(CourseCategory),
  status: z.nativeEnum(CourseStatus).optional(),
  isMandatory: z.boolean().optional(),
  durationMinutes: z.number().int().min(5).max(1000).optional(),
  passScore: z.number().int().min(40).max(100).optional(),
  difficulty: z.enum(['Beginner', 'Intermediate', 'Advanced']).optional(),
  complianceTag: z.string().max(60).optional().nullable(),
  objectives: z.array(z.string()).optional(),
});

const createModuleSchema = z.object({
  title: z.string().min(2).max(160),
  description: z.string().max(500).optional().nullable(),
  orderIndex: z.number().int().min(1).optional(),
});

const createLessonSchema = z.object({
  title: z.string().min(2).max(160),
  contentType: z.nativeEnum(LessonContentType),
  contentBody: z.string().min(5),
  resourceUrl: z.string().max(500).optional().nullable(),
  durationMinutes: z.number().int().min(1).max(300).optional(),
  orderIndex: z.number().int().min(1).optional(),
});

coursesRouter.get('/categories', (_req, res) => {
  res.json({
    categories: [
      { key: 'BANKING_OPERATIONS', label: 'Banking Operations' },
      { key: 'KYC_AWARENESS', label: 'KYC Awareness' },
      { key: 'AML_AWARENESS', label: 'AML Awareness' },
      { key: 'CYBERSECURITY_AWARENESS', label: 'Cybersecurity Awareness' },
      { key: 'CUSTOMER_SERVICE', label: 'Customer Service' },
      { key: 'LOAN_AND_DEPOSIT_FUNDAMENTALS', label: 'Loan and Deposit Fundamentals' },
      { key: 'REGULATORY_AND_COMPLIANCE', label: 'Regulatory and Compliance Training' },
      { key: 'DATA_PRIVACY_AND_INFOSEC', label: 'Data Privacy and Information Security' },
    ],
  });
});

coursesRouter.get('/', async (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim();
    const category = req.query.category ? (String(req.query.category) as CourseCategory) : undefined;
    const mandatory = req.query.mandatory;
    const status = req.query.status ? (String(req.query.status) as CourseStatus) : undefined;

    const where: any = {};
    if (category && Object.values(CourseCategory).includes(category)) where.category = category;
    if (mandatory === 'true') where.isMandatory = true;
    if (mandatory === 'false') where.isMandatory = false;
    if (status && Object.values(CourseStatus).includes(status)) where.status = status;

    // Employees and Branch Managers only see published courses
    if (req.user!.role === RoleName.EMPLOYEE || req.user!.role === RoleName.BRANCH_MANAGER) {
      where.status = CourseStatus.PUBLISHED;
    }

    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { code: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    const courses = await prisma.course.findMany({
      where,
      include: {
        trainer: { select: { id: true, fullName: true, jobTitle: true } },
        modules: { include: { _count: { select: { lessons: true } } }, orderBy: { orderIndex: 'asc' } },
        assessments: { select: { id: true, title: true, passScore: true, _count: { select: { questions: true } } } },
        enrollments:
          req.user!.role === RoleName.EMPLOYEE
            ? { where: { userId: req.user!.id } }
            : false,
        _count: { select: { enrollments: true, certificates: true } },
      },
      orderBy: [{ isMandatory: 'desc' }, { updatedAt: 'desc' }],
    });

    const formatted = courses.map((c) => {
      const lessonCount = c.modules.reduce((acc, m) => acc + m._count.lessons, 0);
      const myEnrollment = Array.isArray((c as any).enrollments) ? (c as any).enrollments[0] ?? null : null;
      return {
        ...c,
        lessonCount,
        moduleCount: c.modules.length,
        myEnrollment,
        enrollments: undefined,
      };
    });

    res.json({ courses: formatted });
  } catch (err) {
    next(err);
  }
});

coursesRouter.get('/:id', async (req, res, next) => {
  try {
    const course = await prisma.course.findUnique({
      where: { id: req.params.id },
      include: {
        trainer: { select: { id: true, fullName: true, jobTitle: true, email: true } },
        modules: {
          include: {
            lessons: { orderBy: { orderIndex: 'asc' } },
          },
          orderBy: { orderIndex: 'asc' },
        },
        assessments: {
          include: {
            _count: { select: { questions: true, submissions: true } },
          },
        },
        _count: { select: { enrollments: true, certificates: true } },
      },
    });
    if (!course) throw notFound('Course not found');

    const myEnrollment = await prisma.enrollment.findUnique({
      where: { userId_courseId: { userId: req.user!.id, courseId: course.id } },
    });

    const lessonIds = course.modules.flatMap((m) => m.lessons.map((l) => l.id));
    const progressRecords = await prisma.lessonProgress.findMany({
      where: { userId: req.user!.id, lessonId: { in: lessonIds } },
    });
    const completedLessonIds = progressRecords.filter((p) => p.completed).map((p) => p.lessonId);

    const myCertificate = await prisma.certificate.findUnique({
      where: { userId_courseId: { userId: req.user!.id, courseId: course.id } },
    });

    // For trainers/admins, include learner progress summary & draft AI question count
    let learnerEnrollments: any[] = [];
    let draftQuestionCount = 0;
    if (([RoleName.SUPER_ADMIN, RoleName.BANK_ADMIN, RoleName.TRAINER, RoleName.BRANCH_MANAGER] as RoleName[]).includes(req.user!.role)) {
      const enrollWhere: any = { courseId: course.id };
      if (req.user!.role === RoleName.BRANCH_MANAGER && req.user!.branchId) {
        enrollWhere.user = { branchId: req.user!.branchId };
      }
      learnerEnrollments = await prisma.enrollment.findMany({
        where: enrollWhere,
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              employeeCode: true,
              email: true,
              branch: { select: { name: true, code: true } },
            },
          },
        },
        orderBy: { updatedAt: 'desc' },
      });
      if (course.assessments.length > 0) {
        draftQuestionCount = await prisma.question.count({
          where: { assessmentId: { in: course.assessments.map((a) => a.id) }, status: 'DRAFT' },
        });
      }
    }

    res.json({
      course,
      myEnrollment,
      completedLessonIds,
      progressRecords,
      myCertificate,
      learnerEnrollments,
      draftQuestionCount,
    });
  } catch (err) {
    next(err);
  }
});

coursesRouter.post(
  '/',
  requireRoles(RoleName.SUPER_ADMIN, RoleName.BANK_ADMIN, RoleName.TRAINER),
  validateBody(createCourseSchema),
  async (req, res, next) => {
    try {
      const data = req.body;
      const course = await prisma.course.create({
        data: {
          code: data.code.trim().toUpperCase(),
          title: data.title.trim(),
          description: data.description.trim(),
          category: data.category,
          status: data.status ?? CourseStatus.PUBLISHED,
          isMandatory: data.isMandatory ?? false,
          durationMinutes: data.durationMinutes ?? 60,
          passScore: data.passScore ?? 70,
          difficulty: data.difficulty ?? 'Intermediate',
          complianceTag: data.complianceTag ?? null,
          objectives: data.objectives ?? [],
          trainerId: req.user!.id,
        },
      });

      // Automatically initialize an assessment shell so trainers can add or AI-generate questions
      await prisma.assessment.create({
        data: {
          courseId: course.id,
          title: `${course.title} Assessment`,
          description: 'Final evaluation for course completion and certification.',
          passScore: course.passScore,
          timeLimitMinutes: 20,
          maxAttempts: 3,
          isPublished: true,
        },
      });

      await recordAudit({
        actorId: req.user!.id,
        action: 'COURSE_CREATED',
        entityType: 'Course',
        entityId: course.id,
        summary: `Created course ${course.title} (${course.code})`,
        ipAddress: req.ip,
      });

      res.status(201).json({ course });
    } catch (err) {
      next(err);
    }
  }
);

coursesRouter.put(
  '/:id',
  requireRoles(RoleName.SUPER_ADMIN, RoleName.BANK_ADMIN, RoleName.TRAINER),
  validateBody(createCourseSchema.partial()),
  async (req, res, next) => {
    try {
      const course = await prisma.course.update({
        where: { id: req.params.id },
        data: req.body,
      });
      await recordAudit({
        actorId: req.user!.id,
        action: 'COURSE_UPDATED',
        entityType: 'Course',
        entityId: course.id,
        summary: `Updated course ${course.title} (${course.code})`,
        ipAddress: req.ip,
      });
      res.json({ course });
    } catch (err) {
      next(err);
    }
  }
);

coursesRouter.post(
  '/:id/modules',
  requireRoles(RoleName.SUPER_ADMIN, RoleName.BANK_ADMIN, RoleName.TRAINER),
  validateBody(createModuleSchema),
  async (req, res, next) => {
    try {
      const existingCount = await prisma.courseModule.count({ where: { courseId: req.params.id } });
      const mod = await prisma.courseModule.create({
        data: {
          courseId: req.params.id,
          title: req.body.title.trim(),
          description: req.body.description ?? null,
          orderIndex: req.body.orderIndex ?? existingCount + 1,
        },
      });
      res.status(201).json({ module: mod });
    } catch (err) {
      next(err);
    }
  }
);

coursesRouter.post(
  '/modules/:moduleId/lessons',
  requireRoles(RoleName.SUPER_ADMIN, RoleName.BANK_ADMIN, RoleName.TRAINER),
  validateBody(createLessonSchema),
  async (req, res, next) => {
    try {
      const existingCount = await prisma.lesson.count({ where: { moduleId: req.params.moduleId } });
      const lesson = await prisma.lesson.create({
        data: {
          moduleId: req.params.moduleId,
          title: req.body.title.trim(),
          contentType: req.body.contentType,
          contentBody: req.body.contentBody,
          resourceUrl: req.body.resourceUrl ?? null,
          durationMinutes: req.body.durationMinutes ?? 15,
          orderIndex: req.body.orderIndex ?? existingCount + 1,
        },
      });
      res.status(201).json({ lesson });
    } catch (err) {
      next(err);
    }
  }
);

coursesRouter.post(
  '/upload',
  requireRoles(RoleName.SUPER_ADMIN, RoleName.BANK_ADMIN, RoleName.TRAINER),
  upload.single('file'),
  async (req, res, next) => {
    try {
      if (!req.file) throw badRequest('No file uploaded');
      const fileUrl = `/api/courses/files/${req.file.filename}`;
      await recordAudit({
        actorId: req.user!.id,
        action: 'MATERIAL_UPLOADED',
        entityType: 'CourseMaterial',
        summary: `Uploaded training material ${req.file.originalname}`,
        ipAddress: req.ip,
      });
      res.status(201).json({
        filename: req.file.filename,
        originalName: req.file.originalname,
        size: req.file.size,
        url: fileUrl,
      });
    } catch (err) {
      next(err);
    }
  }
);

coursesRouter.get('/files/:filename', (req, res, next) => {
  try {
    const safeName = path.basename(req.params.filename);
    const fullPath = path.resolve(env.UPLOAD_DIR, safeName);
    if (!fs.existsSync(fullPath)) throw notFound('Uploaded file not found');
    res.sendFile(fullPath);
  } catch (err) {
    next(err);
  }
});
