import path from 'node:path';
import { defineConfig } from 'vitest/config';

const testDb = path.resolve(process.cwd(), 'data/test.db').replace(/\\/g, '/');

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    fileParallelism: false,
    globalSetup: ['./src/test/globalSetup.ts'],
    setupFiles: ['./src/test/setup.ts'],
    testTimeout: 15_000,
    env: {
      NODE_ENV: 'test',
      JWT_SECRET: 'test-studyhub-secret-min-32-karakter-123456',
      JWT_EXPIRES_IN: '7d',
      DATABASE_URL: `file:${testDb}`,
      CORS_ORIGIN: 'http://localhost:5173',
      BOT_TOKEN: '',
      BOT_USERNAME: 'StudyHubTestBot',
      DEFAULT_TIMEZONE: 'Asia/Jakarta',
    },
  },
});
