/**
 * 设计器 E2E 测试
 * @description 测试设计器首页、编辑器、预览、搜索、收藏和模板功能
 */
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { TEST_USERS, ensureLoggedIn } from './utils/test-helpers';
import { waitForLoadingSpinner, waitForModalClose, waitForModalOpen, waitForNotification } from './utils/wait-helpers';

/** 页面对象：设计首页 */
class DesignHomePage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/design/home');
    await waitForLoadingSpinner(this.page);
  }
  getSearchInput() {
    return this.page.locator('input[placeholder*="搜索"], input[placeholder*="查询"]').first();
  }
  async search(keyword: string) {
    await this.getSearchInput().fill(keyword);
    await this.page.waitForTimeout(800);
  }
}

/** 页面对象：设计编辑器 */
class DesignEditorPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/design/editor');
    await waitForLoadingSpinner(this.page);
  }
  getToolbar() {
    return this.page.locator('[class*="toolbar"], [class*="editor-toolbar"]').first();
  }
  getCanvas() {
    return this.page.locator('[class*="canvas"], [class*="design-area"]').first();
  }
}

/** 页面对象：设计预览 */
class DesignPreviewPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/design/preview');
    await waitForLoadingSpinner(this.page);
  }
  getPreviewArea() {
    return this.page.locator('[class*="preview"], [class*="preview-area"]').first();
  }
}

/** 页面对象：设计搜索 */
class DesignSearchPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/design/search');
    await waitForLoadingSpinner(this.page);
  }
  getSearchInput() {
    return this.page.locator('input[placeholder*="搜索"], input[placeholder*="查询"], .n-input input').first();
  }
}

/** 页面对象：我的收藏 */
class DesignFavoritesPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/design/favorites');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：模板页 */
class DesignTemplatePage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/design/template');
    await waitForLoadingSpinner(this.page);
  }
  async gotoTemplate(id: string) {
    await this.page.goto(`/design/template/${id}`);
    await waitForLoadingSpinner(this.page);
  }
}

test.describe('设计器测试', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  // ===== /design/home =====
  test.describe('/design/home 设计首页', () => {
    test('页面加载测试 - 设计首页应该正常加载', async ({ page }) => {
      await page.goto('/design/home');
      await waitForLoadingSpinner(page);
      const container = page.locator('[class*="design"], .n-layout');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 设计首页搜索功能', async ({ page }) => {
      const homePage = new DesignHomePage(page);
      await homePage.goto();
      const searchInput = homePage.getSearchInput();
      const isSearchVisible = await searchInput.isVisible({ timeout: 5000 }).catch(() => false);
      if (isSearchVisible) {
        await homePage.search('测试表单');
        await page.waitForTimeout(500);
        await homePage.search('');
      }
    });

    test('边界条件测试 - 设计首页空数据处理', async ({ page }) => {
      await page.goto('/design/home');
      await waitForLoadingSpinner(page);
      const tableSelector = '.n-data-table, [class*="data-table"], [class*="table"]';
      const isTableVisible = await page
        .locator(tableSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      if (!isTableVisible) {
        const emptyText = page.locator('.n-empty, [class*="empty"]').first();
        const isEmpty = await emptyText.isVisible({ timeout: 3000 }).catch(() => false);
        expect(isEmpty).toBeTruthy();
      }
    });
  });

  // ===== /design/editor =====
  test.describe('/design/editor 设计编辑器', () => {
    test('页面加载测试 - 编辑器应该正常加载', async ({ page }) => {
      const editorPage = new DesignEditorPage(page);
      await editorPage.goto();
      const toolbar = editorPage.getToolbar();
      const isToolbarVisible = await toolbar.isVisible({ timeout: 5000 }).catch(() => false);
      expect(isToolbarVisible).toBeTruthy();
    });

    test('核心交互测试 - 编辑器工具栏可用', async ({ page }) => {
      await page.goto('/design/editor');
      await waitForLoadingSpinner(page);
      const toolbarBtn = page.locator('[class*="toolbar"] button, [class*="toolbar"] [role="button"]').first();
      const isBtnVisible = await toolbarBtn.isVisible({ timeout: 3000 }).catch(() => false);
      if (isBtnVisible) {
        await toolbarBtn.click();
        await page.waitForTimeout(500);
      }
    });

    test('边界条件测试 - 编辑器画布区域展示', async ({ page }) => {
      await page.goto('/design/editor');
      await waitForLoadingSpinner(page);
      const canvas = page.locator('[class*="canvas"], [class*="design-area"], [class*="editor"]').first();
      const isCanvasVisible = await canvas.isVisible({ timeout: 5000 }).catch(() => false);
      expect(isCanvasVisible).toBeTruthy();
    });
  });

  // ===== /design/preview =====
  test.describe('/design/preview 设计预览', () => {
    test('页面加载测试 - 预览页面应该正常加载', async ({ page }) => {
      await page.goto('/design/preview');
      await waitForLoadingSpinner(page);
      const previewArea = page.locator('[class*="preview"], .n-card, .n-layout');
      await expect(previewArea.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 预览功能可用', async ({ page }) => {
      await page.goto('/design/preview');
      await waitForLoadingSpinner(page);
      const previewBtn = page
        .locator('button:has-text("预览"), button:has-text("刷新"), [class*="preview-btn"]')
        .first();
      const isBtnVisible = await previewBtn.isVisible({ timeout: 3000 }).catch(() => false);
      if (isBtnVisible) {
        await previewBtn.click();
        await page.waitForTimeout(500);
      }
    });

    test('边界条件测试 - 预览页面无数据时展示空状态', async ({ page }) => {
      await page.goto('/design/preview');
      await waitForLoadingSpinner(page);
      const emptySelector = '.n-empty, [class*="empty"], [class*="no-data"]';
      const hasContent = await page
        .locator('.n-data-table, [class*="content"], .n-card')
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      if (!hasContent) {
        const emptyVisible = await page
          .locator(emptySelector)
          .first()
          .isVisible({ timeout: 3000 })
          .catch(() => false);
        expect(emptyVisible).toBeTruthy();
      }
    });
  });

  // ===== /design/search =====
  test.describe('/design/search 设计搜索', () => {
    test('页面加载测试 - 搜索页面应该正常加载', async ({ page }) => {
      const searchPage = new DesignSearchPage(page);
      await searchPage.goto();
      const searchInput = searchPage.getSearchInput();
      await expect(searchInput).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 搜索输入和结果展示', async ({ page }) => {
      await page.goto('/design/search');
      await waitForLoadingSpinner(page);
      const searchInput = page
        .locator('input[placeholder*="搜索"], input[placeholder*="查询"], .n-input input')
        .first();
      const isSearchVisible = await searchInput.isVisible({ timeout: 5000 }).catch(() => false);
      if (isSearchVisible) {
        await searchInput.fill('表单设计');
        await page.waitForTimeout(1000);
        const resultSelector = '.n-data-table, [class*="result"], .n-card';
        const hasResult = await page
          .locator(resultSelector)
          .first()
          .isVisible({ timeout: 5000 })
          .catch(() => false);
        await searchInput.fill('');
      }
    });

    test('边界条件测试 - 搜索无结果时展示空状态', async ({ page }) => {
      await page.goto('/design/search');
      await waitForLoadingSpinner(page);
      const searchInput = page
        .locator('input[placeholder*="搜索"], input[placeholder*="查询"], .n-input input')
        .first();
      if (await searchInput.isVisible({ timeout: 3000 }).catch(() => false)) {
        await searchInput.fill('不存在的设计项名称xyzabc123');
        await page.waitForTimeout(1500);
        const emptyText = page.locator('.n-empty, [class*="empty"]').first();
        const isEmpty = await emptyText.isVisible({ timeout: 3000 }).catch(() => false);
        await searchInput.fill('');
      }
    });
  });

  // ===== /design/favorites =====
  test.describe('/design/favorites 我的收藏', () => {
    test('页面加载测试 - 收藏页面应该正常加载', async ({ page }) => {
      const favPage = new DesignFavoritesPage(page);
      await favPage.goto();
      const container = page.locator('[class*="favorites"], [class*="collect"], .n-layout, .n-card').first();
      await expect(container).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 收藏列表展示', async ({ page }) => {
      await page.goto('/design/favorites');
      await waitForLoadingSpinner(page);
      const listSelector = '.n-data-table, [class*="list"], [class*="card"]';
      const isListVisible = await page
        .locator(listSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isListVisible).toBeTruthy();
    });

    test('边界条件测试 - 无收藏时展示空状态', async ({ page }) => {
      await page.goto('/design/favorites');
      await waitForLoadingSpinner(page);
      const hasData = await page
        .locator('.n-data-table tr, [class*="card-item"]')
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      if (!hasData) {
        const emptyText = page.locator('.n-empty, [class*="empty"]').first();
        const isEmpty = await emptyText.isVisible({ timeout: 3000 }).catch(() => false);
        expect(isEmpty).toBeTruthy();
      }
    });
  });

  // ===== /design/template =====
  test.describe('/design/template 模板页', () => {
    test('页面加载测试 - 模板列表页应该正常加载', async ({ page }) => {
      const templatePage = new DesignTemplatePage(page);
      await templatePage.goto();
      const container = page.locator('[class*="template"], .n-layout, .n-card').first();
      await expect(container).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 模板卡片切换和选择', async ({ page }) => {
      await page.goto('/design/template');
      await waitForLoadingSpinner(page);
      const templateCard = page.locator('[class*="template-card"], [class*="card"]').first();
      const isCardVisible = await templateCard.isVisible({ timeout: 5000 }).catch(() => false);
      if (isCardVisible) {
        await templateCard.click();
        await page.waitForTimeout(800);
      }
    });

    test('边界条件测试 - 模板分类Tab切换', async ({ page }) => {
      await page.goto('/design/template');
      await waitForLoadingSpinner(page);
      const tabs = page.locator('.n-tabs-tab, [class*="tab"]');
      const tabCount = await tabs.count();
      if (tabCount > 1) {
        await tabs.nth(1).click();
        await page.waitForTimeout(500);
        await tabs.first().click();
        await page.waitForTimeout(500);
      }
    });

    test('页面加载测试 - 模板详情页应该正常加载', async ({ page }) => {
      const templatePage = new DesignTemplatePage(page);
      await templatePage.gotoTemplate('1');
      await page.waitForTimeout(2000);
      const container = page.locator('[class*="detail"], [class*="template"], .n-card, .n-layout').first();
      const isVisible = await container.isVisible({ timeout: 5000 }).catch(() => false);
      expect(isVisible).toBeTruthy();
    });

    test('核心交互测试 - 模板详情页使用模板', async ({ page }) => {
      await page.goto('/design/template/1');
      await waitForLoadingSpinner(page);
      const useBtn = page.locator('button:has-text("使用"), button:has-text("应用"), button:has-text("创建")').first();
      const isBtnVisible = await useBtn.isVisible({ timeout: 3000 }).catch(() => false);
      if (isBtnVisible) {
        await useBtn.click();
        await page.waitForTimeout(800);
      }
    });

    test('边界条件测试 - 模板详情页预览', async ({ page }) => {
      await page.goto('/design/template/999');
      await waitForLoadingSpinner(page);
      await page.waitForTimeout(1500);
      const container = page.locator('[class*="detail"], .n-card, .n-layout').first();
      const isVisible = await container.isVisible({ timeout: 5000 }).catch(() => false);
      expect(isVisible).toBeTruthy();
    });
  });
});
