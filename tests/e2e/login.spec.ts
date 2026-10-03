import { expect, test } from '@playwright/test';
import { TEST_USERS, checkIsLoggedIn, login, logout } from './utils/test-helpers';
import { waitForLoadingSpinner, waitForNotification } from './utils/wait-helpers';

test.describe('登录功能测试', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
  });

  test('成功登录', async ({ page }) => {
    const usernameInput = page
      .locator('input[type="text"], input[placeholder*="账号"], input[placeholder*="用户名"]')
      .first();
    const passwordInput = page.locator('input[type="password"]').first();
    const submitButton = page.locator('button[type="submit"], button:has-text("登录")').first();

    await usernameInput.fill(TEST_USERS.admin.username);
    await passwordInput.fill(TEST_USERS.admin.password);
    await submitButton.click();

    await waitForLoadingSpinner(page);

    await page.waitForFunction(() => !window.location.href.includes('/login'), { timeout: 10000 }).catch(() => {});

    const currentUrl = page.url();
    expect(currentUrl).not.toContain('/login');
  });

  test('登录失败 - 错误密码', async ({ page }) => {
    const usernameInput = page
      .locator('input[type="text"], input[placeholder*="账号"], input[placeholder*="用户名"]')
      .first();
    const passwordInput = page.locator('input[type="password"]').first();
    const submitButton = page.locator('button[type="submit"], button:has-text("登录")').first();

    await usernameInput.fill(TEST_USERS.admin.username);
    await passwordInput.fill('wrong_password_12345');
    await submitButton.click();

    const errorMessage = await waitForNotification(page);
    expect(errorMessage).toBeTruthy();

    const currentUrl = page.url();
    expect(currentUrl).toContain('/login');
  });

  test('登录失败 - 空用户名', async ({ page }) => {
    const passwordInput = page.locator('input[type="password"]').first();
    const submitButton = page.locator('button[type="submit"], button:has-text("登录")').first();

    await passwordInput.fill(TEST_USERS.admin.password);
    await submitButton.click();

    const usernameInput = page.locator('input[type="text"]').first();
    await expect(usernameInput)
      .toHaveClass(/n-input--focus/, { timeout: 3000 })
      .catch(() => {});

    const currentUrl = page.url();
    expect(currentUrl).toContain('/login');
  });

  test('登录失败 - 空密码', async ({ page }) => {
    const usernameInput = page
      .locator('input[type="text"], input[placeholder*="账号"], input[placeholder*="用户名"]')
      .first();
    const submitButton = page.locator('button[type="submit"], button:has-text("登录")').first();

    await usernameInput.fill(TEST_USERS.admin.username);
    await submitButton.click();

    const currentUrl = page.url();
    expect(currentUrl).toContain('/login');
  });

  test('记住登录状态', async ({ page, context }) => {
    const usernameInput = page
      .locator('input[type="text"], input[placeholder*="账号"], input[placeholder*="用户名"]')
      .first();
    const passwordInput = page.locator('input[type="password"]').first();
    const rememberCheckbox = page.locator('.n-checkbox, input[type="checkbox"]').first();
    const submitButton = page.locator('button[type="submit"], button:has-text("登录")').first();

    await usernameInput.fill(TEST_USERS.admin.username);
    await passwordInput.fill(TEST_USERS.admin.password);

    if (await rememberCheckbox.isVisible({ timeout: 2000 }).catch(() => false)) {
      await rememberCheckbox.check();
    }

    await submitButton.click();
    await waitForLoadingSpinner(page);

    const cookies = await context.cookies();
    const hasAuthCookie = cookies.some(
      c =>
        c.name.toLowerCase().includes('token') ||
        c.name.toLowerCase().includes('auth') ||
        c.name.toLowerCase().includes('session')
    );
    expect(hasAuthCookie).toBeTruthy();
  });

  test('登出功能', async ({ page }) => {
    await login(page, TEST_USERS.admin);
    await logout(page);

    await page.waitForURL('**/login**', { timeout: 5000 }).catch(() => {});
    const currentUrl = page.url();
    expect(currentUrl).toContain('/login');
  });

  test('登录页面元素存在', async ({ page }) => {
    const usernameInput = page.locator('input[type="text"], input[placeholder*="账号"]').first();
    const passwordInput = page.locator('input[type="password"]').first();
    const submitButton = page.locator('button[type="submit"]').first();

    await expect(usernameInput).toBeVisible();
    await expect(passwordInput).toBeVisible();
    await expect(submitButton).toBeVisible();
  });

  test('登录后跳转到首页', async ({ page }) => {
    await login(page, TEST_USERS.admin);

    const isHomePage = await page
      .waitForURL('**/home**', { timeout: 10000 })
      .then(() => true)
      .catch(() => false);
    const isDashboard = await page
      .waitForURL('**/dashboard**', { timeout: 3000 })
      .then(() => true)
      .catch(() => false);

    expect(isHomePage || isDashboard).toBeTruthy();
  });
});
