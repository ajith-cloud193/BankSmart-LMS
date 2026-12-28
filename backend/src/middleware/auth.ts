import { Request, Response, NextFunction } from 'express';
import { prisma } from '../config/prisma';
import { verifyAuthToken } from '../utils/jwt';
import { unauthorized } from '../utils/errors';

export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      throw unauthorized('Missing or invalid authorization token');
    }

    const token = header.slice(7).trim();
    if (!token) throw unauthorized('Empty authorization token');

    let payload;
    try {
      payload = verifyAuthToken(token);
    } catch {
      throw unauthorized('Session expired or invalid token');
    }

    // Check active session (supports real logout / revocation)
    const session = await prisma.userSession.findUnique({
      where: { tokenJti: payload.jti },
    });
    if (!session || session.revokedAt || session.expiresAt < new Date()) {
      throw unauthorized('Session has been revoked or expired. Please sign in again.');
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      include: {
        role: {
          include: {
            permissions: {
              include: { permission: true },
            },
          },
        },
        branch: true,
        department: true,
      },
    });

    if (!user || !user.isActive) {
      throw unauthorized('Account is inactive or no longer exists');
    }

    req.user = {
      id: user.id,
      employeeCode: user.employeeCode,
      email: user.email,
      fullName: user.fullName,
      jobTitle: user.jobTitle,
      role: user.role.name,
      roleDisplayName: user.role.displayName,
      branchId: user.branchId,
      branchName: user.branch?.name ?? null,
      departmentId: user.departmentId,
      departmentName: user.department?.name ?? null,
      permissions: user.role.permissions.map((rp) => rp.permission.code),
      jti: payload.jti,
    };

    next();
  } catch (err) {
    next(err);
  }
}
