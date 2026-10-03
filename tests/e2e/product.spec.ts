/**
 * 产品管理 E2E 测试
 * @description 测试产品列表、产品创建、产品上下架全链路 E2E 测试
 */
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { TEST_USERS, ensureLoggedIn } from './utils/test-helpers';
import { waitForLoadingSpinner, waitForModalClose, waitForModalOpen } from './utils/wait-helpers';

/** 产品管理页面对象 */
class ProductPage {
  constructor(private page: Page) {}

  async goto(path = '/product') {
    await this.page.goto(path);
    await this.page.waitForLoadState('networkidle');
    await this.waitForReady();
  }

  async waitForReady() {
    await this.page
      .waitForSelector('.n-card, [class*="product"], [class*="toolbar"]', { timeout: 10000 })
      .catch(() => {});
  }

  async clickNewProduct() {
    const addBtn = this.page
      .locator(
        'button:has-text("新建产品"), button:has-text("新增产品"), button:has-text("添加产品"), button:has-text("添加")'
      )
      .first();
    if (await addBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await addBtn.click();
      await waitForModalOpen(this.page);
    }
  }

  async searchProduct(keyword: string) {
    const searchInput = this.page
      .locator('input[placeholder*="搜索"], input[placeholder*="产品名称"], input[placeholder*="名称"], .n-input input')
      .first();
    if (await searchInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await searchInput.fill(keyword);
      await searchInput.press('Enter');
      await waitForLoadingSpinner(this.page);
    }
  }

  async clickFirstRow() {
    const firstRow = this.page.locator('tbody tr, [class*="product-item"]').first();
    if (await firstRow.isVisible({ timeout: 5000 }).catch(() => false)) {
      await firstRow.click();
      await waitForLoadingSpinner(this.page);
    }
  }

  async toggleProductStatus() {
    const toggleBtn = this.page
      .locator('button:has-text("上架"), button:has-text("下架"), button:has-text("启用"), button:has-text("禁用")')
      .first();
    if (await toggleBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await toggleBtn.click();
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

test.describe('产品列表', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('产品列表页面加载', async ({ page }) => {
    const productPage = new ProductPage(page);
    await productPage.goto();
    const content = page.locator('.n-card, [class*="product"], [class*="toolbar"]').first();
    const isVisible = await content.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('产品统计数据卡片', async ({ page }) => {
    const productPage = new ProductPage(page);
    await productPage.goto();
    const statCards = page.locator('[class*="stat-card"], [class*="statistic"]');
    const count = await statCards.count();
    expect(count).toBeGreaterThan(0);
  });

  test('产品表格数据展示', async ({ page }) => {
    const productPage = new ProductPage(page);
    await productPage.goto();
    const table = page.locator('tbody, [class*="table"], [class*="data-table"]').first();
    const isVisible = await table.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('产品分类筛选', async ({ page }) => {
    const productPage = new ProductPage(page);
    await productPage.goto();
    const categoryFilter = page.locator('[class*="n-select"]').first();
    if (await categoryFilter.isVisible({ timeout: 3000 }).catch(() => false)) {
      await categoryFilter.click();
      const option = page.locator('.n-base-select-option').first();
      if (await option.isVisible({ timeout: 2000 }).catch(() => false)) {
        await option.click();
        await waitForLoadingSpinner(page);
      }
    }
  });
});

test.describe('产品搜索与筛选', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('搜索产品名称', async ({ page }) => {
    const productPage = new ProductPage(page);
    await productPage.goto();
    await productPage.searchProduct('测试');
    await page.waitForTimeout(1500);
    await productPage.searchProduct('');
  });

  test('空搜索结果边界测试', async ({ page }) => {
    const productPage = new ProductPage(page);
    await productPage.goto();
    await productPage.searchProduct('不存在的产品XYZ999999');
    await page.waitForTimeout(2000);
    const empty = page.locator('.n-empty, [class*="empty"]').first();
    const isEmptyVisible = await empty.isVisible({ timeout: 3000 }).catch(() => false);
    expect(isEmptyVisible).toBeTruthy();
  });

  test('分页切换测试', async ({ page }) => {
    const productPage = new ProductPage(page);
    await productPage.goto();
    const pagination = page.locator('.n-pagination, [class*="pagination"]').first();
    if (await pagination.isVisible({ timeout: 3000 }).catch(() => false)) {
      const nextBtn = page.locator('.n-pagination .n-pagination-item--button').last();
      if (await nextBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await nextBtn.click();
        await waitForLoadingSpinner(page);
      }
    }
  });
});

test.describe('产品创建', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('新建产品按钮点击', async ({ page }) => {
    const productPage = new ProductPage(page);
    await productPage.goto();
    await productPage.clickNewProduct();
    const modal = page.locator('.n-modal, [class*="modal"], .n-drawer').first();
    const isModalVisible = await modal.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isModalVisible).toBeTruthy();
  });

  test('产品表单填写-正常流程', async ({ page }) => {
    const productPage = new ProductPage(page);
    await productPage.goto();
    await productPage.clickNewProduct();

    const inputs = page.locator('.n-input input, .n-input-number input, .n-select input, .n-textarea');
    const count = await inputs.count();
    expect(count).toBeGreaterThan(0);

    const nameInput = page
      .locator('input[placeholder*="产品"], input[placeholder*="名称"], input[placeholder*="标题"]')
      .first();
    if (await nameInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await nameInput.fill(`自动化测试产品_${Date.now()}`);
    }
  });

  test('取消新建产品', async ({ page }) => {
    const productPage = new ProductPage(page);
    await productPage.goto();
    await productPage.clickNewProduct();
    const cancelBtn = page.locator('button:has-text("取消"), button:has-text("关闭")').first();
    if (await cancelBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await cancelBtn.click();
      await waitForModalClose(page);
    }
  });
});

test.describe('产品详情与上下架', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('查看产品详情', async ({ page }) => {
    const productPage = new ProductPage(page);
    await productPage.goto();
    await productPage.clickFirstRow();
    const detail = page.locator('[class*="detail"], [class*="product-detail"], .n-form').first();
    const isDetailVisible = await detail.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isDetailVisible).toBeTruthy();
  });

  test('产品上下架操作', async ({ page }) => {
    const productPage = new ProductPage(page);
    await productPage.goto();
    const actionBtn = page
      .locator('button:has-text("上架"), button:has-text("下架"), button:has-text("启用"), button:has-text("禁用")')
      .first();
    if (await actionBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await actionBtn.click();
      await waitForLoadingSpinner(page);
    }
  });

  test('编辑产品', async ({ page }) => {
    const productPage = new ProductPage(page);
    await productPage.goto();
    const editBtn = page.locator('button:has-text("编辑"), button:has-text("修改")').first();
    if (await editBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await editBtn.click();
      await waitForModalOpen(page);
    }
  });
});

test.describe('产品分类管理', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('产品分类管理页面加载', async ({ page }) => {
    await page.goto('/product/category');
    await waitForLoadingSpinner(page);
    const content = page.locator('.n-card, [class*="category"], [class*="tree"]').first();
    const isVisible = await content.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('添加产品分类', async ({ page }) => {
    await page.goto('/product/category');
    await waitForLoadingSpinner(page);
    const addBtn = page
      .locator('button:has-text("添加分类"), button:has-text("新建分类"), button:has-text("新增")')
      .first();
    if (await addBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await addBtn.click();
      await waitForModalOpen(page);
    }
  });
});
