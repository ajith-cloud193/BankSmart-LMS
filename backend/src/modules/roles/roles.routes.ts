import { Router } from 'express';
import { RoleName } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { authenticate } from '../../middleware/auth';
import { requireRoles } from '../../middleware/rbac';
import { validateBody } from '../../middleware/validate';
import { recordAudit } from '../../middleware/audit';
import { forbidden, notFound } from '../../utils/errors';

export const rolesRouter = Router();
rolesRouter.use(authenticate);

rolesRouter.get(
  '/',
  requireRoles(RoleName.SUPER_ADMIN, RoleName.BANK_ADMIN),
  async (_req, res, next) => {
    try {
      const [roles, permissions] = await Promise.all([
        prisma.role.findMany({
          include: {
            permissions: { include: { permission: true } },
            _count: { select: { users: true } },
          },
          orderBy: { name: 'asc' },
        }),
        prisma.permission.findMany({ orderBy: [{ module: 'asc' }, { code: 'asc' }] }),
      ]);
      res.json({
        roles: roles.map((r) => ({
          id: r.id,
          name: r.name,
          displayName: r.displayName,
          description: r.description,
          isSystem: r.isSystem,
          userCount: r._count.users,
          permissionCodes: r.permissions.map((p) => p.permission.code),
        })),
        permissions,
      });
    } catch (err) {
      next(err);
    }
  }
);

const updateRolePermsSchema = z.object({
  permissionCodes: z.array(z.string()),
});

rolesRouter.put(
  '/:id/permissions',
  requireRoles(RoleName.SUPER_ADMIN),
  validateBody(updateRolePermsSchema),
  async (req, res, next) => {
    try {
      const role = await prisma.role.findUnique({ where: { id: req.params.id } });
      if (!role) throw notFound('Role not found');
      if (role.name === RoleName.SUPER_ADMIN) {
        throw forbidden('Super Admin retains all platform permissions for safety');
      }

      const perms = await prisma.permission.findMany({
        where: { code: { in: req.body.permissionCodes } },
      });

      await prisma.$transaction([
        prisma.rolePermission.deleteMany({ where: { roleId: role.id } }),
        prisma.rolePermission.createMany({
          data: perms.map((p) => ({ roleId: role.id, permissionId: p.id })),
        }),
      ]);

      await recordAudit({
        actorId: req.user!.id,
        action: 'ROLE_PERMISSIONS_UPDATED',
        entityType: 'Role',
        entityId: role.id,
        summary: `Updated permissions for ${role.displayName} (${perms.length} permissions assigned)`,
        metadata: { permissionCodes: perms.map((p) => p.code) },
        ipAddress: req.ip,
      });

      res.json({ roleId: role.id, permissionCodes: perms.map((p) => p.code) });
    } catch (err) {
      next(err);
    }
  }
);
