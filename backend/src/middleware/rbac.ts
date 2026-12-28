import { Request, Response, NextFunction } from 'express';
import { RoleName } from '@prisma/client';
import { forbidden, unauthorized } from '../utils/errors';

export function requireRoles(...roles: RoleName[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(unauthorized());
    if (!roles.includes(req.user.role)) {
      return next(forbidden('Your role does not have access to this resource'));
    }
    next();
  };
}

export function requirePermission(permissionCode: string) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(unauthorized());
    if (req.user.role === RoleName.SUPER_ADMIN) return next();
    if (!req.user.permissions.includes(permissionCode)) {
      return next(forbidden(`Missing required permission: ${permissionCode}`));
    }
    next();
  };
}

/**
 * Helper to enforce branch-level isolation for BRANCH_MANAGER.
 * Returns the branchId filter to apply, or throws if unauthorized.
 */
export function resolveBranchScope(req: Request, requestedBranchId?: string | null): string | undefined {
  if (!req.user) throw unauthorized();
  if (req.user.role === RoleName.BRANCH_MANAGER) {
    if (!req.user.branchId) {
      throw forbidden('Branch Manager account is not assigned to a branch');
    }
    if (requestedBranchId && requestedBranchId !== req.user.branchId) {
      throw forbidden('Branch Managers may only access data for their assigned branch');
    }
    return req.user.branchId;
  }
  return requestedBranchId || undefined;
}
