import { Router } from 'express';
import { EnrollmentStatus } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { authenticate } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { notFound } from '../../utils/errors';

export const progressRouter = Router();
progressRouter.use(authenticate);

const lessonProgressSchema = z.object({
  completed: z.boolean().optional(),
  watchSeconds: z.number().int().min(0).optional(),
  notes: z.string().max(4000).optional().nullable(),
});

progressRouter.post('/lessons/:lessonId', validateBody(lessonProgressSchema), async (req, res, next) => {
  try {
    const lesson = await prisma.lesson.findUnique({
      where: { id: req.params.lessonId },
      include: { module: { include: { course: { include: { modules: { include: { lessons: true } } } } } } },
    });
    if (!lesson) throw notFound('Lesson not found');

    const userId = req.user!.id;
    const completed = req.body.completed ?? true;

    const record = await prisma.lessonProgress.upsert({
      where: { userId_lessonId: { userId, lessonId: lesson.id } },
      update: {
        completed,
        completedAt: completed ? new Date() : null,
        ...(req.body.watchSeconds !== undefined ? { watchSeconds: req.body.watchSeconds } : {}),
        ...(req.body.notes !== undefined ? { notes: req.body.notes } : {}),
      },
      create: {
        userId,
        lessonId: lesson.id,
        completed,
        completedAt: completed ? new Date() : null,
        watchSeconds: req.body.watchSeconds ?? 0,
        notes: req.body.notes ?? null,
      },
    });

    // Recompute course progress
    const course = lesson.module.course;
    const allLessonIds = course.modules.flatMap((m) => m.lessons.map((l) => l.id));
    const completedCount = await prisma.lessonProgress.count({
      where: { userId, lessonId: { in: allLessonIds }, completed: true },
    });

    const percent = allLessonIds.length > 0 ? Math.round((completedCount / allLessonIds.length) * 100) : 0;

    // Ensure enrollment exists
    const existingEnroll = await prisma.enrollment.findUnique({
      where: { userId_courseId: { userId, courseId: course.id } },
    });

    const hasPassed = await prisma.certificate.findUnique({
      where: { userId_courseId: { userId, courseId: course.id } },
    });

    const nextStatus = hasPassed
      ? EnrollmentStatus.COMPLETED
      : percent > 0
      ? EnrollmentStatus.IN_PROGRESS
      : existingEnroll?.status ?? EnrollmentStatus.ASSIGNED;

    await prisma.enrollment.upsert({
      where: { userId_courseId: { userId, courseId: course.id } },
      update: {
        progressPercent: hasPassed ? 100 : percent,
        status: nextStatus,
        startedAt: existingEnroll?.startedAt ?? new Date(),
      },
      create: {
        userId,
        courseId: course.id,
        status: nextStatus,
        isMandatory: course.isMandatory,
        progressPercent: percent,
        startedAt: new Date(),
        dueDate: new Date(Date.now() + course.dueDaysDefault * 86400000),
      },
    });

    res.json({
      progress: record,
      courseId: course.id,
      progressPercent: hasPassed ? 100 : percent,
      completedCount,
      totalLessons: allLessonIds.length,
    });
  } catch (err) {
    next(err);
  }
});
