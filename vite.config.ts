import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: '/quantum-arcade/',
  test: { include: ['src/**/*.test.ts'] },
});
