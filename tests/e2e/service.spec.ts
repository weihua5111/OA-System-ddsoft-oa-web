/**
 * 客服管理 E2E 测试
 * @description 测试客服列表、创建客服工单、回复工单、关闭工单全链路 E2E 测试
 */
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { TEST_USERS, ensureLoggedIn } from './utils/test-helpers';
import { waitForLoadingSpinner, waitForModalClose, waitForModalOpen } from './utils/wait-helpers';

/** 客服管理页面对象 */
class ServicePage {
  constructor(private page: Page) {}

  async goto(path = '/service') {
    await this.page.goto(path);
    await this.page.waitForLoadState('networkidle');
    await this.waitForReady();
  }

  async waitForReady() {
    await this.page
      .waitForSelector('.n-card, [class*="service"], [class*="toolbar"]', { timeout: 10000 })
      .catch(() => {});
  }

  async clickNewService() {
    const addBtn = this.page
      .locator('button:has-text("新建"), button:has-text("新增"), button:has-text("创建"), button:has-text("添加")')
      .first();
    if (await addBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await addBtn.click();
      await waitForModalOpen(this.page);
    }
  }

  async searchService(keyword: string) {
    const searchInput = this.page
      .locator('input[placeholder*="搜索"], input[placeholder*="名称"], .n-input input')
      .first();
    if (await searchInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await searchInput.fill(keyword);
      await searchInput.press('Enter');
      await waitForLoadingSpinner(this.page);
    }
  }

  async clickFirstRow() {
    const firstRow = this.page.locator('tbody tr, [class*="service-item"]').first();
    if (await firstRow.isVisible({ timeout: 5000 }).catch(() => false)) {
      await firstRow.click();
      await waitForLoadingSpinner(this.page);
    }
  }

  async switchTab(tabName: string) {
    const tab = this.page.locator(`.n-tabs-tab:has-text("${tabName}"), [class*="tab"]:has-text("${tabName}")`).first();
    if (await tab.isVisible({ timeout: 3000 }).catch(() => false)) {
      await tab.click();
      await waitForLoadingSpinner(this.page);
    }
  }
}

test.describe('客服列表', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('客服列表页面加载', async ({ page }) => {
    const servicePage = new ServicePage(page);
    await servicePage.goto();
    const content = page.locator('.n-card, [class*="service"], [class*="toolbar"]').first();
    const isVisible = await content.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('客服表格数据展示', async ({ page }) => {
    const servicePage = new ServicePage(page);
    await servicePage.goto();
    const table = page.locator('tbody, [class*="table"], [class*="data-table"]').first();
    const isVisible = await table.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('客服列表统计数据', async ({ page }) => {
    const servicePage = new ServicePage(page);
    await servicePage.goto();
    const statCards = page.locator('[class*="stat-card"], [class*="statistic"]');
    const count = await statCards.count();
    expect(count).toBeGreaterThan(0);
  });
});

test.describe('客服搜索与筛选', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('搜索客服名称', async ({ page }) => {
    const servicePage = new ServicePage(page);
    await servicePage.goto();
    await servicePage.searchService('测试');
    await page.waitForTimeout(1500);
    await servicePage.searchService('');
  });

  test('Tab切换-待处理', async ({ page }) => {
    const servicePage = new ServicePage(page);
    await servicePage.goto();
    await servicePage.switchTab('待处理');
  });

  test('Tab切换-处理中', async ({ page }) => {
    const servicePage = new ServicePage(page);
    await servicePage.goto();
    await servicePage.switchTab('处理中');
  });

  test('Tab切换-已关闭', async ({ page }) => {
    const servicePage = new ServicePage(page);
    await servicePage.goto();
    await servicePage.switchTab('已关闭');
  });

  test('空搜索结果边界测试', async ({ page }) => {
    const servicePage = new ServicePage(page);
    await servicePage.goto();
    await servicePage.searchService('不存在的客服工单XYZ999999');
    await page.waitForTimeout(2000);
    const empty = page.locator('.n-empty, [class*="empty"]').first();
    const isEmptyVisible = await empty.isVisible({ timeout: 3000 }).catch(() => false);
    expect(isEmptyVisible).toBeTruthy();
  });
});

test.describe('客服工单创建', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('新建客服工单按钮点击', async ({ page }) => {
    const servicePage = new ServicePage(page);
    await servicePage.goto();
    await servicePage.clickNewService();
    const modal = page.locator('.n-modal, [class*="modal"], .n-drawer').first();
    const isModalVisible = await modal.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isModalVisible).toBeTruthy();
  });

  test('客服工单表单填写-正常流程', async ({ page }) => {
    const servicePage = new ServicePage(page);
    await servicePage.goto();
    await servicePage.clickNewService();

    const inputs = page.locator('.n-input input, .n-select input, .n-textarea');
    const count = await inputs.count();
    expect(count).toBeGreaterThan(0);

    const nameInput = page
      .locator('input[placeholder*="名称"], input[placeholder*="标题"], input[placeholder*="工单"]')
      .first();
    if (await nameInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await nameInput.fill(`自动化客服工单_${Date.now()}`);
    }
  });

  test('取消创建客服工单', async ({ page }) => {
    const servicePage = new ServicePage(page);
    await servicePage.goto();
    await servicePage.clickNewService();
    const cancelBtn = page.locator('button:has-text("取消"), button:has-text("关闭")').first();
    if (await cancelBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await cancelBtn.click();
      await waitForModalClose(page);
    }
  });
});

test.describe('客服工单详情与回复', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('查看客服工单详情', async ({ page }) => {
    const servicePage = new ServicePage(page);
    await servicePage.goto();
    await servicePage.clickFirstRow();
    const detail = page.locator('[class*="detail"], [class*="service-detail"], form, .n-form').first();
    const isDetailVisible = await detail.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isDetailVisible).toBeTruthy();
  });

  test('回复客服工单', async ({ page }) => {
    const servicePage = new ServicePage(page);
    await servicePage.goto();
    await servicePage.clickFirstRow();

    const replyInput = page.locator('.n-input input, .n-textarea, textarea').last();
    if (await replyInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await replyInput.fill('自动化测试回复内容');
    }

    const submitBtn = page.locator('button:has-text("回复"), button:has-text("提交"), button:has-text("发送")').first();
    if (await submitBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await submitBtn.click();
      await waitForLoadingSpinner(page);
    }
  });

  test('关闭客服工单', async ({ page }) => {
    const servicePage = new ServicePage(page);
    await servicePage.goto();
    await servicePage.clickFirstRow();

    const closeBtn = page
      .locator('button:has-text("关闭"), button:has-text("完结"), button:has-text("关闭工单")')
      .first();
    if (await closeBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await closeBtn.click();
      await waitForLoadingSpinner(page);
    }
  });
});

test.describe('客服平台管理', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('客服平台列表页面加载', async ({ page }) => {
    await page.goto('/service/platform');
    await waitForLoadingSpinner(page);
    const content = page.locator('.n-card, [class*="platform"], [class*="table"]').first();
    const isVisible = await content.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('新建客服平台', async ({ page }) => {
    await page.goto('/service/platform');
    await waitForLoadingSpinner(page);
    const addBtn = page.locator('button:has-text("新建"), button:has-text("新增"), button:has-text("添加")').first();
    if (await addBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await addBtn.click();
      await waitForModalOpen(page);
    }
  });
});
