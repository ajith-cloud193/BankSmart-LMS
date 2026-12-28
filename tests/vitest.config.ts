import path from 'path';

const backendModules = path.resolve(__dirname, '../backend/node_modules');

export default {
  resolve: {
    alias: {
      supertest: path.join(backendModules, 'supertest'),
      bcryptjs: path.join(backendModules, 'bcryptjs'),
      '@prisma/client': path.join(backendModules, '@prisma/client'),
      vitest: path.join(backendModules, 'vitest'),
    },
  },
  test: {
    globals: true,
    environment: 'node',
    include: ['../tests/**/*.test.ts'],
    setupFiles: [path.resolve(__dirname, './setup.ts')],
    testTimeout: 15000,
    root: path.resolve(__dirname, '../backend'),
    server: {
      deps: {
        external: ['supertest', 'bcryptjs', '@prisma/client'],
      },
    },
  },
};
