/**
 * 社区论坛 E2E 测试
 * @description 测试社区文章功能（作品、微博、问答、投票页面已下线）
 */
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { TEST_USERS, ensureLoggedIn } from './utils/test-helpers';
import { waitForLoadingSpinner } from './utils/wait-helpers';

/** 页面对象：社区文章 */
class CommunityArticlePage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/community/article');
    await waitForLoadingSpinner(this.page);
  }
}

test.describe('社区论坛测试', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  // ===== /community/article =====
  test.describe('/community/article 社区文章', () => {
    test('页面加载测试 - 社区文章页面应该正常加载', async ({ page }) => {
      const pg = new CommunityArticlePage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="article"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 文章列表展示', async ({ page }) => {
      await page.goto('/community/article');
      await waitForLoadingSpinner(page);
      const listSelector = '.n-data-table, [class*="data-table"], [class*="article-list"]';
      const isListVisible = await page
        .locator(listSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isListVisible).toBeTruthy();
    });

    test('边界条件测试 - 文章搜索功能', async ({ page }) => {
      await page.goto('/community/article');
      await waitForLoadingSpinner(page);
      const searchInput = page
        .locator('input[placeholder*="搜索"], input[placeholder*="标题"], .n-input input')
        .first();
      const isSearchVisible = await searchInput.isVisible({ timeout: 3000 }).catch(() => false);
      if (isSearchVisible) {
        await searchInput.fill('测试');
        await page.waitForTimeout(800);
        await searchInput.fill('');
      }
    });
  });
});
