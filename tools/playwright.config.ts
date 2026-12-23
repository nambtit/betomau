// End-to-end tests of the website in the engines behind the popular browsers: Chromium (Chrome, Edge),
// Firefox and WebKit (Safari), on desktop and on phone-sized screens. The "data" project checks the
// generated files once, without a browser. The local server listens on PORT from the environment
// (default 4173), so two checkouts can run their suites at the same time on different ports.
import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.PORT) || 4173;

export default defineConfig({
  testDir: './tests',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: true,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  outputDir: 'test-results',
  use: {
    baseURL: `http://localhost:${PORT}/`,
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `node serve.ts ${PORT}`,
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: true,
  },
  projects: [
    { name: 'data', testMatch: /data\.spec\.ts/ },
    { name: 'chrome', use: { ...devices['Desktop Chrome'] }, testIgnore: /data\.spec\.ts/ },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] }, testIgnore: /data\.spec\.ts/ },
    { name: 'safari', use: { ...devices['Desktop Safari'] }, testIgnore: /data\.spec\.ts/ },
    { name: 'mobile-chrome', use: { ...devices['Pixel 7'] }, testIgnore: /data\.spec\.ts/ },
    { name: 'mobile-safari', use: { ...devices['iPhone 14'] }, testIgnore: /data\.spec\.ts/ },
  ],
});
