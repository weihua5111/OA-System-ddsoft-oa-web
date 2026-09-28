/**
 * Playwright 配置文件
 * @description E2E 测试配置
 */
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: '**/*.spec.ts',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  workers: 2,
  reporter: [['html', { outputFolder: 'playwright-report' }], ['list']],
  use: {
    baseURL: 'http://localhost:9527',
    // Playwright 1.49+：trace.screenshots / snapshots 必须是 boolean。20260922-chenweihua
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    viewport: { width: 1920, height: 1080 },
    actionTimeout: 10000,
    navigationTimeout: 30000,
    headless: true
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] }
    },
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] }
    },
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] }
    }
  ],
  webServer: {
    command: 'pnpm dev',
    url: 'http://localhost:9527',
    reuseExistingServer: !process.env.CI,
    timeout: 180000
  },
  timeout: 30000,
  expect: {
    timeout: 5000,
    // Studio 视觉回归（T38-02）：允许轻微抗锯齿差。20260923-chenweihua
    toHaveScreenshot: {
      maxDiffPixelRatio: 0.04,
      animations: 'disabled'
    }
  }
});
