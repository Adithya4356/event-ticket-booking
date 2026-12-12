import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    pool: 'threads',
    testTimeout: 15000,
    reporters: ['verbose'],
    // bcrypt is deliberately slow; tests only need the hashing contract, not the cost.
    env: { BCRYPT_ROUNDS: '4', JWT_SECRET: 'test-only-secret' },
  },
});
