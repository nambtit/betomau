// End-to-end tests of the website in the engines behind the popular browsers: Chromium (Chrome, Edge),
// Firefox and WebKit (Safari), on desktop and on phone-sized screens. The "data" project checks the
// generated files once, without a browser.
import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;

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
    command: `node serve.mjs ${PORT}`,
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: true,
  },
  projects: [
    { name: 'data', testMatch: /data\.spec\.mjs/ },
    { name: 'chrome', use: { ...devices['Desktop Chrome'] }, testIgnore: /data\.spec\.mjs/ },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] }, testIgnore: /data\.spec\.mjs/ },
    { name: 'safari', use: { ...devices['Desktop Safari'] }, testIgnore: /data\.spec\.mjs/ },
    { name: 'mobile-chrome', use: { ...devices['Pixel 7'] }, testIgnore: /data\.spec\.mjs/ },
    { name: 'mobile-safari', use: { ...devices['iPhone 14'] }, testIgnore: /data\.spec\.mjs/ },
  ],
});
