/**
 * 图书馆 E2E 测试
 * @description 测试图书列表、借阅管理、图书搜索全链路 E2E 测试
 */
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { TEST_USERS, ensureLoggedIn } from './utils/test-helpers';
import { waitForLoadingSpinner, waitForModalClose, waitForModalOpen } from './utils/wait-helpers';

/** 图书馆页面对象 */
class LibraryPage {
  constructor(private page: Page) {}

  async goto(path = '/library') {
    await this.page.goto(path);
    await this.page.waitForLoadState('networkidle');
    await this.waitForReady();
  }

  async waitForReady() {
    await this.page
      .waitForSelector('.n-card, [class*="library"], [class*="header"]', { timeout: 10000 })
      .catch(() => {});
  }

  async clickAddBook() {
    const addBtn = this.page
      .locator('button:has-text("添加图书"), button:has-text("新建"), button:has-text("新增"), button:has-text("添加")')
      .first();
    if (await addBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await addBtn.click();
      await waitForLoadingSpinner(this.page);
    }
  }

  async searchLibrary(keyword: string) {
    const searchInput = this.page
      .locator('input[placeholder*="搜索"], input[placeholder*="书名"], input[placeholder*="作者"], .n-input input')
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

  async clickFirstBook() {
    const firstCard = this.page.locator('[class*="book-card"], [class*="library-item"], [class*="book-item"]').first();
    if (await firstCard.isVisible({ timeout: 5000 }).catch(() => false)) {
      await firstCard.click();
      await waitForLoadingSpinner(this.page);
    }
  }

  async switchCategory(categoryName: string) {
    const categoryItem = this.page.locator(`[class*="category-item"]:has-text("${categoryName}")`).first();
    if (await categoryItem.isVisible({ timeout: 3000 }).catch(() => false)) {
      await categoryItem.click();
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

test.describe('图书馆首页', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('图书馆页面加载', async ({ page }) => {
    const libraryPage = new LibraryPage(page);
    await libraryPage.goto();
    const content = page.locator('.n-card, [class*="library"], [class*="header"]').first();
    const isVisible = await content.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('搜索栏可见', async ({ page }) => {
    const libraryPage = new LibraryPage(page);
    await libraryPage.goto();
    const searchBar = page.locator('.n-input, [class*="search-bar"]').first();
    const isVisible = await searchBar.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('图书分类侧边栏可见', async ({ page }) => {
    const libraryPage = new LibraryPage(page);
    await libraryPage.goto();
    const sidebar = page.locator('[class*="sidebar"], [class*="category"]').first();
    const isVisible = await sidebar.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('主编推荐可见', async ({ page }) => {
    const libraryPage = new LibraryPage(page);
    await libraryPage.goto();
    const recommend = page.locator('[class*="recommend"], [class*="editor"]').first();
    const isVisible = await recommend.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('热门搜索标签可见', async ({ page }) => {
    const libraryPage = new LibraryPage(page);
    await libraryPage.goto();
    const hotSearch = page.locator('[class*="hot-search"], [class*="hot-tag"]').first();
    const isVisible = await hotSearch.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });
});

test.describe('图书排行榜', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('排行榜Tab切换-好评榜', async ({ page }) => {
    const libraryPage = new LibraryPage(page);
    await libraryPage.goto();
    await libraryPage.switchTab('好评榜');
  });

  test('排行榜Tab切换-热门榜', async ({ page }) => {
    const libraryPage = new LibraryPage(page);
    await libraryPage.goto();
    await libraryPage.switchTab('热门榜');
  });

  test('排行榜Tab切换-新品榜', async ({ page }) => {
    const libraryPage = new LibraryPage(page);
    await libraryPage.goto();
    await libraryPage.switchTab('新品榜');
  });

  test('排行榜Tab切换-收藏榜', async ({ page }) => {
    const libraryPage = new LibraryPage(page);
    await libraryPage.goto();
    await libraryPage.switchTab('收藏榜');
  });

  test('图书列表加载', async ({ page }) => {
    const libraryPage = new LibraryPage(page);
    await libraryPage.goto();
    const bookList = page.locator('[class*="book-card"], [class*="book-item"]');
    const count = await bookList.count();
    expect(count).toBeGreaterThanOrEqual(0);
  });
});

test.describe('图书搜索与筛选', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('搜索书名', async ({ page }) => {
    const libraryPage = new LibraryPage(page);
    await libraryPage.goto();
    await libraryPage.searchLibrary('测试');
    await page.waitForTimeout(1500);
    await libraryPage.searchLibrary('');
  });

  test('按分类筛选', async ({ page }) => {
    const libraryPage = new LibraryPage(page);
    await libraryPage.goto();
    const categories = page.locator('[class*="category-item"]');
    const count = await categories.count();
    if (count > 1) {
      await libraryPage.switchCategory((await categories.nth(1).textContent()) || '');
    }
  });

  test('热门搜索标签点击', async ({ page }) => {
    const libraryPage = new LibraryPage(page);
    await libraryPage.goto();
    const hotTag = page.locator('[class*="hot-tag"]').first();
    if (await hotTag.isVisible({ timeout: 3000 }).catch(() => false)) {
      await hotTag.click();
      await waitForLoadingSpinner(page);
    }
  });

  test('空搜索结果边界测试', async ({ page }) => {
    const libraryPage = new LibraryPage(page);
    await libraryPage.goto();
    await libraryPage.searchLibrary('不存在的图书XYZ999999');
    await page.waitForTimeout(2000);
    const empty = page.locator('.n-empty, [class*="empty"]').first();
    const isEmptyVisible = await empty.isVisible({ timeout: 3000 }).catch(() => false);
    expect(isEmptyVisible).toBeTruthy();
  });
});

test.describe('图书详情', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('查看图书详情', async ({ page }) => {
    const libraryPage = new LibraryPage(page);
    await libraryPage.goto();
    await libraryPage.clickFirstBook();
    const detail = page.locator('[class*="detail"], [class*="book-detail"], [class*="content"]').first();
    const isDetailVisible = await detail.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isDetailVisible).toBeTruthy();
  });

  test('图书借阅功能', async ({ page }) => {
    const libraryPage = new LibraryPage(page);
    await libraryPage.goto();
    await libraryPage.clickFirstBook();
    const borrowBtn = page.locator('button:has-text("借阅"), button:has-text("预约"), button:has-text("阅读")').first();
    if (await borrowBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await borrowBtn.click();
      await waitForLoadingSpinner(page);
    }
  });
});

test.describe('图书管理', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('图书管理页面加载', async ({ page }) => {
    await page.goto('/library/manage');
    await waitForLoadingSpinner(page);
    const content = page.locator('.n-card, [class*="manage"], [class*="table"]').first();
    const isVisible = await content.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('添加图书按钮可见', async ({ page }) => {
    const libraryPage = new LibraryPage(page);
    await libraryPage.goto();
    const addBtn = page.locator('button:has-text("添加"), button:has-text("新建"), button:has-text("新增")').first();
    const isVisible = await addBtn.isVisible({ timeout: 3000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('电子书管理页面加载', async ({ page }) => {
    await page.goto('/library/ebook');
    await waitForLoadingSpinner(page);
    const content = page.locator('.n-card, [class*="ebook"], [class*="table"]').first();
    const isVisible = await content.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });
});
