import { vi } from 'vitest';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'banksmart_test_jwt_secret_key_for_vitest_2026';
process.env.AI_PROVIDER = 'demo';

// Provide a clean mockable Prisma client for unit/integration tests when Postgres isn't booted locally
vi.mock('../backend/src/config/prisma', () => {
  const mockPrisma = {
    user: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      count: vi.fn(),
    },
    userSession: {
      findUnique: vi.fn(),
      create: vi.fn(),
      updateMany: vi.fn(),
    },
    role: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
    },
    rolePermission: {
      deleteMany: vi.fn(),
      createMany: vi.fn(),
    },
    permission: {
      findMany: vi.fn(),
    },
    branch: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      count: vi.fn(),
    },
    department: {
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    course: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      count: vi.fn(),
    },
    courseModule: {
      count: vi.fn(),
      create: vi.fn(),
    },
    lesson: {
      findUnique: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
    },
    enrollment: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      upsert: vi.fn(),
    },
    lessonProgress: {
      upsert: vi.fn(),
      count: vi.fn(),
      findMany: vi.fn(),
    },
    assessment: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
    },
    question: {
      create: vi.fn(),
      update: vi.fn(),
      count: vi.fn(),
    },
    submission: {
      findMany: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
    },
    certificate: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      upsert: vi.fn(),
      count: vi.fn(),
    },
    notification: {
      findMany: vi.fn(),
      create: vi.fn(),
      createMany: vi.fn(),
      updateMany: vi.fn(),
      count: vi.fn(),
    },
    auditLog: {
      findMany: vi.fn(),
      create: vi.fn(),
      count: vi.fn(),
    },
    aIInteraction: {
      findMany: vi.fn(),
      create: vi.fn(),
    },
    platformSetting: {
      findMany: vi.fn(),
      upsert: vi.fn(),
    },
    $transaction: vi.fn(async (ops: any[]) => Promise.all(ops)),
  };

  return { prisma: mockPrisma };
});
