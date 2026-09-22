/**
 * Studio 右键菜单 E2E（P1-T26-21 / P1-T26-22 入库）。
 * mock 免登录；Chromium。20260922-chenweihua
 */

import { expect, test } from '@playwright/test';
import { dragMaterialToCanvas, openStudioEditor, selectedNode } from './utils/studio-helpers';

test.describe('Studio 右键菜单', () => {
  test.setTimeout(120000);
  test.skip(({ browserName }) => browserName !== 'chromium', '本套仅 Chromium');

  test.beforeEach(async ({ page }) => {
    await openStudioEditor(page);
  });

  test('空白右键：含粘贴与视图开关', async ({ page }) => {
    const viewport = page.locator('.studio-viewport');
    await viewport.click({ button: 'right', position: { x: 120, y: 120 } });
    const menu = page.locator('#studio-context-menu');
    await expect(menu).toBeVisible({ timeout: 5000 });
    await expect(menu.locator('#studio-context-menu-0')).toContainText('粘贴');
    await expect(menu.getByRole('menuitem', { name: /粘贴到此处/ })).toBeVisible();
    await expect(menu.getByRole('menuitem', { name: /标尺/ })).toBeVisible();
    await expect(menu.getByRole('menuitem', { name: /网格/ })).toBeVisible();
    await expect(menu.getByRole('menuitem', { name: '重置缩放 100%' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden({ timeout: 5000 });
  });

  test('节点右键：含变换与粘贴到此处，叶子≥30', async ({ page }) => {
    await dragMaterialToCanvas(page, '按钮', { x: 320, y: 240 });
    const node = selectedNode(page);
    await expect(node).toBeVisible({ timeout: 5000 });
    await node.click({ button: 'right' });
    const menu = page.locator('#studio-context-menu');
    await expect(menu).toBeVisible({ timeout: 5000 });
    await expect(menu.getByRole('menuitem', { name: '粘贴到此处' })).toBeVisible();
    await expect(menu.getByRole('menuitem', { name: '重命名' })).toBeVisible();
    const transform = menu.getByRole('menuitem', { name: '变换' });
    await expect(transform).toBeVisible();
    await transform.hover();
    await expect(menu.getByRole('menuitem', { name: '水平翻转' })).toBeVisible({ timeout: 3000 });
    // 顶层行 + 已展开变换子项；与 T26-21 叶子口径对齐（≥30）
    const top = await menu.locator(':scope > .studio-context-menu__block .studio-context-menu__item').count();
    const sub = await menu.locator('.studio-context-menu__sub .studio-context-menu__item').count();
    expect(top + sub).toBeGreaterThanOrEqual(30);
  });
});
