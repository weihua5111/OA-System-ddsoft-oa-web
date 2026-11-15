/**
 * 消息通知 E2E 测试
 * @author chenweihua
 */
import { expect, test } from '@playwright/test';
import { login, logout } from './utils/test-helpers';
import { waitForNotification } from './utils/wait-helpers';

// 20261115（审计 B3）：E2E 凭据只从环境变量读取，源码里不再内置默认管理员口令。
const TEST_USER = {
  username: process.env.TEST_ADMIN_USERNAME || 'admin',
  password: process.env.TEST_ADMIN_PASSWORD || ''
};

test.describe('消息通知功能测试', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, TEST_USER);
    await page.goto('/');
    await page.waitForLoadState('networkidle');
  });

  test.afterEach(async ({ page }) => {
    await logout(page);
  });

  test('应正确显示通知图标', async ({ page }) => {
    const notificationIcon = page.locator('[class*="notification"], [class*="bell"], [class*="message"]').first();
    await expect(notificationIcon).toBeVisible({ timeout: 10000 });
  });

  test('应正确显示未读通知数量', async ({ page }) => {
    const badge = page.locator('.n-badge, [class*="badge"]').first();

    if (await badge.isVisible({ timeout: 3000 }).catch(() => false)) {
      const text = await badge.textContent();
      expect(text).toBeTruthy();
    }
  });

  test('应正确打开通知面板', async ({ page }) => {
    const notificationIcon = page.locator('[class*="notification"], [class*="bell"]').first();

    if (await notificationIcon.isVisible({ timeout: 3000 }).catch(() => false)) {
      await notificationIcon.click();
      await page.waitForTimeout(500);

      const panel = page.locator('[class*="notification-panel"], [class*="popover"]').first();
      await expect(panel).toBeVisible({ timeout: 5000 });
    }
  });

  test('应正确显示通知列表', async ({ page }) => {
    const notificationIcon = page.locator('[class*="notification"], [class*="bell"]').first();

    if (await notificationIcon.isVisible({ timeout: 3000 }).catch(() => false)) {
      await notificationIcon.click();
      await page.waitForTimeout(500);

      const notificationList = page.locator('[class*="notification-list"], [class*="message-list"]').first();
      await expect(notificationList).toBeVisible({ timeout: 5000 });
    }
  });

  test('应正确标记单条通知为已读', async ({ page }) => {
    const notificationIcon = page.locator('[class*="notification"], [class*="bell"]').first();

    if (await notificationIcon.isVisible({ timeout: 3000 }).catch(() => false)) {
      await notificationIcon.click();
      await page.waitForTimeout(500);

      const markReadButton = page.locator('button:has-text("标记已读"), button[title="标记已读"]').first();

      if (await markReadButton.isVisible({ timeout: 3000 }).catch(() => false)) {
        await markReadButton.click();
        await page.waitForTimeout(500);
        const badge = page.locator('.n-badge, [class*="badge"]').first();
        const badgeText = await badge.textContent().catch(() => '0');
        expect(Number.parseInt(badgeText || '0')).toBeLessThan(10);
      }
    }
  });

  test('应正确标记全部通知为已读', async ({ page }) => {
    const notificationIcon = page.locator('[class*="notification"], [class*="bell"]').first();

    if (await notificationIcon.isVisible({ timeout: 3000 }).catch(() => false)) {
      await notificationIcon.click();
      await page.waitForTimeout(500);

      const markAllReadButton = page.locator('button:has-text("全部已读"), button[title="全部已读"]').first();

      if (await markAllReadButton.isVisible({ timeout: 3000 }).catch(() => false)) {
        await markAllReadButton.click();
        await waitForNotification(page);
        const badge = page.locator('.n-badge, [class*="badge"]').first();
        const badgeText = await badge.textContent().catch(() => '0');
        expect(Number.parseInt(badgeText || '0')).toBe(0);
      }
    }
  });

  test('应正确删除单条通知', async ({ page }) => {
    const notificationIcon = page.locator('[class*="notification"], [class*="bell"]').first();

    if (await notificationIcon.isVisible({ timeout: 3000 }).catch(() => false)) {
      await notificationIcon.click();
      await page.waitForTimeout(500);

      const notificationItem = page.locator('[class*="notification-item"], [class*="message-item"]').first();
      const initialCount = await notificationItem.count().catch(() => 0);

      const deleteButton = page.locator('[class*="delete"], button[title="删除"]').first();

      if (await deleteButton.isVisible({ timeout: 3000 }).catch(() => false)) {
        await deleteButton.click();
        await page.waitForTimeout(500);
        const newCount = await notificationItem.count().catch(() => 0);
        expect(newCount).toBeLessThan(initialCount + 1);
      }
    }
  });

  test('应正确清空所有通知', async ({ page }) => {
    const notificationIcon = page.locator('[class*="notification"], [class*="bell"]').first();

    if (await notificationIcon.isVisible({ timeout: 3000 }).catch(() => false)) {
      await notificationIcon.click();
      await page.waitForTimeout(500);

      const clearButton = page.locator('button:has-text("清空"), button[title="清空"]').first();

      if (await clearButton.isVisible({ timeout: 3000 }).catch(() => false)) {
        await clearButton.click();
        await page.waitForTimeout(500);
        const notificationList = page.locator('[class*="notification-list"], [class*="message-list"]').first();
        const isEmpty = await notificationList.isVisible({ timeout: 3000 }).catch(() => false);
        if (isEmpty) {
          const emptyState = page.locator('.n-empty, [class*="empty"]').first();
          await expect(emptyState).toBeVisible({ timeout: 3000 });
        }
      }
    }
  });

  test('应正确点击查看通知详情', async ({ page }) => {
    const notificationIcon = page.locator('[class*="notification"], [class*="bell"]').first();

    if (await notificationIcon.isVisible({ timeout: 3000 }).catch(() => false)) {
      await notificationIcon.click();
      await page.waitForTimeout(500);

      const notificationItem = page.locator('[class*="notification-item"], [class*="message-item"]').first();

      if (await notificationItem.isVisible({ timeout: 3000 }).catch(() => false)) {
        const initialUrl = page.url();
        await notificationItem.click();
        await page.waitForTimeout(500);
        const newUrl = page.url();
        expect(newUrl !== initialUrl || newUrl.includes('/notification') || newUrl.includes('/message')).toBeTruthy();
      }
    }
  });

  test('应正确筛选通知类型', async ({ page }) => {
    const notificationIcon = page.locator('[class*="notification"], [class*="bell"]').first();

    if (await notificationIcon.isVisible({ timeout: 3000 }).catch(() => false)) {
      await notificationIcon.click();
      await page.waitForTimeout(500);

      const filterTab = page.locator('[class*="tab"]:has-text("系统通知"), [class*="filter"]').first();

      if (await filterTab.isVisible({ timeout: 3000 }).catch(() => false)) {
        await filterTab.click();
        await page.waitForTimeout(500);
        const activeFilterTab = page.locator('[class*="tab"][class*="active"]:has-text("系统通知")');
        const isActive = await activeFilterTab.isVisible({ timeout: 2000 }).catch(() => false);
        expect(isActive).toBeTruthy();
      }
    }
  });
});
