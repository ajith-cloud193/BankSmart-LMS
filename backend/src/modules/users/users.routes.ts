import { Router } from 'express';
import { RoleName } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { authenticate } from '../../middleware/auth';
import { requireRoles, resolveBranchScope } from '../../middleware/rbac';
import { validateBody } from '../../middleware/validate';
import { recordAudit } from '../../middleware/audit';
import { hashPassword } from '../../utils/password';
import { badRequest, conflict, forbidden, notFound } from '../../utils/errors';

export const usersRouter = Router();

usersRouter.use(authenticate);

const createUserSchema = z.object({
  employeeCode: z.string().min(3).max(20),
  email: z.string().email(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  fullName: z.string().min(2).max(120),
  jobTitle: z.string().min(2).max(120),
  phone: z.string().max(30).optional().nullable(),
  roleName: z.nativeEnum(RoleName),
  branchId: z.string().optional().nullable(),
  departmentId: z.string().optional().nullable(),
});

const updateUserSchema = z.object({
  fullName: z.string().min(2).max(120).optional(),
  jobTitle: z.string().min(2).max(120).optional(),
  phone: z.string().max(30).optional().nullable(),
  roleName: z.nativeEnum(RoleName).optional(),
  branchId: z.string().optional().nullable(),
  departmentId: z.string().optional().nullable(),
  isActive: z.boolean().optional(),
});

const userSelect = {
  id: true,
  employeeCode: true,
  email: true,
  fullName: true,
  jobTitle: true,
  phone: true,
  avatarColor: true,
  isActive: true,
  lastLoginAt: true,
  createdAt: true,
  branchId: true,
  departmentId: true,
  role: { select: { id: true, name: true, displayName: true } },
  branch: { select: { id: true, code: true, name: true, city: true } },
  department: { select: { id: true, code: true, name: true } },
  _count: { select: { enrollments: true, certificates: true } },
};

usersRouter.get(
  '/',
  requireRoles(RoleName.SUPER_ADMIN, RoleName.BANK_ADMIN, RoleName.BRANCH_MANAGER, RoleName.TRAINER),
  async (req, res, next) => {
    try {
      const search = String(req.query.search || '').trim();
      const roleFilter = req.query.role ? (String(req.query.role) as RoleName) : undefined;
      const requestedBranchId = req.query.branchId ? String(req.query.branchId) : undefined;
      const departmentId = req.query.departmentId ? String(req.query.departmentId) : undefined;
      const status = req.query.status ? String(req.query.status) : undefined;

      const scopedBranchId = resolveBranchScope(req, requestedBranchId);

      const where: any = {};
      if (scopedBranchId) where.branchId = scopedBranchId;
      if (departmentId) where.departmentId = departmentId;
      if (roleFilter && Object.values(RoleName).includes(roleFilter)) {
        where.role = { name: roleFilter };
      }
      if (status === 'active') where.isActive = true;
      if (status === 'inactive') where.isActive = false;
      if (search) {
        where.OR = [
          { fullName: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
          { employeeCode: { contains: search, mode: 'insensitive' } },
          { jobTitle: { contains: search, mode: 'insensitive' } },
        ];
      }

      const users = await prisma.user.findMany({
        where,
        select: userSelect,
        orderBy: [{ createdAt: 'desc' }],
      });

      res.json({ users });
    } catch (err) {
      next(err);
    }
  }
);

usersRouter.get('/:id', async (req, res, next) => {
  try {
    const id = req.params.id;
    const isSelf = req.user!.id === id;
    if (!isSelf && !([RoleName.SUPER_ADMIN, RoleName.BANK_ADMIN, RoleName.BRANCH_MANAGER, RoleName.TRAINER] as RoleName[]).includes(req.user!.role)) {
      throw forbidden('Employees may only access their own profile');
    }

    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        ...userSelect,
        enrollments: {
          include: {
            course: { select: { id: true, code: true, title: true, category: true, isMandatory: true } },
          },
          orderBy: { assignedAt: 'desc' },
        },
        certificates: {
          include: { course: { select: { id: true, code: true, title: true } } },
          orderBy: { issuedAt: 'desc' },
        },
      },
    });
    if (!user) throw notFound('User not found');

    if (req.user!.role === RoleName.BRANCH_MANAGER && user.branchId !== req.user!.branchId) {
      throw forbidden('Branch Managers may only view users in their assigned branch');
    }

    res.json({ user });
  } catch (err) {
    next(err);
  }
});

usersRouter.post(
  '/',
  requireRoles(RoleName.SUPER_ADMIN, RoleName.BANK_ADMIN),
  validateBody(createUserSchema),
  async (req, res, next) => {
    try {
      const data = req.body;
      if (req.user!.role === RoleName.BANK_ADMIN && data.roleName === RoleName.SUPER_ADMIN) {
        throw forbidden('Only Super Admins can create Super Admin accounts');
      }

      const email = data.email.trim().toLowerCase();
      const exists = await prisma.user.findFirst({
        where: { OR: [{ email }, { employeeCode: data.employeeCode.trim().toUpperCase() }] },
      });
      if (exists) throw conflict('A user with this email or employee code already exists');

      const role = await prisma.role.findUnique({ where: { name: data.roleName } });
      if (!role) throw badRequest('Invalid role');

      const passwordHash = await hashPassword(data.password);
      const colors = ['#0a162b', '#1a315d', '#0f766e', '#0d9488', '#2563eb', '#0284c7'];
      const avatarColor = colors[Math.floor(Math.random() * colors.length)];

      const created = await prisma.user.create({
        data: {
          employeeCode: data.employeeCode.trim().toUpperCase(),
          email,
          passwordHash,
          fullName: data.fullName.trim(),
          jobTitle: data.jobTitle.trim(),
          phone: data.phone ?? null,
          roleId: role.id,
          branchId: data.branchId || null,
          departmentId: data.departmentId || null,
          avatarColor,
          isActive: true,
        },
        select: userSelect,
      });

      await recordAudit({
        actorId: req.user!.id,
        action: 'USER_CREATED',
        entityType: 'User',
        entityId: created.id,
        summary: `Created user ${created.fullName} (${created.employeeCode}) as ${role.displayName}`,
        ipAddress: req.ip,
      });

      res.status(201).json({ user: created });
    } catch (err) {
      next(err);
    }
  }
);

usersRouter.put(
  '/:id',
  requireRoles(RoleName.SUPER_ADMIN, RoleName.BANK_ADMIN),
  validateBody(updateUserSchema),
  async (req, res, next) => {
    try {
      const target = await prisma.user.findUnique({ where: { id: req.params.id }, include: { role: true } });
      if (!target) throw notFound('User not found');

      if (req.user!.role === RoleName.BANK_ADMIN && (target.role.name === RoleName.SUPER_ADMIN || req.body.roleName === RoleName.SUPER_ADMIN)) {
        throw forbidden('Only Super Admins can modify Super Admin accounts');
      }

      const updateData: any = {};
      if (req.body.fullName !== undefined) updateData.fullName = req.body.fullName.trim();
      if (req.body.jobTitle !== undefined) updateData.jobTitle = req.body.jobTitle.trim();
      if (req.body.phone !== undefined) updateData.phone = req.body.phone;
      if (req.body.branchId !== undefined) updateData.branchId = req.body.branchId || null;
      if (req.body.departmentId !== undefined) updateData.departmentId = req.body.departmentId || null;
      if (req.body.isActive !== undefined) updateData.isActive = req.body.isActive;
      if (req.body.roleName) {
        const role = await prisma.role.findUnique({ where: { name: req.body.roleName } });
        if (!role) throw badRequest('Invalid role');
        updateData.roleId = role.id;
      }

      const updated = await prisma.user.update({
        where: { id: req.params.id },
        data: updateData,
        select: userSelect,
      });

      // Revoke active sessions if deactivated
      if (req.body.isActive === false) {
        await prisma.userSession.updateMany({
          where: { userId: updated.id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }

      await recordAudit({
        actorId: req.user!.id,
        action: req.body.isActive === false ? 'USER_DEACTIVATED' : 'USER_UPDATED',
        entityType: 'User',
        entityId: updated.id,
        summary: `Updated user ${updated.fullName} (${updated.employeeCode})`,
        metadata: { changes: Object.keys(updateData) },
        ipAddress: req.ip,
      });

      res.json({ user: updated });
    } catch (err) {
      next(err);
    }
  }
);
