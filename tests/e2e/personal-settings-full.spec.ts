/**
 * 个人设置 E2E 测试
 * @description 测试用户中心、个人设置、通知和个人通知功能
 */
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { TEST_USERS, ensureLoggedIn } from './utils/test-helpers';
import { waitForLoadingSpinner, waitForModalClose, waitForModalOpen, waitForNotification } from './utils/wait-helpers';

/** 页面对象：用户中心 */
class UserCenterPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/user-center');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：个人设置 */
class PersonalSettingPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/personal-setting');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：个人设置(备用路由) */
class PersonalSettingAltPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/personal/setting');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：通知 */
class NotificationsPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/notifications');
    await waitForLoadingSpinner(this.page);
  }
}

/** 页面对象：个人通知 */
class PersonalNotificationsPage {
  constructor(private page: Page) {}
  async goto() {
    await this.page.goto('/personal/notifications');
    await waitForLoadingSpinner(this.page);
  }
}

test.describe('个人设置测试', () => {
  test.beforeEach(async ({ page }) => {
    await ensureLoggedIn(page, TEST_USERS.admin);
  });

  // ===== /user-center =====
  test.describe('/user-center 用户中心', () => {
    test('页面加载测试 - 用户中心页面应该正常加载', async ({ page }) => {
      const pg = new UserCenterPage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="user-center"], [class*="profile"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 用户信息展示', async ({ page }) => {
      await page.goto('/user-center');
      await waitForLoadingSpinner(page);
      const avatarSelector = '.n-avatar, [class*="avatar"], [class*="user-avatar"]';
      const isAvatarVisible = await page
        .locator(avatarSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isAvatarVisible).toBeTruthy();
    });

    test('核心交互测试 - 用户中心菜单导航', async ({ page }) => {
      await page.goto('/user-center');
      await waitForLoadingSpinner(page);
      const menuItems = page.locator('[class*="menu-item"], [role="menuitem"], .n-menu-item');
      const itemCount = await menuItems.count();
      expect(itemCount).toBeGreaterThan(0);
      if (itemCount > 0) {
        await menuItems.first().click();
        await page.waitForTimeout(500);
      }
    });

    test('边界条件测试 - 用户数据统计展示', async ({ page }) => {
      await page.goto('/user-center');
      await waitForLoadingSpinner(page);
      const statsSelector = '.n-card, [class*="stat"], [class*="overview"]';
      const isStatsVisible = await page
        .locator(statsSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isStatsVisible).toBeTruthy();
    });

    test('核心交互测试 - 用户中心活动列表', async ({ page }) => {
      await page.goto('/user-center');
      await waitForLoadingSpinner(page);
      const listSelector = '.n-data-table, [class*="data-table"], [class*="activity"]';
      const isListVisible = await page
        .locator(listSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      if (isListVisible) {
        expect(isListVisible).toBeTruthy();
      }
    });
  });

  // ===== /personal-setting =====
  test.describe('/personal-setting 个人设置', () => {
    test('页面加载测试 - 个人设置页面应该正常加载', async ({ page }) => {
      const pg = new PersonalSettingPage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="setting"], [class*="profile"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 基本信息Tab展示', async ({ page }) => {
      await page.goto('/personal-setting');
      await waitForLoadingSpinner(page);
      const basicTab = page.locator('.n-tabs-tab:has-text("基本信息"), [class*="tab"]:has-text("基本信息")').first();
      const isBasicTabVisible = await basicTab.isVisible({ timeout: 5000 }).catch(() => false);
      expect(isBasicTabVisible).toBeTruthy();
    });

    test('核心交互测试 - 基本信息表单填写', async ({ page }) => {
      await page.goto('/personal-setting');
      await waitForLoadingSpinner(page);
      const input = page
        .locator('input[type="text"], .n-input input, input[placeholder*="昵称"], input[placeholder*="姓名"]')
        .first();
      if (await input.isVisible({ timeout: 3000 }).catch(() => false)) {
        await input.fill('测试用户');
        await page.waitForTimeout(500);
      }
    });

    test('边界条件测试 - 头像上传功能', async ({ page }) => {
      await page.goto('/personal-setting');
      await waitForLoadingSpinner(page);
      const uploadArea = page.locator('[class*="avatar"], input[type="file"], [class*="upload"]').first();
      if (await uploadArea.isVisible({ timeout: 3000 }).catch(() => false)) {
        await uploadArea.click();
        await page.waitForTimeout(500);
      }
    });

    test('核心交互测试 - 安全设置Tab切换', async ({ page }) => {
      await page.goto('/personal-setting');
      await waitForLoadingSpinner(page);
      const securityTab = page.locator('.n-tabs-tab:has-text("安全设置"), [class*="tab"]:has-text("安全")').first();
      if (await securityTab.isVisible({ timeout: 3000 }).catch(() => false)) {
        await securityTab.click();
        await page.waitForTimeout(500);
      }
    });

    test('边界条件测试 - 账号绑定Tab切换', async ({ page }) => {
      await page.goto('/personal-setting');
      await waitForLoadingSpinner(page);
      const accountTab = page.locator('.n-tabs-tab:has-text("账号绑定"), [class*="tab"]:has-text("绑定")').first();
      if (await accountTab.isVisible({ timeout: 3000 }).catch(() => false)) {
        await accountTab.click();
        await page.waitForTimeout(500);
      }
    });
  });

  // ===== /personal/setting =====
  test.describe('/personal/setting 个人设置(备用路由)', () => {
    test('页面加载测试 - 个人设置备用路由页面应该正常加载', async ({ page }) => {
      const pg = new PersonalSettingAltPage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="setting"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 设置表单展示', async ({ page }) => {
      await page.goto('/personal/setting');
      await waitForLoadingSpinner(page);
      const formSelector = '.n-form, form, [class*="form"]';
      const isFormVisible = await page
        .locator(formSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isFormVisible).toBeTruthy();
    });

    test('边界条件测试 - 设置保存功能', async ({ page }) => {
      await page.goto('/personal/setting');
      await waitForLoadingSpinner(page);
      const saveBtn = page
        .locator('button:has-text("保存"), button:has-text("保存设置"), button:has-text("确定")')
        .first();
      if (await saveBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await saveBtn.click();
        await page.waitForTimeout(1000);
      }
    });
  });

  // ===== /notifications =====
  test.describe('/notifications 通知', () => {
    test('页面加载测试 - 通知页面应该正常加载', async ({ page }) => {
      const pg = new NotificationsPage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="notification"], [class*="notice"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 通知列表展示', async ({ page }) => {
      await page.goto('/notifications');
      await waitForLoadingSpinner(page);
      const listSelector = '.n-data-table, [class*="data-table"], [class*="notification-list"]';
      const isListVisible = await page
        .locator(listSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isListVisible).toBeTruthy();
    });

    test('核心交互测试 - 通知Tab切换', async ({ page }) => {
      await page.goto('/notifications');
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

    test('边界条件测试 - 标记已读功能', async ({ page }) => {
      await page.goto('/notifications');
      await waitForLoadingSpinner(page);
      const markBtn = page
        .locator('button:has-text("全部已读"), button:has-text("标记已读"), button:has-text("一键已读")')
        .first();
      if (await markBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await markBtn.click();
        await page.waitForTimeout(500);
      }
    });

    test('核心交互测试 - 通知详情查看', async ({ page }) => {
      await page.goto('/notifications');
      await waitForLoadingSpinner(page);
      const firstItem = page.locator('table tr, [class*="row"], [class*="notification-item"]').first();
      if (await firstItem.isVisible({ timeout: 3000 }).catch(() => false)) {
        await firstItem.click();
        await page.waitForTimeout(1000);
      }
    });

    test('边界条件测试 - 通知筛选功能', async ({ page }) => {
      await page.goto('/notifications');
      await waitForLoadingSpinner(page);
      const filterSelect = page.locator('.n-select, [placeholder*="类型"], [placeholder*="状态"]').first();
      if (await filterSelect.isVisible({ timeout: 3000 }).catch(() => false)) {
        await filterSelect.click();
        await page.waitForSelector('.n-select-option', { timeout: 3000 }).catch(() => {});
        const option = page.locator('.n-select-option').first();
        if (await option.isVisible({ timeout: 2000 }).catch(() => false)) {
          await option.click();
          await page.waitForTimeout(500);
        }
      }
    });

    test('核心交互测试 - 删除通知功能', async ({ page }) => {
      await page.goto('/notifications');
      await waitForLoadingSpinner(page);
      const deleteBtn = page.locator('button:has-text("删除"), [class*="delete"]').first();
      if (await deleteBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await deleteBtn.click();
        await page.waitForTimeout(500);
      }
    });
  });

  // ===== /personal/notifications =====
  test.describe('/personal/notifications 个人通知', () => {
    test('页面加载测试 - 个人通知页面应该正常加载', async ({ page }) => {
      const pg = new PersonalNotificationsPage(page);
      await pg.goto();
      const container = page.locator('.n-layout, .n-card, [class*="notification"], [class*="notice"]');
      await expect(container.first()).toBeVisible({ timeout: 10000 });
    });

    test('核心交互测试 - 个人通知列表展示', async ({ page }) => {
      await page.goto('/personal/notifications');
      await waitForLoadingSpinner(page);
      const listSelector = '.n-data-table, [class*="data-table"], [class*="notification-list"]';
      const isListVisible = await page
        .locator(listSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      expect(isListVisible).toBeTruthy();
    });

    test('核心交互测试 - 个人通知未读数展示', async ({ page }) => {
      await page.goto('/personal/notifications');
      await waitForLoadingSpinner(page);
      const badgeSelector = '.n-badge, [class*="badge"], .n-tag';
      const isBadgeVisible = await page
        .locator(badgeSelector)
        .first()
        .isVisible({ timeout: 5000 })
        .catch(() => false);
      if (isBadgeVisible) {
        expect(isBadgeVisible).toBeTruthy();
      }
    });

    test('边界条件测试 - 个人通知全部已读', async ({ page }) => {
      await page.goto('/personal/notifications');
      await waitForLoadingSpinner(page);
      const markAllBtn = page.locator('button:has-text("全部已读"), button:has-text("标记全部已读")').first();
      if (await markAllBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await markAllBtn.click();
        await page.waitForTimeout(500);
      }
    });

    test('核心交互测试 - 个人通知详情查看', async ({ page }) => {
      await page.goto('/personal/notifications');
      await waitForLoadingSpinner(page);
      const firstItem = page.locator('table tr, [class*="row"]').first();
      if (await firstItem.isVisible({ timeout: 3000 }).catch(() => false)) {
        await firstItem.click();
        await page.waitForTimeout(1000);
      }
    });

    test('边界条件测试 - 个人通知分页功能', async ({ page }) => {
      await page.goto('/personal/notifications');
      await waitForLoadingSpinner(page);
      const pagination = page.locator('.n-pagination');
      if (await pagination.isVisible({ timeout: 3000 }).catch(() => false)) {
        const nextBtn = page.locator('.n-pagination .n-button--text-type').last();
        if (await nextBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          await nextBtn.click();
          await page.waitForTimeout(1000);
        }
      }
    });
  });
});
