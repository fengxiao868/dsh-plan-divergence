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
      // Executable core: domain services, orchestration, security, storage, gateway and prompt registry.
      // Declarative Zod schema modules (src/domain/contracts/**) and the src/index.ts barrel contain no
      // business logic and are excluded from coverage.
      include: ['src/domain/**', 'src/orchestration/**', 'src/security/**', 'src/storage/**', 'src/gateway/**', 'src/prompts/**'],
      exclude: ['src/domain/contracts/**', '**/index.ts'],
      thresholds: {
        lines: 85,
        branches: 85,
        functions: 85,
        statements: 85,
      },
    },
  },
})
