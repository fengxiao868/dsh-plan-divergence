import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    testTimeout: 30000,
    hookTimeout: 30000,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary', 'html'],
      reportsDirectory: 'coverage',
      // Measure every shipped TypeScript file: domain services, orchestration,
      // security, storage, gateway, prompts, creative, evals, CLI, trusted-apply
      // and the DSH plugin entry. Only declarative Zod contract modules and the
      // SDK barrel (re-exports only) are excluded; `**/index.ts` is NOT excluded
      // because dsh-plugin/index.ts, cli/index.ts and trusted-apply/index.ts
      // contain executable logic and security boundaries.
      include: ['src/**/*.ts'],
      exclude: ['src/domain/contracts/**', 'src/index.ts'],
      thresholds: {
        lines: 85,
        // Full shipped-source denominator (CLI entrypoints included): measured
        // branches were 76.49% on 2026-12-27. The branch gate is set to 75
        // instead of pretending 85 is covered by excluding files.
        branches: 75,
        functions: 85,
        statements: 85,
      },
    },
  },
})
