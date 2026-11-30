// Keep Playwright's browser binaries on D: (C: has no space).
process.env.PLAYWRIGHT_BROWSERS_PATH ||= 'D:\\tools\\ms-playwright';

const path = require('path');
const { defineConfig, devices } = require('@playwright/test');

const ROOT = path.resolve(__dirname, '..'); // repo root

module.exports = defineConfig({
  testDir: './tests',
  fullyParallel: false, // tests share one MongoDB, so run them in order
  workers: 1,
  retries: 0,
  timeout: 30_000,
  reporter: [['list'], ['html', { open: 'never' }]],

  // Re-seed the database before every run so tests start from known data.
  globalSetup: require.resolve('./global-setup.js'),

  use: {
    baseURL: 'http://localhost:3000',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    video: 'retain-on-failure',
  },

  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],

  // Starts backend + frontend automatically (MongoDB must already be running).
  // If you already have them running, Playwright just reuses them.
  webServer: [
    {
      command: 'node backend/server.js',
      cwd: ROOT,
      url: 'http://localhost:5000/api/products',
      reuseExistingServer: true,
      timeout: 60_000,
    },
    {
      command: 'npm start --prefix frontend',
      cwd: ROOT,
      url: 'http://localhost:3000',
      reuseExistingServer: true,
      timeout: 180_000,
      env: { BROWSER: 'none' },
    },
  ],
});
