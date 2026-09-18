/**
 * 20260918-chenweihua
 * Studio E2E 进场：登录 → /studio 新建文档 → 进编辑器（文档 16 附录 C SB-01）。
 */

import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { TEST_USERS, ensureLoggedIn } from './test-helpers';

export { TEST_USERS };

/** 等 Studio 编辑器壳与底栏就绪 */
export async function waitForStudioEditor(page: Page): Promise<void> {
  await expect(page.locator('.studio-app')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('.studio-statusbar')).toBeVisible({ timeout: 20000 });
  await expect(page.getByLabel('缩放百分比')).toBeVisible({ timeout: 10000 });
}

/**
 * 登录并新建一份 Studio 文档，进入编辑器。
 * @returns 项目 id（来自 URL）
 */
export async function openStudioEditor(
  page: Page,
  options?: { projectName?: string; credentials?: typeof TEST_USERS.admin }
): Promise<string> {
  await ensureLoggedIn(page, options?.credentials ?? TEST_USERS.admin);

  await page.goto('/studio');
  await expect(page.locator('.studio-home')).toBeVisible({ timeout: 15000 });

  const name = options?.projectName?.trim() || `E2E Studio ${Date.now().toString(36)}`;

  await page.getByRole('button', { name: /新建文档/ }).click();
  const nameInput = page.locator('.studio-home__create-name');
  await expect(nameInput).toBeVisible({ timeout: 5000 });
  await nameInput.fill(name);
  await page.locator('.studio-home__create button[type="submit"]').click();

  await page.waitForURL(/\/studio\/editor\/[^/]+/, { timeout: 30000 });
  await waitForStudioEditor(page);

  const match = page.url().match(/\/studio\/editor\/([^/?#]+)/);
  const projectId = match?.[1] ?? '';
  if (!projectId) {
    throw new Error(`无法从 URL 解析 Studio 项目 id: ${page.url()}`);
  }
  return projectId;
}

/** 底栏画布尺寸触发按钮 */
export function canvasSizeTrigger(page: Page) {
  return page.locator('button.studio-status-canvas__trigger');
}

/** 画布尺寸浮层（Teleport 到 body） */
export function canvasSizeMenu(page: Page) {
  return page.locator('#studio-canvas-size-menu, [role="menu"][aria-label="画布尺寸"]');
}

/** 底栏帮助按钮 */
export function helpTrigger(page: Page) {
  return page.locator('button.studio-statusbar__help');
}

/** 帮助浮层 */
export function helpMenu(page: Page) {
  return page.locator('#studio-help-menu, [role="menu"][aria-label="帮助"]');
}

/** 底栏缩放输入 */
export function zoomInput(page: Page) {
  return page.getByLabel('缩放百分比');
}
