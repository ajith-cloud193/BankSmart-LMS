import jwt, { SignOptions } from 'jsonwebtoken';
import crypto from 'crypto';
import { RoleName } from '@prisma/client';
import { env } from '../config/env';

export interface AuthTokenPayload {
  sub: string;
  jti: string;
  email: string;
  role: RoleName;
  branchId: string | null;
}

export function signAuthToken(user: {
  id: string;
  email: string;
  role: RoleName;
  branchId: string | null;
}): { token: string; jti: string; expiresAt: Date } {
  const jti = crypto.randomUUID();
  const options: SignOptions = {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
  };
  const payload: AuthTokenPayload = {
    sub: user.id,
    jti,
    email: user.email,
    role: user.role,
    branchId: user.branchId,
  };
  const token = jwt.sign(payload, env.JWT_SECRET, options);
  const decoded = jwt.decode(token) as { exp?: number } | null;
  const expiresAt = decoded?.exp ? new Date(decoded.exp * 1000) : new Date(Date.now() + 8 * 3600 * 1000);
  return { token, jti, expiresAt };
}

export function verifyAuthToken(token: string): AuthTokenPayload {
  return jwt.verify(token, env.JWT_SECRET) as AuthTokenPayload;
}
