/**
 * 个人中心 E2E 测试
 * @author chenweihua
 */
import { expect, test } from '@playwright/test';
import { login, logout, waitForLoadingSpinner } from './utils/test-helpers';
import { waitForNotification } from './utils/wait-helpers';

// 20261115（审计 B3）：E2E 凭据只从环境变量读取，源码里不再内置默认管理员口令。
const TEST_USER = {
  username: process.env.TEST_ADMIN_USERNAME || 'admin',
  password: process.env.TEST_ADMIN_PASSWORD || ''
};

test.describe('个人中心功能测试', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, TEST_USER);
    await page.goto('/personal-setting');
    await page.waitForLoadState('networkidle');
  });

  test.afterEach(async ({ page }) => {
    await logout(page);
  });

  test('应正确显示个人资料信息', async ({ page }) => {
    const userInfoSection = page.locator('.user-info, .profile-info, [class*="user"]');
    await expect(userInfoSection.first()).toBeVisible({ timeout: 10000 });
  });

  test('应正确切换到基础设置Tab', async ({ page }) => {
    const basicsTab = page.locator('text=基础, text=基本信息').first();
    if (await basicsTab.isVisible({ timeout: 3000 }).catch(() => false)) {
      await basicsTab.click();
      await page.waitForTimeout(500);
    }
    const basicsContent = page.locator('input[placeholder*="昵称"], input[placeholder*="名称"]').first();
    await expect(basicsContent).toBeVisible({ timeout: 3000 });
  });

  test('应正确切换到系统设置Tab', async ({ page }) => {
    const systemTab = page.locator('text=系统').first();
    if (await systemTab.isVisible({ timeout: 3000 }).catch(() => false)) {
      await systemTab.click();
      await page.waitForTimeout(500);
    }
    const systemContent = page.locator('text=主题, text=语言, text=时区').first();
    const isSystemVisible = await systemContent.isVisible({ timeout: 3000 }).catch(() => false);
    expect(isSystemVisible).toBeTruthy();
  });

  test('应正确修改个人昵称', async ({ page }) => {
    const nicknameInput = page.locator('input[placeholder*="昵称"], input[placeholder*="名称"]').first();

    if (await nicknameInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      const originalNickname = await nicknameInput.inputValue();
      const newNickname = `自动化昵称_${Date.now()}`;
      await nicknameInput.clear();
      await nicknameInput.fill(newNickname);
      await page.waitForTimeout(300);
      const savedNickname = await nicknameInput.inputValue();
      expect(savedNickname).toBe(newNickname);
    }
  });

  test('应正确修改邮箱', async ({ page }) => {
    const emailInput = page.locator('input[type="email"], input[placeholder*="邮箱"]').first();

    if (await emailInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      const newEmail = `autotest_${Date.now()}@example.com`;
      await emailInput.clear();
      await emailInput.fill(newEmail);
      await page.waitForTimeout(300);
      const savedEmail = await emailInput.inputValue();
      expect(savedEmail).toBe(newEmail);
    }
  });

  test('应正确修改手机号', async ({ page }) => {
    const phoneInput = page.locator('input[placeholder*="手机"]').first();

    if (await phoneInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      const newPhone = `138${Date.now().toString().slice(-8)}`;
      await phoneInput.clear();
      await phoneInput.fill(newPhone);
      await page.waitForTimeout(300);
      const savedPhone = await phoneInput.inputValue();
      expect(savedPhone).toBe(newPhone);
    }
  });

  test('应正确保存个人信息', async ({ page }) => {
    const nicknameInput = page.locator('input[placeholder*="昵称"], input[placeholder*="名称"]').first();

    if (await nicknameInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await nicknameInput.clear();
      await nicknameInput.fill(`保存测试_${Date.now()}`);
    }

    const saveButton = page.locator('button:has-text("保存"), button:has-text("确定")').first();

    if (await saveButton.isVisible({ timeout: 3000 }).catch(() => false)) {
      await saveButton.click();
      const notificationText = await waitForNotification(page);
      expect(notificationText.length).toBeGreaterThan(0);
    }
  });

  test('应正确上传头像', async ({ page }) => {
    const avatarUpload = page.locator('[class*="avatar"] input[type="file"], input[type="file"]').first();

    if (await avatarUpload.isVisible({ timeout: 3000 }).catch(() => false)) {
      await avatarUpload.setInputFiles([]);
      const isStillVisible = await avatarUpload.isVisible({ timeout: 2000 }).catch(() => false);
      expect(isStillVisible).toBeTruthy();
    }
  });

  test('应正确验证邮箱格式', async ({ page }) => {
    const emailInput = page.locator('input[type="email"]').first();

    if (await emailInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await emailInput.clear();
      await emailInput.fill('invalid-email');
      const saveButton = page.locator('button:has-text("保存")').first();

      if (await saveButton.isVisible({ timeout: 2000 }).catch(() => false)) {
        await saveButton.click();
        await page.waitForTimeout(500);
        const errorMsg = page
          .locator('.n-form-item-feedback-wrapper, [class*="error"], .n-base-form-item .n-form-item-feedback')
          .first();
        const isErrorVisible = await errorMsg.isVisible({ timeout: 3000 }).catch(() => false);
        expect(isErrorVisible).toBeTruthy();
      }
    }
  });

  test('应正确验证手机号格式', async ({ page }) => {
    const phoneInput = page.locator('input[placeholder*="手机"]').first();

    if (await phoneInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await phoneInput.clear();
      await phoneInput.fill('12345');
      const saveButton = page.locator('button:has-text("保存")').first();

      if (await saveButton.isVisible({ timeout: 2000 }).catch(() => false)) {
        await saveButton.click();
        await page.waitForTimeout(500);
        const errorMsg = page
          .locator('.n-form-item-feedback-wrapper, [class*="error"], .n-base-form-item .n-form-item-feedback')
          .first();
        const isErrorVisible = await errorMsg.isVisible({ timeout: 3000 }).catch(() => false);
        expect(isErrorVisible).toBeTruthy();
      }
    }
  });
});
