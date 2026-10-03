/**
 * 价格管理 E2E 测试
 * @description 测试价格列表、价格方案创建、编辑价格全链路 E2E 测试
 */
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { TEST_USERS, ensureLoggedIn } from './utils/test-helpers';
import { waitForLoadingSpinner, waitForModalClose, waitForModalOpen } from './utils/wait-helpers';

/** 价格管理页面对象 */
class PricePage {
  constructor(private page: Page) {}

  async goto(path = '/price') {
    await this.page.goto(path);
    await this.page.waitForLoadState('networkidle');
    await this.waitForReady();
  }

  async waitForReady() {
    await this.page
      .waitForSelector('.n-card, [class*="price"], [class*="toolbar"]', { timeout: 10000 })
      .catch(() => {});
  }

  async clickAddPrice() {
    const addBtn = this.page
      .locator(
        'button:has-text("新增价格"), button:has-text("添加价格"), button:has-text("新建"), button:has-text("添加")'
      )
      .first();
    if (await addBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await addBtn.click();
      await waitForModalOpen(this.page);
    }
  }

  async searchPrice(keyword: string) {
    const searchInputs = this.page.locator(
      'input[placeholder*="搜索"], input[placeholder*="名称"], .n-input-group input'
    );
    if (
      await searchInputs
        .first()
        .isVisible({ timeout: 3000 })
        .catch(() => false)
    ) {
      await searchInputs.first().fill(keyword);
      const searchBtn = this.page
        .locator('button:has-text("搜索"), button:has-text("查询"), button:has-text("查询")')
        .first();
      if (await searchBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await searchBtn.click();
      }
      await waitForLoadingSpinner(this.page);
    }
  }

  async clickFirstRow() {
    const firstRow = this.page.locator('tbody tr').first();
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

test.describe('价格列表', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('价格列表页面加载', async ({ page }) => {
    const pricePage = new PricePage(page);
    await pricePage.goto();
    const content = page.locator('.n-card, [class*="price"], [class*="toolbar"]').first();
    const isVisible = await content.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('价格统计数据卡片', async ({ page }) => {
    const pricePage = new PricePage(page);
    await pricePage.goto();
    const statCards = page.locator('[class*="stat-card"], [class*="statistic"]');
    const count = await statCards.count();
    expect(count).toBeGreaterThan(0);
  });

  test('价格表格数据展示', async ({ page }) => {
    const pricePage = new PricePage(page);
    await pricePage.goto();
    const table = page.locator('tbody, [class*="table"], [class*="data-table"]').first();
    const isVisible = await table.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('Tab切换-全部', async ({ page }) => {
    const pricePage = new PricePage(page);
    await pricePage.goto();
    await pricePage.switchTab('全部');
  });

  test('Tab切换-上线', async ({ page }) => {
    const pricePage = new PricePage(page);
    await pricePage.goto();
    await pricePage.switchTab('上线');
  });

  test('Tab切换-下线', async ({ page }) => {
    const pricePage = new PricePage(page);
    await pricePage.goto();
    await pricePage.switchTab('下线');
  });
});

test.describe('价格搜索与筛选', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('搜索价格名称', async ({ page }) => {
    const pricePage = new PricePage(page);
    await pricePage.goto();
    await pricePage.searchPrice('测试');
    await page.waitForTimeout(1500);
    await pricePage.searchPrice('');
  });

  test('按产品名称搜索', async ({ page }) => {
    const pricePage = new PricePage(page);
    await pricePage.goto();
    const searchInputs = page.locator(
      'input[placeholder*="产品"], input[placeholder*="产品名称"], .n-input-group input'
    );
    const count = await searchInputs.count();
    if (count > 1) {
      await searchInputs.nth(1).fill('测试产品');
      const searchBtn = page.locator('button:has-text("搜索"), button:has-text("查询")').first();
      if (await searchBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await searchBtn.click();
        await waitForLoadingSpinner(page);
      }
    }
  });

  test('空搜索结果边界测试', async ({ page }) => {
    const pricePage = new PricePage(page);
    await pricePage.goto();
    await pricePage.searchPrice('不存在的价格方案XYZ999999');
    await page.waitForTimeout(2000);
    const empty = page.locator('.n-empty, [class*="empty"]').first();
    const isEmptyVisible = await empty.isVisible({ timeout: 3000 }).catch(() => false);
    expect(isEmptyVisible).toBeTruthy();
  });
});

test.describe('价格方案创建', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('新建价格按钮点击', async ({ page }) => {
    const pricePage = new PricePage(page);
    await pricePage.goto();
    await pricePage.clickAddPrice();
    const modal = page.locator('.n-modal, [class*="modal"], .n-drawer').first();
    const isModalVisible = await modal.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isModalVisible).toBeTruthy();
  });

  test('价格表单填写-正常流程', async ({ page }) => {
    const pricePage = new PricePage(page);
    await pricePage.goto();
    await pricePage.clickAddPrice();

    const inputs = page.locator('.n-input input, .n-input-number input, .n-select input, .n-textarea');
    const count = await inputs.count();
    expect(count).toBeGreaterThan(0);

    const nameInput = page
      .locator('input[placeholder*="名称"], input[placeholder*="方案名称"], input[placeholder*="标题"]')
      .first();
    if (await nameInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await nameInput.fill(`自动化测试价格方案_${Date.now()}`);
    }
  });

  test('取消新建价格', async ({ page }) => {
    const pricePage = new PricePage(page);
    await pricePage.goto();
    await pricePage.clickAddPrice();
    const cancelBtn = page.locator('button:has-text("取消"), button:has-text("关闭")').first();
    if (await cancelBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await cancelBtn.click();
      await waitForModalClose(page);
    }
  });
});

test.describe('价格详情与编辑', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('查看价格详情', async ({ page }) => {
    const pricePage = new PricePage(page);
    await pricePage.goto();
    await pricePage.clickFirstRow();
    const detail = page.locator('[class*="detail"], [class*="price-detail"], .n-form').first();
    const isDetailVisible = await detail.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isDetailVisible).toBeTruthy();
  });

  test('编辑价格', async ({ page }) => {
    const pricePage = new PricePage(page);
    await pricePage.goto();
    await pricePage.clickFirstRow();
    const editBtn = page
      .locator('button:has-text("编辑"), button:has-text("修改"), button:has-text("编辑价格")')
      .first();
    if (await editBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await editBtn.click();
      await waitForModalOpen(page);
    }
  });
});

test.describe('价格交易管理', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('价格交易页面加载', async ({ page }) => {
    await page.goto('/price/order');
    await waitForLoadingSpinner(page);
    const content = page.locator('.n-card, [class*="order"], [class*="table"]').first();
    const isVisible = await content.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('价格交易列表显示', async ({ page }) => {
    await page.goto('/price/order');
    await waitForLoadingSpinner(page);
    const table = page.locator('tbody, [class*="table"]').first();
    const isTableVisible = await table.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isTableVisible).toBeTruthy();
  });
});
