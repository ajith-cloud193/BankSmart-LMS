import { Router } from 'express';
import { EnrollmentStatus, NotificationType, RoleName } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { authenticate } from '../../middleware/auth';
import { requireRoles, resolveBranchScope } from '../../middleware/rbac';
import { validateBody } from '../../middleware/validate';
import { recordAudit } from '../../middleware/audit';
import { badRequest, notFound } from '../../utils/errors';

export const enrollmentsRouter = Router();
enrollmentsRouter.use(authenticate);

const assignSchema = z.object({
  courseId: z.string(),
  userIds: z.array(z.string()).optional(),
  branchId: z.string().optional(),
  departmentId: z.string().optional(),
  isMandatory: z.boolean().optional(),
  dueDays: z.number().int().min(1).max(365).optional(),
});

enrollmentsRouter.get('/my', async (req, res, next) => {
  try {
    const enrollments = await prisma.enrollment.findMany({
      where: { userId: req.user!.id },
      include: {
        course: {
          include: {
            trainer: { select: { fullName: true } },
            modules: { include: { _count: { select: { lessons: true } } } },
            assessments: { select: { id: true, title: true, passScore: true } },
          },
        },
      },
      orderBy: [{ status: 'asc' }, { dueDate: 'asc' }],
    });
    res.json({ enrollments });
  } catch (err) {
    next(err);
  }
});

enrollmentsRouter.get(
  '/',
  requireRoles(RoleName.SUPER_ADMIN, RoleName.BANK_ADMIN, RoleName.BRANCH_MANAGER, RoleName.TRAINER),
  async (req, res, next) => {
    try {
      const requestedBranchId = req.query.branchId ? String(req.query.branchId) : undefined;
      const scopedBranchId = resolveBranchScope(req, requestedBranchId);
      const status = req.query.status ? (String(req.query.status) as EnrollmentStatus) : undefined;
      const courseId = req.query.courseId ? String(req.query.courseId) : undefined;

      const where: any = {};
      if (status && Object.values(EnrollmentStatus).includes(status)) where.status = status;
      if (courseId) where.courseId = courseId;
      if (scopedBranchId) where.user = { branchId: scopedBranchId };

      const enrollments = await prisma.enrollment.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              employeeCode: true,
              fullName: true,
              email: true,
              branch: { select: { id: true, code: true, name: true } },
              department: { select: { id: true, name: true } },
            },
          },
          course: { select: { id: true, code: true, title: true, category: true, isMandatory: true } },
        },
        orderBy: [{ status: 'asc' }, { dueDate: 'asc' }],
        take: 250,
      });

      res.json({ enrollments });
    } catch (err) {
      next(err);
    }
  }
);

enrollmentsRouter.post('/self-enroll', async (req, res, next) => {
  try {
    const courseId = String(req.body.courseId || '');
    if (!courseId) throw badRequest('courseId is required');
    const course = await prisma.course.findUnique({ where: { id: courseId } });
    if (!course || course.status !== 'PUBLISHED') throw notFound('Published course not found');

    const enrollment = await prisma.enrollment.upsert({
      where: { userId_courseId: { userId: req.user!.id, courseId } },
      update: {},
      create: {
        userId: req.user!.id,
        courseId,
        status: EnrollmentStatus.ASSIGNED,
        isMandatory: course.isMandatory,
        dueDate: new Date(Date.now() + course.dueDaysDefault * 86400000),
      },
    });
    res.status(201).json({ enrollment });
  } catch (err) {
    next(err);
  }
});

enrollmentsRouter.post(
  '/assign',
  requireRoles(RoleName.SUPER_ADMIN, RoleName.BANK_ADMIN, RoleName.TRAINER),
  validateBody(assignSchema),
  async (req, res, next) => {
    try {
      const { courseId, userIds, branchId, departmentId, isMandatory, dueDays } = req.body;
      const course = await prisma.course.findUnique({ where: { id: courseId } });
      if (!course) throw notFound('Course not found');

      let targetUserIds: string[] = userIds ?? [];
      if (targetUserIds.length === 0) {
        const userWhere: any = { isActive: true, role: { name: RoleName.EMPLOYEE } };
        if (branchId) userWhere.branchId = branchId;
        if (departmentId) userWhere.departmentId = departmentId;
        const users = await prisma.user.findMany({ where: userWhere, select: { id: true } });
        targetUserIds = users.map((u) => u.id);
      }

      if (targetUserIds.length === 0) {
        throw badRequest('No matching employees found for assignment');
      }

      const dueDate = new Date(Date.now() + (dueDays ?? course.dueDaysDefault) * 86400000);
      const mandatoryFlag = isMandatory ?? course.isMandatory;

      let assignedCount = 0;
      for (const uid of targetUserIds) {
        await prisma.enrollment.upsert({
          where: { userId_courseId: { userId: uid, courseId } },
          update: { isMandatory: mandatoryFlag, dueDate },
          create: {
            userId: uid,
            courseId,
            assignedById: req.user!.id,
            status: EnrollmentStatus.ASSIGNED,
            isMandatory: mandatoryFlag,
            dueDate,
          },
        });
        await prisma.notification.create({
          data: {
            userId: uid,
            senderId: req.user!.id,
            type: mandatoryFlag ? NotificationType.COMPLIANCE_ALERT : NotificationType.INFO,
            title: `${mandatoryFlag ? 'Mandatory' : 'New'} Course Assigned: ${course.code}`,
            message: `You have been assigned "${course.title}". Due by ${dueDate.toISOString().slice(0, 10)}.`,
            link: `/courses/${course.id}`,
          },
        });
        assignedCount++;
      }

      await recordAudit({
        actorId: req.user!.id,
        action: 'COURSE_ASSIGNED',
        entityType: 'Enrollment',
        entityId: course.id,
        summary: `Assigned "${course.title}" to ${assignedCount} employee(s)`,
        metadata: { courseId, assignedCount, branchId, departmentId, isMandatory: mandatoryFlag },
        ipAddress: req.ip,
      });

      res.status(201).json({ assignedCount, dueDate });
    } catch (err) {
      next(err);
    }
  }
);
