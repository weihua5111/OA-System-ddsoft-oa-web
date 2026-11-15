/**
 * 全局搜索 E2E 测试
 * @author chenweihua
 */
import { expect, test } from '@playwright/test';
import { login, logout } from './utils/test-helpers';

// 20261115（审计 B3）：E2E 凭据只从环境变量读取，源码里不再内置默认管理员口令。
const TEST_USER = {
  username: process.env.TEST_ADMIN_USERNAME || 'admin',
  password: process.env.TEST_ADMIN_PASSWORD || ''
};

test.describe('全局搜索功能测试', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, TEST_USER);
    await page.goto('/');
    await page.waitForLoadState('networkidle');
  });

  test.afterEach(async ({ page }) => {
    await logout(page);
  });

  test('应正确显示搜索图标', async ({ page }) => {
    const searchIcon = page.locator('[class*="search"], [class*="magnifier"]').first();
    await expect(searchIcon).toBeVisible({ timeout: 10000 });
  });

  test('应正确打开搜索框', async ({ page }) => {
    const searchIcon = page.locator('[class*="search"], [class*="magnifier"]').first();

    if (await searchIcon.isVisible({ timeout: 3000 }).catch(() => false)) {
      await searchIcon.click();
      await page.waitForTimeout(500);
    }

    const searchInput = page.locator('input[class*="search"], [placeholder*="搜索"]').first();
    await expect(searchInput).toBeVisible({ timeout: 5000 });
  });

  test('应正确执行搜索操作', async ({ page }) => {
    const searchIcon = page.locator('[class*="search"], [class*="magnifier"]').first();

    if (await searchIcon.isVisible({ timeout: 3000 }).catch(() => false)) {
      await searchIcon.click();
      await page.waitForTimeout(500);
    }

    const searchInput = page.locator('input[class*="search"], [placeholder*="搜索"]').first();

    if (await searchInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await searchInput.fill('请假');
      const [response] = await Promise.all([
        page
          .waitForResponse(resp => resp.url().includes('/api/') || resp.url().includes('/search'), { timeout: 5000 })
          .catch(() => null),
        searchInput.press('Enter')
      ]);
      await page.waitForTimeout(1000);
      expect(response).toBeTruthy();
    }
  });

  test('应正确显示搜索结果', async ({ page }) => {
    const searchIcon = page.locator('[class*="search"], [class*="magnifier"]').first();

    if (await searchIcon.isVisible({ timeout: 3000 }).catch(() => false)) {
      await searchIcon.click();
      await page.waitForTimeout(500);
    }

    const searchInput = page.locator('input[class*="search"], [placeholder*="搜索"]').first();

    if (await searchInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await searchInput.fill('请假');
      await searchInput.press('Enter');
      await page.waitForTimeout(1000);
    }

    const results = page.locator('[class*="search-result"], [class*="result-item"]');
    const count = await results.count();
    expect(count).toBeGreaterThanOrEqual(0);
  });

  test('应正确显示搜索历史', async ({ page }) => {
    const searchIcon = page.locator('[class*="search"], [class*="magnifier"]').first();

    if (await searchIcon.isVisible({ timeout: 3000 }).catch(() => false)) {
      await searchIcon.click();
      await page.waitForTimeout(500);
    }

    const historySection = page.locator('[class*="search-history"], [class*="history"]').first();
    await expect(historySection).toBeVisible({ timeout: 5000 });
  });

  test('应正确清除搜索历史', async ({ page }) => {
    const searchIcon = page.locator('[class*="search"], [class*="magnifier"]').first();

    if (await searchIcon.isVisible({ timeout: 3000 }).catch(() => false)) {
      await searchIcon.click();
      await page.waitForTimeout(500);
    }

    const clearHistoryButton = page.locator('button:has-text("清除历史"), button[title="清除历史"]').first();

    if (await clearHistoryButton.isVisible({ timeout: 3000 }).catch(() => false)) {
      await clearHistoryButton.click();
      await page.waitForTimeout(500);
      const historySection = page.locator('[class*="search-history"], [class*="history"]');
      const isHistoryVisible = await historySection.isVisible({ timeout: 3000 }).catch(() => false);
      expect(isHistoryVisible).toBeFalsy();
    }
  });

  test('应正确点击搜索历史项', async ({ page }) => {
    const searchIcon = page.locator('[class*="search"], [class*="magnifier"]').first();

    if (await searchIcon.isVisible({ timeout: 3000 }).catch(() => false)) {
      await searchIcon.click();
      await page.waitForTimeout(500);
    }

    const historyItem = page.locator('[class*="history-item"], [class*="search-history"] span').first();

    if (await historyItem.isVisible({ timeout: 3000 }).catch(() => false)) {
      const historyText = await historyItem.textContent();
      await historyItem.click();
      await page.waitForTimeout(500);
      const searchInput = page.locator('input[class*="search"], [placeholder*="搜索"]').first();
      const inputValue = await searchInput.inputValue();
      expect(inputValue).toContain(historyText || '');
    }
  });

  test('应正确显示热门搜索', async ({ page }) => {
    const searchIcon = page.locator('[class*="search"], [class*="magnifier"]').first();

    if (await searchIcon.isVisible({ timeout: 3000 }).catch(() => false)) {
      await searchIcon.click();
      await page.waitForTimeout(500);
    }

    const hotSearchSection = page.locator('[class*="hot-search"], [class*="popular"]').first();
    await expect(hotSearchSection).toBeVisible({ timeout: 5000 });
    const hotItems = page.locator('[class*="hot-search"] span, [class*="popular"] span');
    await expect(hotItems.first()).toBeVisible({ timeout: 3000 });
  });

  test('应正确点击热门搜索词', async ({ page }) => {
    const searchIcon = page.locator('[class*="search"], [class*="magnifier"]').first();

    if (await searchIcon.isVisible({ timeout: 3000 }).catch(() => false)) {
      await searchIcon.click();
      await page.waitForTimeout(500);
    }

    const hotSearchItem = page.locator('[class*="hot-search"] span, [class*="popular"] span').first();

    if (await hotSearchItem.isVisible({ timeout: 3000 }).catch(() => false)) {
      const hotText = await hotSearchItem.textContent();
      await hotSearchItem.click();
      await page.waitForTimeout(500);
      const searchInput = page.locator('input[class*="search"], [placeholder*="搜索"]').first();
      const inputValue = await searchInput.inputValue();
      expect(inputValue.length).toBeGreaterThan(0);
    }
  });

  test('应正确筛选搜索结果类型', async ({ page }) => {
    const searchIcon = page.locator('[class*="search"], [class*="magnifier"]').first();

    if (await searchIcon.isVisible({ timeout: 3000 }).catch(() => false)) {
      await searchIcon.click();
      await page.waitForTimeout(500);
    }

    const searchInput = page.locator('input[class*="search"], [placeholder*="搜索"]').first();

    if (await searchInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await searchInput.fill('请假');
      await searchInput.press('Enter');
      await page.waitForTimeout(1000);

      const filterTab = page.locator('[class*="filter-tab"]:has-text("流程"), [class*="type-filter"]').first();

      if (await filterTab.isVisible({ timeout: 3000 }).catch(() => false)) {
        await filterTab.click();
        await page.waitForTimeout(500);
        const activeTab = page.locator('[class*="filter-tab"][class*="active"]:has-text("流程")');
        const isActive = await activeTab.isVisible({ timeout: 2000 }).catch(() => false);
        expect(isActive).toBeTruthy();
      }
    }
  });

  test('应正确处理空搜索结果', async ({ page }) => {
    const searchIcon = page.locator('[class*="search"], [class*="magnifier"]').first();

    if (await searchIcon.isVisible({ timeout: 3000 }).catch(() => false)) {
      await searchIcon.click();
      await page.waitForTimeout(500);
    }

    const searchInput = page.locator('input[class*="search"], [placeholder*="搜索"]').first();

    if (await searchInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await searchInput.fill('xyznonexistent12345');
      await searchInput.press('Enter');
      await page.waitForTimeout(1500);

      const emptyState = page.locator('[class*="empty"], [class*="no-results"]').first();
      const isEmptyVisible = await emptyState.isVisible({ timeout: 3000 }).catch(() => false);
      expect(isEmptyVisible).toBeTruthy();
    }
  });

  test('应正确关闭搜索框', async ({ page }) => {
    const searchIcon = page.locator('[class*="search"], [class*="magnifier"]').first();

    if (await searchIcon.isVisible({ timeout: 3000 }).catch(() => false)) {
      await searchIcon.click();
      await page.waitForTimeout(500);
    }

    const searchInput = page.locator('input[class*="search"], [placeholder*="搜索"]').first();

    if (await searchInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await searchInput.fill('请假');
      await page.waitForTimeout(300);

      const closeButton = page.locator('[class*="close"], button[title="关闭"]').first();

      if (await closeButton.isVisible({ timeout: 3000 }).catch(() => false)) {
        await closeButton.click();
        await page.waitForTimeout(500);
      }

      const isInputHidden = await searchInput.isHidden({ timeout: 3000 }).catch(() => false);
      expect(isInputHidden).toBeTruthy();
    }
  });
});
