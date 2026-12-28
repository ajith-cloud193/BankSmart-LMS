import { Router } from 'express';
import { RoleName } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { authenticate } from '../../middleware/auth';
import { requireRoles } from '../../middleware/rbac';
import { validateBody } from '../../middleware/validate';
import { recordAudit } from '../../middleware/audit';
import { notFound } from '../../utils/errors';

export const branchesRouter = Router();
branchesRouter.use(authenticate);

const branchSchema = z.object({
  code: z.string().min(2).max(20),
  name: z.string().min(2).max(120),
  city: z.string().min(2).max(80),
  region: z.string().min(2).max(80),
  address: z.string().min(4).max(250),
  phone: z.string().max(30).optional().nullable(),
  isActive: z.boolean().optional(),
});

const deptSchema = z.object({
  code: z.string().min(2).max(25),
  name: z.string().min(2).max(120),
  description: z.string().max(250).optional().nullable(),
  branchId: z.string().optional().nullable(),
  isActive: z.boolean().optional(),
});

branchesRouter.get('/', async (req, res, next) => {
  try {
    const where: any = {};
    if (req.user!.role === RoleName.BRANCH_MANAGER && req.user!.branchId) {
      where.id = req.user!.branchId;
    }
    const branches = await prisma.branch.findMany({
      where,
      include: {
        _count: { select: { users: true, departments: true } },
      },
      orderBy: { name: 'asc' },
    });
    res.json({ branches });
  } catch (err) {
    next(err);
  }
});

branchesRouter.post(
  '/',
  requireRoles(RoleName.SUPER_ADMIN, RoleName.BANK_ADMIN),
  validateBody(branchSchema),
  async (req, res, next) => {
    try {
      const branch = await prisma.branch.create({
        data: { ...req.body, code: req.body.code.trim().toUpperCase() },
      });
      await recordAudit({
        actorId: req.user!.id,
        action: 'BRANCH_CREATED',
        entityType: 'Branch',
        entityId: branch.id,
        summary: `Created branch ${branch.name} (${branch.code})`,
        ipAddress: req.ip,
      });
      res.status(201).json({ branch });
    } catch (err) {
      next(err);
    }
  }
);

branchesRouter.put(
  '/:id',
  requireRoles(RoleName.SUPER_ADMIN, RoleName.BANK_ADMIN),
  validateBody(branchSchema.partial()),
  async (req, res, next) => {
    try {
      const existing = await prisma.branch.findUnique({ where: { id: req.params.id } });
      if (!existing) throw notFound('Branch not found');
      const branch = await prisma.branch.update({
        where: { id: req.params.id },
        data: req.body,
      });
      await recordAudit({
        actorId: req.user!.id,
        action: 'BRANCH_UPDATED',
        entityType: 'Branch',
        entityId: branch.id,
        summary: `Updated branch ${branch.name} (${branch.code})`,
        ipAddress: req.ip,
      });
      res.json({ branch });
    } catch (err) {
      next(err);
    }
  }
);

branchesRouter.get('/departments', async (_req, res, next) => {
  try {
    const departments = await prisma.department.findMany({
      include: {
        branch: { select: { id: true, code: true, name: true } },
        _count: { select: { users: true } },
      },
      orderBy: { name: 'asc' },
    });
    res.json({ departments });
  } catch (err) {
    next(err);
  }
});

branchesRouter.post(
  '/departments',
  requireRoles(RoleName.SUPER_ADMIN, RoleName.BANK_ADMIN),
  validateBody(deptSchema),
  async (req, res, next) => {
    try {
      const department = await prisma.department.create({
        data: { ...req.body, code: req.body.code.trim().toUpperCase(), branchId: req.body.branchId || null },
      });
      await recordAudit({
        actorId: req.user!.id,
        action: 'DEPARTMENT_CREATED',
        entityType: 'Department',
        entityId: department.id,
        summary: `Created department ${department.name} (${department.code})`,
        ipAddress: req.ip,
      });
      res.status(201).json({ department });
    } catch (err) {
      next(err);
    }
  }
);

branchesRouter.put(
  '/departments/:id',
  requireRoles(RoleName.SUPER_ADMIN, RoleName.BANK_ADMIN),
  validateBody(deptSchema.partial()),
  async (req, res, next) => {
    try {
      const department = await prisma.department.update({
        where: { id: req.params.id },
        data: req.body,
      });
      res.json({ department });
    } catch (err) {
      next(err);
    }
  }
);
