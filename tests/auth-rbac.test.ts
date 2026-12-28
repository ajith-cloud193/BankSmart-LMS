import { describe, it, expect, beforeEach, vi } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { RoleName } from '@prisma/client';
import { createApp } from '../backend/src/app';
import { prisma } from '../backend/src/config/prisma';
import { signAuthToken } from '../backend/src/utils/jwt';

const app = createApp();
const db = prisma as any;

function mockAuthenticatedUser(role: RoleName, id = 'u1', branchId: string | null = 'b1') {
  const { token, jti, expiresAt } = signAuthToken({ id, email: `${role.toLowerCase()}@banksmart.demo`, role, branchId });
  db.userSession.findUnique.mockResolvedValue({ tokenJti: jti, userId: id, revokedAt: null, expiresAt });
  db.user.findUnique.mockResolvedValue({
    id,
    employeeCode: 'EMP-1001',
    email: `${role.toLowerCase()}@banksmart.demo`,
    fullName: `Test ${role}`,
    jobTitle: 'Demo Staff',
    isActive: true,
    branchId,
    branch: branchId ? { id: branchId, name: 'Tech Corridor Branch', code: 'BLR-002' } : null,
    departmentId: 'd1',
    department: { id: 'd1', name: 'Operations' },
    role: { name: role, displayName: role, permissions: [{ permission: { code: 'courses:view' } }] },
  });
  return token;
}

describe('Auth, Security & RBAC', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.auditLog.create.mockResolvedValue({});
  });

  it('GET /api/health returns service OK', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('GET /api/auth/demo-accounts lists all 5 roles without exposing passwords', async () => {
    const res = await request(app).get('/api/auth/demo-accounts');
    expect(res.status).toBe(200);
    expect(res.body.accounts).toHaveLength(5);
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');
    expect(JSON.stringify(res.body)).not.toContain('Password@123');
  });

  it('POST /api/auth/login succeeds with valid credentials and creates a session', async () => {
    const hash = await bcrypt.hash('Password@123', 4);
    db.user.findUnique.mockResolvedValue({
      id: 'emp-1',
      employeeCode: 'EMP-1005',
      email: 'employee@banksmart.demo',
      passwordHash: hash,
      fullName: 'Karthik Sharma',
      jobTitle: 'Officer',
      avatarColor: '#0d9488',
      isActive: true,
      branchId: 'b1',
      branch: { id: 'b1', name: 'Tech Corridor', code: 'BLR-002' },
      departmentId: 'd1',
      department: { id: 'd1', name: 'CX' },
      role: { name: RoleName.EMPLOYEE, displayName: 'Employee', permissions: [{ permission: { code: 'courses:view' } }] },
    });
    db.userSession.create.mockResolvedValue({});
    db.user.update.mockResolvedValue({});

    const res = await request(app).post('/api/auth/login').send({
      email: 'employee@banksmart.demo',
      password: 'Password@123',
    });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.user.role).toBe('EMPLOYEE');
    expect(db.userSession.create).toHaveBeenCalledTimes(1);
  });

  it('POST /api/auth/login rejects invalid password', async () => {
    const hash = await bcrypt.hash('Correct@123', 4);
    db.user.findUnique.mockResolvedValue({
      id: 'emp-1',
      email: 'employee@banksmart.demo',
      passwordHash: hash,
      isActive: true,
      role: { name: RoleName.EMPLOYEE, displayName: 'Employee', permissions: [] },
    });

    const res = await request(app).post('/api/auth/login').send({
      email: 'employee@banksmart.demo',
      password: 'WrongPassword!',
    });
    expect(res.status).toBe(401);
  });

  it('Protected route rejects missing Authorization token', async () => {
    const res = await request(app).get('/api/users');
    expect(res.status).toBe(401);
  });

  it('EMPLOYEE cannot access admin audit logs or platform settings', async () => {
    const token = mockAuthenticatedUser(RoleName.EMPLOYEE);
    const auditRes = await request(app).get('/api/audit').set('Authorization', `Bearer ${token}`);
    const settingsRes = await request(app).get('/api/settings').set('Authorization', `Bearer ${token}`);
    const usersRes = await request(app).get('/api/users').set('Authorization', `Bearer ${token}`);

    expect(auditRes.status).toBe(403);
    expect(settingsRes.status).toBe(403);
    expect(usersRes.status).toBe(403);
  });

  it('BANK_ADMIN cannot modify platform settings (SUPER_ADMIN only)', async () => {
    const token = mockAuthenticatedUser(RoleName.BANK_ADMIN);
    const res = await request(app)
      .put('/api/settings')
      .set('Authorization', `Bearer ${token}`)
      .send({ settings: [{ key: 'bank_name', value: 'Hacked' }] });
    expect(res.status).toBe(403);
  });
});
