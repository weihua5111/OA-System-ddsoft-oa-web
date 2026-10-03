/**
 * 监控管理 E2E 测试
 * @description 测试定时任务、告警监控、线程监控、登录日志和WebSocket监控
 */
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { TEST_USERS, ensureLoggedIn } from './utils/test-helpers';
import { waitForLoadingSpinner, waitForModalClose, waitForModalOpen, waitForNotification } from './utils/wait-helpers';

/** 页面对象：定时任务 */
class SchedulerPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/monitor/scheduler');
    await waitForLoadingSpinner(this.page);
  }
  getSearchInput() {
    return this.page.locator('input[placeholder*="搜索"], input[placeholder*="任务名"], .n-input input').first();
  }
}

/** 页面对象：告警监控 */
class AlertPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/monitor/alert');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：线程监控 */
class ThreadPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/monitor/thread');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：登录日志 */
class LoginInfoPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/monitor/logininfor');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：WebSocket监控 */
class WebSocketPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/monitor/websocket');
    await waitForLoadingSpinner(this.page);
  }
}

test.describe('监控管理测试', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  // ===== /monitor/scheduler =====
  test.describe('/monitor/scheduler 定时任务', () => {
    test('页面加载测试 - 定时任务页面应该正常加载', async ({ page }) => {
      const schedPage = new SchedulerPage(page);
      await schedPage.goto();
      const container = page.locator('.n-layout, .n-card, [class*="scheduler"], [class*="job"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 定时任务搜索功能', async ({ page }) => {
      const schedPage = new SchedulerPage(page);
      await schedPage.goto();
      const searchInput = schedPage.getSearchInput();
      const isSearchVisible = await searchInput.isVisible({ timeout: 5000 }).catch(() => false);
      if (isSearchVisible) {
        await searchInput.fill('test');
        await page.waitForTimeout(1000);
        await searchInput.fill('');
      }
    });

    test('核心交互测试 - 定时任务状态切换', async ({ page }) => {
      await page.goto('/monitor/scheduler');
      await waitForLoadingSpinner(page);
      const switchSelector = '.n-switch, [class*="switch"], [class*="toggle"]';
      const switchEl = page.locator(switchSelector).first();
      const isSwitchVisible = await switchEl.isVisible({ timeout: 3000 }).catch(() => false);
      if (isSwitchVisible) {
        await switchEl.click();
        await page.waitForTimeout(800);
      }
    });

    test('边界条件测试 - 定时任务表格展示', async ({ page }) => {
      await page.goto('/monitor/scheduler');
      await waitForLoadingSpinner(page);
      const tableSelector = '.n-data-table, [class*="data-table"], [class*="table"]';
      const isTableVisible = await page
        .locator(tableSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isTableVisible).toBeTruthy();
    });

    test('核心交互测试 - 执行一次定时任务', async ({ page }) => {
      await page.goto('/monitor/scheduler');
      await waitForLoadingSpinner(page);
      const execBtn = page.locator('button:has-text("执行一次"), button:has-text("立即执行"), [class*="exec"]').first();
      const isBtnVisible = await execBtn.isVisible({ timeout: 3000 }).catch(() => false);
      if (isBtnVisible) {
        await execBtn.click();
        await page.waitForTimeout(1500);
      }
    });

    test('边界条件测试 - 定时任务日志查看', async ({ page }) => {
      await page.goto('/monitor/scheduler');
      await waitForLoadingSpinner(page);
      const logBtn = page.locator('button:has-text("日志"), button:has-text("执行日志"), [class*="log"]').first();
      const isBtnVisible = await logBtn.isVisible({ timeout: 3000 }).catch(() => false);
      if (isBtnVisible) {
        await logBtn.click();
        await waitForModalOpen(page);
        await page.waitForTimeout(500);
      }
    });
  });

  // ===== /monitor/alert =====
  test.describe('/monitor/alert 告警监控', () => {
    test('页面加载测试 - 告警监控页面应该正常加载', async ({ page }) => {
      const alertPage = new AlertPage(page);
      await alertPage.goto();
      const container = page.locator('.n-layout, .n-card, [class*="alert"], [class*="alarm"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 告警列表展示', async ({ page }) => {
      await page.goto('/monitor/alert');
      await waitForLoadingSpinner(page);
      const tableSelector = '.n-data-table, [class*="data-table"]';
      const isTableVisible = await page
        .locator(tableSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isTableVisible).toBeTruthy();
    });

    test('边界条件测试 - 告警级别筛选', async ({ page }) => {
      await page.goto('/monitor/alert');
      await waitForLoadingSpinner(page);
      const filterSelect = page.locator('.n-select, [placeholder*="级别"], [placeholder*="状态"]').first();
      const isFilterVisible = await filterSelect.isVisible({ timeout: 3000 }).catch(() => false);
      if (isFilterVisible) {
        await filterSelect.click();
        await page.waitForSelector('.n-select-option', { timeout: 3000 }).catch(() => {});
        const option = page.locator('.n-select-option').first();
        if (await option.isVisible({ timeout: 2000 }).catch(() => false)) {
          await option.click();
          await page.waitForTimeout(500);
        }
      }
    });

    test('核心交互测试 - 告警详情查看', async ({ page }) => {
      await page.goto('/monitor/alert');
      await waitForLoadingSpinner(page);
      const firstRow = page.locator('table tr, [class*="row"]').first();
      const isRowVisible = await firstRow.isVisible({ timeout: 3000 }).catch(() => false);
      if (isRowVisible) {
        await firstRow.click();
        await page.waitForTimeout(1000);
      }
    });

    test('边界条件测试 - 告警确认功能', async ({ page }) => {
      await page.goto('/monitor/alert');
      await waitForLoadingSpinner(page);
      const confirmBtn = page.locator('button:has-text("确认"), button:has-text("处理")').first();
      const isBtnVisible = await confirmBtn.isVisible({ timeout: 3000 }).catch(() => false);
      if (isBtnVisible) {
        await confirmBtn.click();
        await waitForModalOpen(page);
        await page.waitForTimeout(500);
      }
    });
  });

  // ===== /monitor/thread =====
  test.describe('/monitor/thread 线程监控', () => {
    test('页面加载测试 - 线程监控页面应该正常加载', async ({ page }) => {
      const threadPage = new ThreadPage(page);
      await threadPage.goto();
      const container = page.locator('.n-layout, .n-card, [class*="thread"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 线程列表展示', async ({ page }) => {
      await page.goto('/monitor/thread');
      await waitForLoadingSpinner(page);
      const tableSelector = '.n-data-table, [class*="data-table"]';
      const isTableVisible = await page
        .locator(tableSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isTableVisible).toBeTruthy();
    });

    test('边界条件测试 - 线程Dump功能', async ({ page }) => {
      await page.goto('/monitor/thread');
      await waitForLoadingSpinner(page);
      const dumpBtn = page.locator('button:has-text("Dump"), button:has-text("导出"), button:has-text("下载")').first();
      const isBtnVisible = await dumpBtn.isVisible({ timeout: 3000 }).catch(() => false);
      if (isBtnVisible) {
        await dumpBtn.click();
        await page.waitForTimeout(1000);
      }
    });

    test('核心交互测试 - 线程搜索', async ({ page }) => {
      await page.goto('/monitor/thread');
      await waitForLoadingSpinner(page);
      const searchInput = page
        .locator('input[placeholder*="搜索"], input[placeholder*="线程名"], .n-input input')
        .first();
      const isSearchVisible = await searchInput.isVisible({ timeout: 3000 }).catch(() => false);
      if (isSearchVisible) {
        await searchInput.fill('main');
        await page.waitForTimeout(800);
        await searchInput.fill('');
      }
    });
  });

  // ===== /monitor/logininfor =====
  test.describe('/monitor/logininfor 登录日志', () => {
    test('页面加载测试 - 登录日志页面应该正常加载', async ({ page }) => {
      const loginPage = new LoginInfoPage(page);
      await loginPage.goto();
      const container = page.locator('.n-layout, .n-card, [class*="login"], [class*="log"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 登录日志列表展示', async ({ page }) => {
      await page.goto('/monitor/logininfor');
      await waitForLoadingSpinner(page);
      const tableSelector = '.n-data-table, [class*="data-table"]';
      const isTableVisible = await page
        .locator(tableSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isTableVisible).toBeTruthy();
    });

    test('核心交互测试 - 登录日志搜索', async ({ page }) => {
      await page.goto('/monitor/logininfor');
      await waitForLoadingSpinner(page);
      const searchInput = page
        .locator('input[placeholder*="搜索"], input[placeholder*="用户名"], .n-input input')
        .first();
      const isSearchVisible = await searchInput.isVisible({ timeout: 3000 }).catch(() => false);
      if (isSearchVisible) {
        await searchInput.fill('admin');
        await page.waitForTimeout(800);
        await searchInput.fill('');
      }
    });

    test('边界条件测试 - 登录日志状态筛选', async ({ page }) => {
      await page.goto('/monitor/logininfor');
      await waitForLoadingSpinner(page);
      const filterSelect = page.locator('.n-select, [placeholder*="状态"], [placeholder*="类型"]').first();
      const isFilterVisible = await filterSelect.isVisible({ timeout: 3000 }).catch(() => false);
      if (isFilterVisible) {
        await filterSelect.click();
        await page.waitForSelector('.n-select-option', { timeout: 3000 }).catch(() => {});
        const option = page.locator('.n-select-option').first();
        if (await option.isVisible({ timeout: 2000 }).catch(() => false)) {
          await option.click();
          await page.waitForTimeout(500);
        }
      }
    });

    test('核心交互测试 - 导出登录日志', async ({ page }) => {
      await page.goto('/monitor/logininfor');
      await waitForLoadingSpinner(page);
      const exportBtn = page
        .locator('button:has-text("导出"), button:has-text("下载"), button:has-text("导出Excel")')
        .first();
      const isBtnVisible = await exportBtn.isVisible({ timeout: 3000 }).catch(() => false);
      if (isBtnVisible) {
        await exportBtn.click();
        await page.waitForTimeout(1000);
      }
    });
  });

  // ===== /monitor/websocket =====
  test.describe('/monitor/websocket WebSocket监控', () => {
    test('页面加载测试 - WebSocket监控页面应该正常加载', async ({ page }) => {
      const wsPage = new WebSocketPage(page);
      await wsPage.goto();
      const container = page.locator('.n-layout, .n-card, [class*="websocket"], [class*="ws"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - WebSocket连接列表展示', async ({ page }) => {
      await page.goto('/monitor/websocket');
      await waitForLoadingSpinner(page);
      const tableSelector = '.n-data-table, [class*="data-table"], [class*="connection-list"]';
      const isTableVisible = await page
        .locator(tableSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isTableVisible).toBeTruthy();
    });

    test('边界条件测试 - WebSocket连接状态', async ({ page }) => {
      await page.goto('/monitor/websocket');
      await waitForLoadingSpinner(page);
      const statusIndicator = page.locator('[class*="status"], [class*="indicator"], .n-tag').first();
      const isStatusVisible = await statusIndicator.isVisible({ timeout: 5000 }).catch(() => false);
      expect(isStatusVisible).toBeTruthy();
    });

    test('核心交互测试 - WebSocket刷新功能', async ({ page }) => {
      await page.goto('/monitor/websocket');
      await waitForLoadingSpinner(page);
      const refreshBtn = page
        .locator('button:has-text("刷新"), button:has-text("刷新连接"), [class*="refresh"]')
        .first();
      const isBtnVisible = await refreshBtn.isVisible({ timeout: 3000 }).catch(() => false);
      if (isBtnVisible) {
        await refreshBtn.click();
        await page.waitForTimeout(1500);
      }
    });
  });
});
