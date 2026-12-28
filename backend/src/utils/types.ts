import { RoleName } from '@prisma/client';

export interface AuthUser {
  id: string;
  employeeCode: string;
  email: string;
  fullName: string;
  jobTitle: string;
  role: RoleName;
  roleDisplayName: string;
  branchId: string | null;
  branchName: string | null;
  departmentId: string | null;
  departmentName: string | null;
  permissions: string[];
  jti: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function sanitizeUser(user: any) {
  if (!user) return null;
  const { passwordHash: _passwordHash, ...safe } = user;
  return safe;
}
