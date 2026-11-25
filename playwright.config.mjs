import { defineConfig } from '@playwright/test';
// Test server port is separate from the user-facing 8787 so a running app is never reused.
const port = process.env.HANGEULDAM_TEST_PORT || '18787';
export default defineConfig({
  testDir: './tests', timeout: 90000, expect: { timeout: 15000 },
  fullyParallel: false, workers: 1,
  outputDir: process.env.QA_OUTPUT_DIR ? `${process.env.QA_OUTPUT_DIR}/playwright-results` : '.test-data/results/playwright-results',
  reporter: [['list']],
  use: { baseURL: process.env.VIEWER_URL || `http://localhost:${port}/`, viewport: { width: 1440, height: 1000 }, trace: 'retain-on-failure' },
  webServer: process.env.VIEWER_URL ? undefined : { command: `python3 scripts/serve.py --port ${port}`, url: `http://localhost:${port}/`, reuseExistingServer: false },
});
