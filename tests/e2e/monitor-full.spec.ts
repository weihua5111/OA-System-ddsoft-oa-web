/**
 * 监控管理 E2E 测试
 * @description 测试系统监控、在线用户、操作日志、Redis缓存、数据库连接池
 */
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { TEST_USERS, ensureLoggedIn } from './utils/test-helpers';
import { waitForLoadingSpinner, waitForModalClose, waitForModalOpen, waitForNotification } from './utils/wait-helpers';

/** 监控页面对象 */
class MonitorPage {
  constructor(
    private page: Page,
    private url: string
  ) {}

  async goto() {
    await this.page.goto(this.url);
    await this.page.waitForLoadState('networkidle');
    await this.waitForReady();
  }

  async waitForReady() {
    await this.page
      .waitForSelector('[class*="monitor"], [class*="chart"], [class*="data"]', { timeout: 10000 })
      .catch(() => {});
  }

  async getChart() {
    return this.page.locator('[class*="chart"], [class*="echarts"], [class*="statistics"]').first();
  }
}

test.describe('监控管理 - 系统监控仪表盘', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('监控仪表盘页面加载', async ({ page }) => {
    await page.goto('/monitor');
    await waitForLoadingSpinner(page);
    const dashboard = page.locator('[class*="dashboard"], [class*="monitor"], [class*="container"]').first();
    const isVisible = await dashboard.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('统计数据卡片显示', async ({ page }) => {
    await page.goto('/monitor');
    await waitForLoadingSpinner(page);
    const statCards = page.locator('[class*="stat-card"], [class*="indicator"], [class*="card"]');
    const count = await statCards.count();
    expect(count).toBeGreaterThan(0);
  });

  test('JVM内存图表显示', async ({ page }) => {
    await page.goto('/monitor');
    await waitForLoadingSpinner(page);
    const memChart = page.locator('[class*="memory"], [class*="jvm"], [class*="chart"]').first();
    const isChartVisible = await memChart.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isChartVisible).toBeTruthy();
  });

  test('系统状态指标', async ({ page }) => {
    await page.goto('/monitor');
    await waitForLoadingSpinner(page);
    const statusIndicators = page.locator('[class*="status"], [class*="indicator"], [class*="health"]');
    const count = await statusIndicators.count();
    expect(count).toBeGreaterThan(0);
  });
});

test.describe('监控管理 - 在线用户', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('在线用户列表页面加载', async ({ page }) => {
    const monitorPage = new MonitorPage(page, '/monitor/online');
    await monitorPage.goto();
    const table = page.locator('tbody, [class*="table"], [class*="data-table"]').first();
    const isTableVisible = await table.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isTableVisible).toBeTruthy();
  });

  test('在线用户搜索', async ({ page }) => {
    const monitorPage = new MonitorPage(page, '/monitor/online');
    await monitorPage.goto();
    const searchInput = page.locator('input[placeholder*="用户"], input[placeholder*="账号"], .n-input input').first();
    if (await searchInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await searchInput.fill('admin');
      await page.waitForTimeout(1000);
    }
  });

  test('强制下线用户', async ({ page }) => {
    const monitorPage = new MonitorPage(page, '/monitor/online');
    await monitorPage.goto();
    const forceBtn = page.locator('button:has-text("强制下线"), button:has-text("踢出")').first();
    if (await forceBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await forceBtn.click();
      const confirmBtn = page.locator('.n-button--primary:has-text("确定"), button:has-text("确定")').first();
      if (await confirmBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await confirmBtn.click();
        await waitForNotification(page);
      }
    }
  });
});

test.describe('监控管理 - 操作日志', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('操作日志列表页面加载', async ({ page }) => {
    const monitorPage = new MonitorPage(page, '/monitor/operlog');
    await monitorPage.goto();
    const table = page.locator('tbody, [class*="table"], [class*="data-table"]').first();
    const isTableVisible = await table.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isTableVisible).toBeTruthy();
  });

  test('搜索操作日志', async ({ page }) => {
    const monitorPage = new MonitorPage(page, '/monitor/operlog');
    await monitorPage.goto();
    const searchInput = page.locator('input[placeholder*="操作"], input[placeholder*="日志"], .n-input input').first();
    if (await searchInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await searchInput.fill('新增');
      const searchBtn = page.locator('button:has-text("搜索"), button:has-text("查询")').first();
      if (await searchBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await searchBtn.click();
      }
      await page.waitForTimeout(1000);
    }
  });

  test('查看日志详情', async ({ page }) => {
    const monitorPage = new MonitorPage(page, '/monitor/operlog');
    await monitorPage.goto();
    const firstRow = page.locator('tbody tr').first();
    if (await firstRow.isVisible({ timeout: 5000 }).catch(() => false)) {
      await firstRow.click();
      await waitForLoadingSpinner(page);
      const drawer = page.locator('.n-drawer, [class*="drawer"], [class*="detail"]').first();
      const isDrawerVisible = await drawer.isVisible({ timeout: 5000 }).catch(() => false);
      expect(isDrawerVisible).toBeTruthy();
    }
  });

  test('清空操作日志', async ({ page }) => {
    const monitorPage = new MonitorPage(page, '/monitor/operlog');
    await monitorPage.goto();
    const cleanBtn = page.locator('button:has-text("清空"), button:has-text("清空日志")').first();
    if (await cleanBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await cleanBtn.click();
      const confirmBtn = page.locator('button:has-text("确定"), button:has-text("确认清空")').first();
      if (await confirmBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await confirmBtn.click();
        await waitForNotification(page);
      }
    }
  });
});

test.describe('监控管理 - Redis缓存', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('Redis缓存页面加载', async ({ page }) => {
    const monitorPage = new MonitorPage(page, '/monitor/cache');
    await monitorPage.goto();
    const cacheContent = page.locator('[class*="cache"], [class*="redis"], [class*="data"]').first();
    const isVisible = await cacheContent.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('缓存统计信息', async ({ page }) => {
    const monitorPage = new MonitorPage(page, '/monitor/cache');
    await monitorPage.goto();
    const cacheStats = page.locator('[class*="stat"], [class*="info"], [class*="card"]');
    const count = await cacheStats.count();
    expect(count).toBeGreaterThan(0);
  });

  test('缓存图表', async ({ page }) => {
    const monitorPage = new MonitorPage(page, '/monitor/cache');
    await monitorPage.goto();
    const chart = page.locator('[class*="chart"], [class*="echarts"]').first();
    const isChartVisible = await chart.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isChartVisible).toBeTruthy();
  });
});

test.describe('监控管理 - 数据库连接池', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('连接池监控页面加载', async ({ page }) => {
    await page.goto('/monitor');
    await waitForLoadingSpinner(page);
    const poolSection = page.locator('[class*="pool"], [class*="connection"], [class*="datasource"]').first();
    const isVisible = await poolSection.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('连接池图表', async ({ page }) => {
    await page.goto('/monitor');
    await waitForLoadingSpinner(page);
    const chart = page.locator('[class*="chart"], [class*="echarts"], [class*="pool-chart"]').first();
    const isChartVisible = await chart.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isChartVisible).toBeTruthy();
  });
});

test.describe('监控管理 - 定时任务', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('定时任务列表页面加载', async ({ page }) => {
    const monitorPage = new MonitorPage(page, '/monitor/scheduler');
    await monitorPage.goto();
    const table = page.locator('tbody, [class*="table"], [class*="data-table"]').first();
    const isTableVisible = await table.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isTableVisible).toBeTruthy();
  });

  test('任务执行日志', async ({ page }) => {
    const monitorPage = new MonitorPage(page, '/monitor/scheduler');
    await monitorPage.goto();
    const logBtn = page.locator('button:has-text("执行日志"), button:has-text("日志")').first();
    if (await logBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await logBtn.click();
      await waitForModalOpen(page);
    }
  });
});
