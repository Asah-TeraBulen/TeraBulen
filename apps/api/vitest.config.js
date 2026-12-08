import { defineConfig } from 'vitest/config'

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL ?? 'postgres://postgres:test@localhost:5433/postgres'

export default defineConfig({
  test: {
    globalSetup: './tests/global-setup.js',
    setupFiles: './tests/setup.js',
    fileParallelism: false, // semua file test memakai satu database
    testTimeout: 15_000, // hash scrypt ±0,4 dtk per login; tes batas login memakai banyak login
    env: {
      TEST_DATABASE_URL,
      DATABASE_URL: TEST_DATABASE_URL,
      JWT_SECRET: 'test-secret-yang-cukup-panjang',
      WEB_ORIGIN: 'http://localhost:5173',
    },
  },
})
