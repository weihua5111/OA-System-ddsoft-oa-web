import type { Locator, Page } from '@playwright/test';

export interface LoginCredentials {
  username: string;
  password: string;
}

export interface TestUser {
  username: string;
  password: string;
  displayName: string;
}

export const TEST_USERS: Record<string, TestUser> = {
  admin: {
    username: 'admin',
    password: process.env.TEST_ADMIN_PASSWORD || '',
    displayName: '管理员'
  },
  manager: {
    username: 'manager',
    password: 'manager123',
    displayName: '经理'
  },
  employee: {
    username: 'employee',
    password: 'employee123',
    displayName: '员工'
  }
};

export async function login(page: Page, credentials: LoginCredentials): Promise<void> {
  await page.goto('/login');

  const usernameInput = page
    .locator('input[type="text"], input[placeholder*="账号"], input[placeholder*="用户名"]')
    .first();
  const passwordInput = page.locator('input[type="password"]').first();
  const submitButton = page.locator('button[type="submit"], button:has-text("登录"), button:has-text("登录")').first();

  await usernameInput.fill(credentials.username);
  await passwordInput.fill(credentials.password);
  await submitButton.click();

  await page.waitForURL('**/home**', { timeout: 10000 }).catch(() => {
    console.log('Login may have failed or redirected elsewhere');
  });
}

export async function logout(page: Page): Promise<void> {
  const userAvatar = page.locator('[class*="user-avatar"], [class*="user-info"], [class*="avatar"]').first();
  if (await userAvatar.isVisible({ timeout: 3000 }).catch(() => false)) {
    await userAvatar.click();
    const logoutBtn = page
      .locator('button:has-text("退出"), button:has-text("注销"), button:has-text("Logout")')
      .first();
    if (await logoutBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await logoutBtn.click();
    }
  }
}

export async function ensureLoggedIn(page: Page, credentials: LoginCredentials = TEST_USERS.admin): Promise<void> {
  const isLoggedIn = await checkIsLoggedIn(page);
  if (!isLoggedIn) {
    await login(page, credentials);
  }
}

export async function checkIsLoggedIn(page: Page): Promise<boolean> {
  try {
    await page.waitForURL('**/home**', { timeout: 2000 });
    return true;
  } catch {
    return false;
  }
}

export async function navigateToHome(page: Page): Promise<void> {
  await page.goto('/home');
  await page.waitForLoadState('networkidle');
}

export async function navigateToWorkflow(page: Page): Promise<void> {
  await page.goto('/workflow');
  await page.waitForLoadState('networkidle');
}

export async function navigateToContract(page: Page): Promise<void> {
  await page.goto('/contract');
  await page.waitForLoadState('networkidle');
}

export async function navigateToBI(page: Page): Promise<void> {
  await page.goto('/bi');
  await page.waitForLoadState('networkidle');
}
