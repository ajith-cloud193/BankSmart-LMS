import { describe, it, expect, beforeEach, vi } from 'vitest';
import request from 'supertest';
import { RoleName } from '@prisma/client';
import { createApp } from '../backend/src/app';
import { prisma } from '../backend/src/config/prisma';
import { signAuthToken } from '../backend/src/utils/jwt';

const app = createApp();
const db = prisma as any;

function authEmployee() {
  const { token, jti, expiresAt } = signAuthToken({ id: 'emp-1', email: 'employee@banksmart.demo', role: RoleName.EMPLOYEE, branchId: 'b1' });
  db.userSession.findUnique.mockResolvedValue({ tokenJti: jti, userId: 'emp-1', revokedAt: null, expiresAt });
  db.user.findUnique.mockResolvedValue({
    id: 'emp-1',
    employeeCode: 'EMP-1005',
    email: 'employee@banksmart.demo',
    fullName: 'Karthik Sharma',
    jobTitle: 'Officer',
    isActive: true,
    branchId: 'b1',
    branch: { id: 'b1', name: 'Tech Corridor', code: 'BLR-002' },
    departmentId: 'd1',
    department: { id: 'd1', name: 'CX' },
    role: { name: RoleName.EMPLOYEE, displayName: 'Employee', permissions: [] },
  });
  return token;
}

describe('Assessments & Automatic Certification', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.auditLog.create.mockResolvedValue({});
    db.notification.create.mockResolvedValue({});
  });

  it('Hides correctIndex and explanation from learners fetching an assessment', async () => {
    const token = authEmployee();
    db.assessment.findUnique.mockResolvedValue({
      id: 'a1',
      title: 'KYC Quiz',
      passScore: 70,
      timeLimitMinutes: 20,
      course: { id: 'c1', code: 'KYC-AWR-201', title: 'KYC Awareness', category: 'KYC_AWARENESS', passScore: 70 },
      questions: [
        { id: 'q1', prompt: 'Question?', options: ['A', 'B'], correctIndex: 1, explanation: 'Secret explanation', status: 'APPROVED' },
      ],
    });
    db.submission.findMany.mockResolvedValue([]);

    const res = await request(app).get('/api/assessments/a1').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.assessment.questions[0].correctIndex).toBeUndefined();
    expect(res.body.assessment.questions[0].explanation).toBeUndefined();
  });

  it('Auto-scores passing submission and issues certificate', async () => {
    const token = authEmployee();
    db.assessment.findUnique.mockResolvedValue({
      id: 'a1',
      courseId: 'c1',
      passScore: 70,
      course: { id: 'c1', code: 'KYC-AWR-201', title: 'KYC Awareness', isMandatory: true },
      questions: [
        { id: 'q1', prompt: 'Q1', options: ['A', 'B'], correctIndex: 1, points: 1, explanation: 'Exp 1', sourceRef: 'Ref 1' },
        { id: 'q2', prompt: 'Q2', options: ['A', 'B'], correctIndex: 0, points: 1, explanation: 'Exp 2', sourceRef: 'Ref 2' },
      ],
    });
    db.submission.count.mockResolvedValue(0);
    db.submission.create.mockImplementation(async (args: any) => ({ id: 'sub-1', ...args.data }));
    db.enrollment.upsert.mockResolvedValue({});
    db.certificate.upsert.mockImplementation(async (args: any) => ({ id: 'cert-1', ...args.create }));

    const res = await request(app)
      .post('/api/assessments/a1/submit')
      .set('Authorization', `Bearer ${token}`)
      .send({ answers: { q1: 1, q2: 0 }, durationSec: 90 });

    expect(res.status).toBe(201);
    expect(res.body.score).toBe(100);
    expect(res.body.passed).toBe(true);
    expect(res.body.certificate).toBeTruthy();
    expect(db.certificate.upsert).toHaveBeenCalledTimes(1);
  });
});
