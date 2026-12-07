import { defineConfig } from 'vitest/config';
import path from 'node:path';
export default defineConfig({
  resolve: { alias: { '@': path.resolve(__dirname, '.') } },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    testTimeout: 30000,
    fileParallelism: false,
    globalSetup: ['tests/global-setup.ts'],
    env: { DATABASE_URL: 'file:./test.db', ANTHROPIC_API_KEY: '' },
  },
});
