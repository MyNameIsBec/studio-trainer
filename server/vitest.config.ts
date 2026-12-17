import { defineConfig } from 'vitest/config';

// Test che lanciano processi reali e controlli globali (pgrep -f, tempi): niente parallelismo tra file.
// testTimeout/hookTimeout > dei 5 s/20 s di esecuzione che i test esercitano.
export default defineConfig({
  test: {
    name: 'server',
    include: ['test/**/*.test.ts'],
    testTimeout: 30_000,
    hookTimeout: 30_000,
    fileParallelism: false,
  },
});
