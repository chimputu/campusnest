const { defineConfig, devices } = require('@playwright/test');
require('dotenv').config({ quiet: true });

const port = process.env.PORT || 3000;
const baseURL = process.env.REAL_API_BASE_URL || `http://localhost:${port}`;

module.exports = defineConfig({
  testDir: './tests/e2e-real',
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL,
    trace: 'retain-on-failure'
  },
  webServer: {
    command: 'node backend/server.js',
    url: `${baseURL.replace(/\/$/, '')}/`,
    reuseExistingServer: !process.env.CI,
    timeout: 30000
  },
  projects: [
    { name: 'chromium-real-api', use: { ...devices['Desktop Chrome'] } }
  ]
});
