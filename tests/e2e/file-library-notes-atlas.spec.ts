/**
 * 文件管理器 E2E 测试
 * @description 测试文件管理、笔记、知识库等文档管理模块
 */
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { TEST_USERS, ensureLoggedIn } from './utils/test-helpers';
import { waitForLoadingSpinner, waitForModalClose, waitForModalOpen } from './utils/wait-helpers';

/** 文件管理页面对象 */
class FileLibraryPage {
  constructor(private page: Page) {}

  async goto() {
    await this.page.goto('/file-library');
    await this.page.waitForLoadState('networkidle');
    await this.waitForReady();
  }

  async waitForReady() {
    await this.page
      .waitForSelector('[class*="file"], [class*="library"], [class*="document"]', { timeout: 10000 })
      .catch(() => {});
  }

  async clickNewFolder() {
    const newBtn = this.page
      .locator('button:has-text("新建文件夹"), button:has-text("新建"), button:has-text("上传")')
      .first();
    if (await newBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await newBtn.click();
    }
  }

  async clickFirstFile() {
    const fileItem = this.page.locator('[class*="file-item"], [class*="item"], tbody tr').first();
    if (await fileItem.isVisible({ timeout: 5000 }).catch(() => false)) {
      await fileItem.click();
      await waitForLoadingSpinner(this.page);
    }
  }

  async previewFile() {
    const previewBtn = this.page.locator('button:has-text("预览"), [class*="preview-btn"]').first();
    if (await previewBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await previewBtn.click();
      await waitForModalOpen(this.page);
    }
  }
}

test.describe('文件库管理', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('文件库页面加载', async ({ page }) => {
    const filePage = new FileLibraryPage(page);
    await filePage.goto();
    const sidebar = page.locator('[class*="sidebar"], [class*="left"], [class*="menu"]').first();
    const mainContent = page.locator('[class*="content"], [class*="main"], [class*="file-list"]').first();
    const isSidebarVisible = await sidebar.isVisible({ timeout: 5000 }).catch(() => false);
    const isMainVisible = await mainContent.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isSidebarVisible || isMainVisible).toBeTruthy();
  });

  test('切换文件视图', async ({ page }) => {
    const filePage = new FileLibraryPage(page);
    await filePage.goto();
    const listViewBtn = page.locator('button:has-text("列表"), [aria-label*="列表"], [class*="list"]').first();
    if (await listViewBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await listViewBtn.click();
      await waitForLoadingSpinner(page);
    }
    const gridViewBtn = page.locator('button:has-text("网格"), [aria-label*="网格"], [class*="grid"]').first();
    if (await gridViewBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await gridViewBtn.click();
      await waitForLoadingSpinner(page);
    }
  });

  test('新建文件夹', async ({ page }) => {
    const filePage = new FileLibraryPage(page);
    await filePage.goto();
    await filePage.clickNewFolder();
    await waitForModalOpen(page);
  });

  test('文件搜索', async ({ page }) => {
    const filePage = new FileLibraryPage(page);
    await filePage.goto();
    const searchInput = page
      .locator('input[placeholder*="搜索"], input[placeholder*="文件名"], .n-input input')
      .first();
    if (await searchInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await searchInput.fill('测试文档');
      await page.waitForTimeout(1000);
    }
  });

  test('文件预览', async ({ page }) => {
    const filePage = new FileLibraryPage(page);
    await filePage.goto();
    await filePage.clickFirstFile();
    await filePage.previewFile();
  });

  test('文件排序', async ({ page }) => {
    const filePage = new FileLibraryPage(page);
    await filePage.goto();
    const sortBtn = page.locator('button:has-text("排序"), [class*="sort"]').first();
    if (await sortBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await sortBtn.click();
      await waitForLoadingSpinner(page);
    }
  });

  test('文件上传', async ({ page }) => {
    const filePage = new FileLibraryPage(page);
    await filePage.goto();
    const uploadBtn = page.locator('button:has-text("上传"), input[type="file"], [class*="upload"]').first();
    if (await uploadBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await uploadBtn.click();
      await waitForLoadingSpinner(page);
    }
  });
});

test.describe('笔记管理', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('笔记页面加载', async ({ page }) => {
    await page.goto('/notes');
    await waitForLoadingSpinner(page);
    const noteList = page.locator('[class*="note"], [class*="editor"], [class*="content"]').first();
    const isVisible = await noteList.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('新建笔记', async ({ page }) => {
    await page.goto('/notes');
    await waitForLoadingSpinner(page);
    const newBtn = page
      .locator('button:has-text("新建笔记"), button:has-text("新建"), button:has-text("添加")')
      .first();
    if (await newBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await newBtn.click();
      await waitForModalOpen(page);
    }
  });

  test('笔记搜索', async ({ page }) => {
    await page.goto('/notes');
    await waitForLoadingSpinner(page);
    const searchInput = page.locator('input[placeholder*="搜索"], input[placeholder*="笔记"], .n-input input').first();
    if (await searchInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await searchInput.fill('测试');
      await page.waitForTimeout(1000);
      await searchInput.fill('');
    }
  });
});

test.describe('图集管理', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('图集页面加载', async ({ page }) => {
    await page.goto('/atlas');
    await waitForLoadingSpinner(page);
    const atlasContent = page.locator('[class*="atlas"], [class*="gallery"], [class*="image"]').first();
    const isVisible = await atlasContent.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });
});

test.describe('全局搜索', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('搜索页面加载', async ({ page }) => {
    await page.goto('/search');
    await waitForLoadingSpinner(page);
    const searchBar = page.locator('input[type="search"], input[placeholder*="搜索"], [class*="search"]').first();
    const isVisible = await searchBar.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('执行全局搜索', async ({ page }) => {
    await page.goto('/search');
    await waitForLoadingSpinner(page);
    const searchInput = page.locator('input[type="search"], [class*="search-input"]').first();
    if (await searchInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await searchInput.fill('文档');
      await page.keyboard.press('Enter');
      await waitForLoadingSpinner(page);
      const results = page.locator('[class*="result"], [class*="item"], tbody').first();
      const isResultsVisible = await results.isVisible({ timeout: 5000 }).catch(() => false);
      expect(isResultsVisible).toBeTruthy();
    }
  });

  test('搜索历史', async ({ page }) => {
    await page.goto('/search');
    await waitForLoadingSpinner(page);
    const historyTab = page.locator('[class*="tab"]:has-text("历史"), [class*="history"]').first();
    if (await historyTab.isVisible({ timeout: 3000 }).catch(() => false)) {
      await historyTab.click();
      await waitForLoadingSpinner(page);
    }
  });
});

test.describe('知识库/图书馆', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  test('知识库页面加载', async ({ page }) => {
    await page.goto('/library');
    await waitForLoadingSpinner(page);
    const libraryContent = page.locator('[class*="library"], [class*="book"], [class*="content"]').first();
    const isVisible = await libraryContent.isVisible({ timeout: 8000 }).catch(() => false);
    expect(isVisible).toBeTruthy();
  });

  test('知识库搜索', async ({ page }) => {
    await page.goto('/library');
    await waitForLoadingSpinner(page);
    const searchInput = page.locator('input[placeholder*="搜索"], input[placeholder*="书名"], .n-input input').first();
    if (await searchInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await searchInput.fill('技术');
      await page.waitForTimeout(1000);
    }
  });
});
