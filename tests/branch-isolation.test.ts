import { describe, it, expect, beforeEach, vi } from 'vitest';
import request from 'supertest';
import { RoleName } from '@prisma/client';
import { createApp } from '../backend/src/app';
import { prisma } from '../backend/src/config/prisma';
import { signAuthToken } from '../backend/src/utils/jwt';

const app = createApp();
const db = prisma as any;

function authFor(role: RoleName, id: string, branchId: string | null) {
  const { token, jti, expiresAt } = signAuthToken({ id, email: 'user@banksmart.demo', role, branchId });
  db.userSession.findUnique.mockResolvedValue({ tokenJti: jti, userId: id, revokedAt: null, expiresAt });
  db.user.findUnique.mockResolvedValue({
    id,
    employeeCode: 'EMP-MGR',
    email: 'manager@banksmart.demo',
    fullName: 'Sneha Reddy',
    jobTitle: 'Branch Manager',
    isActive: true,
    branchId,
    branch: branchId ? { id: branchId, name: 'Tech Corridor', code: 'BLR-002' } : null,
    departmentId: 'd1',
    department: { id: 'd1', name: 'Operations' },
    role: { name: role, displayName: role, permissions: [] },
  });
  return token;
}

describe('Branch Manager & Employee Data Isolation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('Branch Manager requesting another branch users is rejected with 403', async () => {
    const token = authFor(RoleName.BRANCH_MANAGER, 'mgr-1', 'branch-BLR');
    const res = await request(app)
      .get('/api/users?branchId=branch-DEL')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
  });

  it('Branch Manager listing users is automatically scoped to assigned branch', async () => {
    const token = authFor(RoleName.BRANCH_MANAGER, 'mgr-1', 'branch-BLR');
    db.user.findMany.mockResolvedValue([]);
    const res = await request(app).get('/api/users').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(db.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ branchId: 'branch-BLR' }),
      })
    );
  });

  it('Employee cannot access another employee certificate', async () => {
    const token = authFor(RoleName.EMPLOYEE, 'emp-self', 'branch-BLR');
    db.certificate.findUnique.mockResolvedValue({
      id: 'cert-other',
      userId: 'emp-other',
      user: { id: 'emp-other', branchId: 'branch-BLR' },
      course: { id: 'c1', code: 'KYC-AWR-201', title: 'KYC' },
    });

    const res = await request(app)
      .get('/api/certificates/cert-other')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
  });
});
