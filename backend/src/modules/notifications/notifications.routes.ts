import { Router } from 'express';
import { NotificationType, RoleName } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { authenticate } from '../../middleware/auth';
import { requireRoles, resolveBranchScope } from '../../middleware/rbac';
import { validateBody } from '../../middleware/validate';
import { recordAudit } from '../../middleware/audit';
import { badRequest } from '../../utils/errors';

export const notificationsRouter = Router();
notificationsRouter.use(authenticate);

notificationsRouter.get('/', async (req, res, next) => {
  try {
    const notifications = await prisma.notification.findMany({
      where: { userId: req.user!.id },
      include: { sender: { select: { fullName: true, role: { select: { displayName: true } } } } },
      orderBy: { createdAt: 'desc' },
      take: 60,
    });
    const unreadCount = notifications.filter((n) => !n.isRead).length;
    res.json({ notifications, unreadCount });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.patch('/:id/read', async (req, res, next) => {
  try {
    await prisma.notification.updateMany({
      where: { id: req.params.id, userId: req.user!.id },
      data: { isRead: true, readAt: new Date() },
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.patch('/read-all', async (req, res, next) => {
  try {
    await prisma.notification.updateMany({
      where: { userId: req.user!.id, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

const sendSchema = z.object({
  title: z.string().min(3).max(160),
  message: z.string().min(5).max(1000),
  type: z.nativeEnum(NotificationType).optional(),
  userIds: z.array(z.string()).optional(),
  branchId: z.string().optional(),
  overdueOnly: z.boolean().optional(),
});

notificationsRouter.post(
  '/send',
  requireRoles(RoleName.SUPER_ADMIN, RoleName.BANK_ADMIN, RoleName.TRAINER, RoleName.BRANCH_MANAGER),
  validateBody(sendSchema),
  async (req, res, next) => {
    try {
      const scopedBranchId = resolveBranchScope(req, req.body.branchId);
      let recipients: string[] = req.body.userIds ?? [];

      if (recipients.length === 0) {
        if (req.body.overdueOnly) {
          const overdueWhere: any = { status: 'OVERDUE' };
          if (scopedBranchId) overdueWhere.user = { branchId: scopedBranchId };
          const overdue = await prisma.enrollment.findMany({ where: overdueWhere, select: { userId: true } });
          recipients = Array.from(new Set(overdue.map((o) => o.userId)));
        } else {
          const userWhere: any = { isActive: true, role: { name: RoleName.EMPLOYEE } };
          if (scopedBranchId) userWhere.branchId = scopedBranchId;
          const users = await prisma.user.findMany({ where: userWhere, select: { id: true } });
          recipients = users.map((u) => u.id);
        }
      } else if (req.user!.role === RoleName.BRANCH_MANAGER && scopedBranchId) {
        // Ensure Branch Manager only notifies users inside their branch
        const allowed = await prisma.user.findMany({
          where: { id: { in: recipients }, branchId: scopedBranchId },
          select: { id: true },
        });
        recipients = allowed.map((u) => u.id);
      }

      if (recipients.length === 0) {
        throw badRequest('No eligible recipients found');
      }

      await prisma.notification.createMany({
        data: recipients.map((uid) => ({
          userId: uid,
          senderId: req.user!.id,
          type: req.body.type ?? NotificationType.REMINDER,
          title: req.body.title.trim(),
          message: req.body.message.trim(),
          link: '/courses',
        })),
      });

      await recordAudit({
        actorId: req.user!.id,
        action: 'NOTIFICATION_SENT',
        entityType: 'Notification',
        summary: `Sent "${req.body.title}" to ${recipients.length} recipient(s)`,
        ipAddress: req.ip,
      });

      res.status(201).json({ sentCount: recipients.length });
    } catch (err) {
      next(err);
    }
  }
);
