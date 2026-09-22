/**
 * 20260918-chenweihua
 * Studio 底栏 / 帮助浮层 E2E（文档 16 附录 C SB-01）。
 * 验收口径：Chromium 绿 —— 开尺寸菜单 / Esc / 外点关闭 / 缩放到 100% / 帮助占位提示。
 */

import { expect, test } from '@playwright/test';
import {
  canvasSizeMenu,
  canvasSizeTrigger,
  helpMenu,
  helpTrigger,
  openStudioEditor,
  zoomInput
} from './utils/studio-helpers';

test.describe('Studio 底栏 statusbar（SB-01）', () => {
  // 编辑器首屏重；串行避免双 worker 抢冷编译。20260922-chenweihua
  test.describe.configure({ mode: 'serial' });
  test.setTimeout(120000);
  test.skip(({ browserName }) => browserName !== 'chromium', 'SB-01 验收口径仅 Chromium');

  test.beforeEach(async ({ page }) => {
    await openStudioEditor(page);
  });

  test('打开画布尺寸菜单', async ({ page }) => {
    await canvasSizeTrigger(page).click();
    await expect(canvasSizeMenu(page)).toBeVisible({ timeout: 5000 });
  });

  test('Esc 关闭画布尺寸菜单', async ({ page }) => {
    await canvasSizeTrigger(page).click();
    await expect(canvasSizeMenu(page)).toBeVisible({ timeout: 5000 });
    await page.keyboard.press('Escape');
    await expect(canvasSizeMenu(page)).toBeHidden({ timeout: 5000 });
  });

  test('外点关闭画布尺寸菜单', async ({ page }) => {
    await canvasSizeTrigger(page).click();
    await expect(canvasSizeMenu(page)).toBeVisible({ timeout: 5000 });
    // 点画布主区空白，避开底栏与浮层
    await page.locator('.studio-canvas').click({ position: { x: 40, y: 40 } });
    await expect(canvasSizeMenu(page)).toBeHidden({ timeout: 5000 });
  });

  test('缩放到 100%', async ({ page }) => {
    const input = zoomInput(page);
    await input.fill('80');
    await input.blur();
    await expect(input).toHaveValue('80', { timeout: 5000 });

    await input.dblclick();
    await expect(input).toHaveValue('100', { timeout: 5000 });
  });

  test('帮助占位项提示即将上线', async ({ page }) => {
    await helpTrigger(page).click();
    await expect(helpMenu(page)).toBeVisible({ timeout: 5000 });

    // 占位项 aria-disabled=true，仍应可点出「即将上线」（与 HelpMenu.spec 一致）。20260922-chenweihua
    await helpMenu(page)
      .getByRole('menuitem', { name: /快速入门/ })
      .click({ force: true });
    await expect(page.locator('.studio-help-menu__hint')).toContainText('即将上线', {
      timeout: 5000
    });
  });
});
