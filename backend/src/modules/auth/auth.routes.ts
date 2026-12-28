import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { verifyPassword } from '../../utils/password';
import { signAuthToken } from '../../utils/jwt';
import { unauthorized } from '../../utils/errors';
import { validateBody } from '../../middleware/validate';
import { authenticate } from '../../middleware/auth';
import { loginRateLimiter } from '../../middleware/rateLimit';
import { recordAudit } from '../../middleware/audit';

export const authRouter = Router();

const loginSchema = z.object({
  email: z.string().email('Valid email is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

// Public metadata for role-based demo quick login (never exposes passwords/tokens)
authRouter.get('/demo-accounts', (_req, res) => {
  res.json({
    accounts: [
      { role: 'SUPER_ADMIN', label: 'Super Admin', name: 'Aarav Mehta', email: 'superadmin@banksmart.demo', scope: 'Platform-wide Governance' },
      { role: 'BANK_ADMIN', label: 'Bank Admin', name: 'Priya Nair', email: 'bankadmin@banksmart.demo', scope: 'Workforce & Compliance' },
      { role: 'TRAINER', label: 'Trainer', name: 'Rohan Kulkarni', email: 'trainer@banksmart.demo', scope: 'Courses, Quizzes & AI Drafts' },
      { role: 'BRANCH_MANAGER', label: 'Branch Manager', name: 'Sneha Reddy', email: 'manager@banksmart.demo', scope: 'Tech Corridor Branch (BLR-002)' },
      { role: 'EMPLOYEE', label: 'Employee', name: 'Karthik Sharma', email: 'employee@banksmart.demo', scope: 'Assigned Learning & AI Assistant' },
    ],
    demoNote: 'Synthetic demo environment only. Use the configured demo password shown in README.',
  });
});

authRouter.post('/login', loginRateLimiter, validateBody(loginSchema), async (req, res, next) => {
  try {
    const email = req.body.email.trim().toLowerCase();
    const { password } = req.body;

    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        role: { include: { permissions: { include: { permission: true } } } },
        branch: true,
        department: true,
      },
    });

    if (!user || !user.isActive) {
      await recordAudit({
        action: 'AUTH_LOGIN_FAILED',
        entityType: 'Auth',
        summary: `Failed login attempt for ${email}`,
        ipAddress: req.ip,
      });
      throw unauthorized('Invalid email or password');
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      await recordAudit({
        actorId: user.id,
        action: 'AUTH_LOGIN_FAILED',
        entityType: 'Auth',
        summary: `Invalid password provided for ${email}`,
        ipAddress: req.ip,
      });
      throw unauthorized('Invalid email or password');
    }

    const { token, jti, expiresAt } = signAuthToken({
      id: user.id,
      email: user.email,
      role: user.role.name,
      branchId: user.branchId,
    });

    await prisma.userSession.create({
      data: {
        userId: user.id,
        tokenJti: jti,
        expiresAt,
        userAgent: req.headers['user-agent']?.slice(0, 250) ?? null,
        ipAddress: req.ip ?? null,
      },
    });

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    await recordAudit({
      actorId: user.id,
      action: 'AUTH_LOGIN_SUCCESS',
      entityType: 'Auth',
      entityId: user.id,
      summary: `${user.fullName} (${user.role.displayName}) signed in`,
      ipAddress: req.ip,
    });

    res.json({
      token,
      expiresAt: expiresAt.toISOString(),
      user: {
        id: user.id,
        employeeCode: user.employeeCode,
        email: user.email,
        fullName: user.fullName,
        jobTitle: user.jobTitle,
        avatarColor: user.avatarColor,
        role: user.role.name,
        roleDisplayName: user.role.displayName,
        branchId: user.branchId,
        branchName: user.branch?.name ?? null,
        branchCode: user.branch?.code ?? null,
        departmentId: user.departmentId,
        departmentName: user.department?.name ?? null,
        permissions: user.role.permissions.map((rp) => rp.permission.code),
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', authenticate, async (req, res, next) => {
  try {
    await prisma.userSession.updateMany({
      where: { tokenJti: req.user!.jti },
      data: { revokedAt: new Date() },
    });
    await recordAudit({
      actorId: req.user!.id,
      action: 'AUTH_LOGOUT',
      entityType: 'Auth',
      entityId: req.user!.id,
      summary: `${req.user!.fullName} signed out`,
      ipAddress: req.ip,
    });
    res.json({ message: 'Signed out successfully' });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', authenticate, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      include: {
        role: { include: { permissions: { include: { permission: true } } } },
        branch: true,
        department: true,
      },
    });
    if (!user) throw unauthorized();
    res.json({
      user: {
        id: user.id,
        employeeCode: user.employeeCode,
        email: user.email,
        fullName: user.fullName,
        jobTitle: user.jobTitle,
        avatarColor: user.avatarColor,
        role: user.role.name,
        roleDisplayName: user.role.displayName,
        branchId: user.branchId,
        branchName: user.branch?.name ?? null,
        branchCode: user.branch?.code ?? null,
        departmentId: user.departmentId,
        departmentName: user.department?.name ?? null,
        permissions: user.role.permissions.map((rp) => rp.permission.code),
        lastLoginAt: user.lastLoginAt,
      },
    });
  } catch (err) {
    next(err);
  }
});
