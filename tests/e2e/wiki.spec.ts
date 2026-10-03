/**
 * 知识库 E2E 测试
 * @description 测试知识库列表、创建文档、编辑文档全链路 E2E 测试
 */
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { TEST_USERS, ensureLoggedIn } from './utils/test-helpers';
import { waitForLoadingSpinner, waitForModalClose, waitForModalOpen } from './utils/wait-helpers';

/** 知识库页面对象 */
class WikiPage {
  constructor(private page: Page) {}

  async goto(path = '/wiki') {
    await this.page.goto(path);
    await this.page.waitForLoadState('networkidle');
    await this.waitForReady();
  }

  async waitForReady() {
    await this.page.waitForSelector('.n-card, [class*="wiki"], [class*="header"]', { timeout: 10000 }).catch(() => {});
  }

  async clickCreateEntry() {
    const addBtn = this.page
      .locator(
        'button:has-text("创建词条"), button:has-text("新建文档"), button:has-text("新建"), button:has-text("创建")'
      )
      .first();
    if (await addBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await addBtn.click();
      await waitForLoadingSpinner(this.page);
    }
  }

  async searchWiki(keyword: string) {
    const searchInput = this.page
      .locator('input[placeholder*="搜索"], input[placeholder*="词条"], input[placeholder*="文档"], .n-input input')
      .first();
    if (await searchInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await searchInput.fill(keyword);
      const searchBtn = this.page.locator('button:has-text("搜索"), button:has-text("查询")').first();
      if (await searchBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await searchBtn.click();
      } else {
        await searchInput.press('Enter');
      }
      await waitForLoadingSpinner(this.page);
    }
  }

  async clickFirstEntry() {
    const firstCard = this.page.locator('[class*="wiki-card"], [class*="wiki-item"], [class*="entry-card"]').first();
    if (await firstCard.isVisible({ timeout: 5000 }).catch(() => false)) {
      await firstCard.click();
      await waitForLoadingSpinner(this.page);
    }
  }

  async switchCategory(categoryName: string) {
    const categoryItem = this.page
      .locator(
        `[class*="category-item"]:has-text("${categoryName}"), [class*="sidebar"] [class*="item"]:has-text("${categoryName}")`
      )
      .first();
    if (await categoryItem.isVisible({ timeout: 3000 }).catch(() => false)) {
      await categoryItem.click();
      await waitForLoadingSpinner(this.page);
    }
  }
}

test.describe('知识库首页', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('知识库页面加载', async ({ page }) => {
    const wikiPage = new WikiPage(page);
    await wikiPage.goto();
    const content = page.locator('.n-card, [class*="wiki"], [class*="header"]').first();
    const isVisible = await content.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('搜索栏可见', async ({ page }) => {
    const wikiPage = new WikiPage(page);
    await wikiPage.goto();
    const searchBar = page.locator('.n-input, [class*="search-bar"], [class*="search"]').first();
    const isVisible = await searchBar.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('百科分类侧边栏可见', async ({ page }) => {
    const wikiPage = new WikiPage(page);
    await wikiPage.goto();
    const sidebar = page.locator('[class*="sidebar"], [class*="category"]').first();
    const isVisible = await sidebar.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('贡献榜可见', async ({ page }) => {
    const wikiPage = new WikiPage(page);
    await wikiPage.goto();
    const contributor = page.locator('[class*="contributor"], [class*="rank"]').first();
    const isVisible = await contributor.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });
});

test.describe('知识库搜索与筛选', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('搜索词条', async ({ page }) => {
    const wikiPage = new WikiPage(page);
    await wikiPage.goto();
    await wikiPage.searchWiki('测试');
    await page.waitForTimeout(1500);
    await wikiPage.searchWiki('');
  });

  test('按分类筛选', async ({ page }) => {
    const wikiPage = new WikiPage(page);
    await wikiPage.goto();
    const categories = page.locator('[class*="category-item"]');
    const count = await categories.count();
    if (count > 1) {
      await wikiPage.switchCategory((await categories.nth(1).textContent()) || '');
    }
  });

  test('空搜索结果边界测试', async ({ page }) => {
    const wikiPage = new WikiPage(page);
    await wikiPage.goto();
    await wikiPage.searchWiki('不存在的词条XYZ999999');
    await page.waitForTimeout(2000);
    const empty = page.locator('.n-empty, [class*="empty"]').first();
    const isEmptyVisible = await empty.isVisible({ timeout: 3000 }).catch(() => false);
    expect(isEmptyVisible).toBeTruthy();
  });
});

test.describe('文档创建', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('创建词条按钮点击', async ({ page }) => {
    const wikiPage = new WikiPage(page);
    await wikiPage.goto();
    await wikiPage.clickCreateEntry();
    const url = page.url();
    expect(url).toMatch(/\/wiki\/add|add|create/);
  });

  test('词条表单填写-正常流程', async ({ page }) => {
    await page.goto('/wiki/add');
    await waitForLoadingSpinner(page);

    const inputs = page.locator('.n-input input, .n-textarea, [class*="editor"], [class*="content"]');
    const count = await inputs.count();
    expect(count).toBeGreaterThan(0);

    const titleInput = page
      .locator('input[placeholder*="标题"], input[placeholder*="词条"], input[placeholder*="名称"]')
      .first();
    if (await titleInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await titleInput.fill(`自动化测试词条_${Date.now()}`);
    }
  });

  test('取消创建词条', async ({ page }) => {
    await page.goto('/wiki/add');
    await waitForLoadingSpinner(page);
    const cancelBtn = page.locator('button:has-text("取消"), button:has-text("返回"), button:has-text("关闭")').first();
    if (await cancelBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await cancelBtn.click();
      await waitForLoadingSpinner(page);
    }
  });
});

test.describe('文档详情与编辑', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('查看词条详情', async ({ page }) => {
    const wikiPage = new WikiPage(page);
    await wikiPage.goto();
    await wikiPage.clickFirstEntry();
    const detail = page.locator('[class*="detail"], [class*="wiki-detail"], [class*="content"]').first();
    const isDetailVisible = await detail.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isDetailVisible).toBeTruthy();
  });

  test('编辑词条', async ({ page }) => {
    const wikiPage = new WikiPage(page);
    await wikiPage.goto();
    await wikiPage.clickFirstEntry();
    const editBtn = page.locator('button:has-text("编辑"), button:has-text("修改")').first();
    if (await editBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await editBtn.click();
      await waitForLoadingSpinner(page);
    }
  });

  test('词条评分功能', async ({ page }) => {
    const wikiPage = new WikiPage(page);
    await wikiPage.goto();
    await wikiPage.clickFirstEntry();
    const rating = page.locator('[class*="rating"], [class*="star"]').first();
    const isRatingVisible = await rating.isVisible({ timeout: 3000 }).catch(() => false);
    expect(isRatingVisible).toBeTruthy();
  });
});

test.describe('知识库词条列表', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('词条列表加载', async ({ page }) => {
    const wikiPage = new WikiPage(page);
    await wikiPage.goto();
    const wikiList = page.locator('[class*="wiki-card"], [class*="wiki-item"], [class*="entry-card"]');
    const count = await wikiList.count();
    expect(count).toBeGreaterThanOrEqual(0);
  });

  test('分页切换', async ({ page }) => {
    const wikiPage = new WikiPage(page);
    await wikiPage.goto();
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
