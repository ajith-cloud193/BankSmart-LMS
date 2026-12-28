import { Router } from 'express';
import { RoleName } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { authenticate } from '../../middleware/auth';
import { requireRoles } from '../../middleware/rbac';

export const auditRouter = Router();
auditRouter.use(authenticate);

auditRouter.get(
  '/',
  requireRoles(RoleName.SUPER_ADMIN, RoleName.BANK_ADMIN),
  async (req, res, next) => {
    try {
      const entityType = req.query.entityType ? String(req.query.entityType) : undefined;
      const action = req.query.action ? String(req.query.action) : undefined;
      const search = String(req.query.search || '').trim();
      const limit = Math.min(Number(req.query.limit || 100), 250);

      const where: any = {};
      if (entityType) where.entityType = entityType;
      if (action) where.action = { contains: action, mode: 'insensitive' };
      if (search) {
        where.OR = [
          { summary: { contains: search, mode: 'insensitive' } },
          { action: { contains: search, mode: 'insensitive' } },
          { entityType: { contains: search, mode: 'insensitive' } },
        ];
      }

      const logs = await prisma.auditLog.findMany({
        where,
        include: {
          actor: { select: { id: true, fullName: true, email: true, role: { select: { displayName: true } } } },
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
      });

      res.json({ logs });
    } catch (err) {
      next(err);
    }
  }
);
