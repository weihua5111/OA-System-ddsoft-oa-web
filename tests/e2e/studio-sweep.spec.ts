/**
 * 20260922-chenweihua
 * Studio 两浏览器全量走查（Chromium + Firefox）。
 * 覆盖：进场 / 表格加行加列合并拆分列宽 / 素材拖入按钮·下拉·页签 / §10 按钮类型芯片。
 */

import { expect, test } from '@playwright/test';
import {
  canvasSizeMenu,
  canvasSizeTrigger,
  dragMaterialToCanvas,
  dragTableColHandle,
  helpMenu,
  helpTrigger,
  openStudioEditor,
  placeTableOnCanvas,
  rightPanel,
  selectedNode,
  specificGroup,
  tablePanelAction,
  tablePanelCell,
  zoomInput
} from './utils/studio-helpers';

test.describe('Studio 两浏览器全量走查', () => {
  // 首屏重；串行稳。20260922-chenweihua
  test.describe.configure({ mode: 'serial' });
  test.setTimeout(180000);

  // webkit 另排；本轮第二浏览器 = Firefox。20260922-chenweihua
  test.skip(({ browserName }) => browserName === 'webkit', '全量走查本轮 Chromium + Firefox');

  test.beforeEach(async ({ page }) => {
    await openStudioEditor(page);
  });

  test('底栏：画布尺寸菜单可开可 Esc 关', async ({ page }) => {
    await canvasSizeTrigger(page).click();
    await expect(canvasSizeMenu(page)).toBeVisible({ timeout: 5000 });
    await page.keyboard.press('Escape');
    await expect(canvasSizeMenu(page)).toBeHidden({ timeout: 5000 });
  });

  test('底栏：缩放到 100%', async ({ page }) => {
    const input = zoomInput(page);
    await input.fill('80');
    await input.blur();
    await expect(input).toHaveValue('80', { timeout: 5000 });
    await input.dblclick();
    await expect(input).toHaveValue('100', { timeout: 5000 });
  });

  test('底栏：帮助占位项提示即将上线', async ({ page }) => {
    await helpTrigger(page).click();
    await expect(helpMenu(page)).toBeVisible({ timeout: 5000 });
    await helpMenu(page)
      .getByRole('menuitem', { name: /快速入门/ })
      .click({ force: true });
    await expect(page.locator('.studio-help-menu__hint')).toContainText('即将上线', { timeout: 5000 });
  });

  test('表格：工具放置 + 加行', async ({ page }) => {
    await placeTableOnCanvas(page);
    const before = await selectedNode(page).locator('.studio-node__table tr').count();
    await expect(rightPanel(page).locator('.studio-panel__title')).toHaveText('表格', { timeout: 5000 });
    await tablePanelAction(page, '加行').click();
    await expect(selectedNode(page).locator('.studio-node__table tr')).toHaveCount(before + 1, {
      timeout: 5000
    });
  });

  test('表格：加列', async ({ page }) => {
    await placeTableOnCanvas(page, { x: 480, y: 300 });
    const before = await selectedNode(page).locator('.studio-node__table tr').first().locator('td, th').count();
    await tablePanelAction(page, '加列').click();
    await expect(selectedNode(page).locator('.studio-node__table tr').first().locator('td, th')).toHaveCount(
      before + 1,
      { timeout: 5000 }
    );
  });

  test('表格：向右合并再拆分', async ({ page }) => {
    await placeTableOnCanvas(page, { x: 400, y: 280 });
    await expect(rightPanel(page).locator('.studio-panel__title')).toHaveText('表格', { timeout: 5000 });
    // 默认焦点 (0,0)；向右合并后右格变 covered。20260922-chenweihua
    await tablePanelCell(page, 0, 0).click();
    await tablePanelAction(page, '向右合并').click();
    await expect(tablePanelCell(page, 0, 0)).toHaveClass(/is-merged/, { timeout: 5000 });
    await expect(tablePanelCell(page, 0, 1)).toHaveClass(/is-covered/, { timeout: 5000 });
    await expect(tablePanelCell(page, 0, 1).locator('.studio-table-grid__covered')).toHaveText('合并');
    await tablePanelAction(page, '拆分').click();
    await expect(tablePanelCell(page, 0, 0)).not.toHaveClass(/is-merged/, { timeout: 5000 });
    await expect(tablePanelCell(page, 0, 1)).not.toHaveClass(/is-covered/, { timeout: 5000 });
  });

  test('表格：画布拖列宽', async ({ page }) => {
    await placeTableOnCanvas(page, { x: 420, y: 300 });
    const { before, after } = await dragTableColHandle(page, 56);
    expect(after).toBeGreaterThan(before + 20);
  });

  test('素材：拖入按钮并切类型芯片', async ({ page }) => {
    await dragMaterialToCanvas(page, '按钮', { x: 300, y: 220 });
    await expect(selectedNode(page).locator('.studio-node__text')).toContainText('按钮');
    await expect(rightPanel(page).locator('.studio-panel__title')).toHaveText('按钮', { timeout: 5000 });
    // 画布应只有这一个节点（无协作回放脏数据）。20260922-chenweihua
    await expect(page.locator('.studio-viewport .studio-node')).toHaveCount(1);
    const typeRow = specificGroup(page, '按钮')
      .locator('.studio-prop')
      .filter({ has: page.locator('.studio-prop__label', { hasText: '类型' }) });
    const danger = typeRow.getByRole('button', { name: '危险', exact: true });
    await danger.click();
    await expect(danger).toHaveClass(/is-active/, { timeout: 5000 });
  });

  test('素材：拖入下拉框', async ({ page }) => {
    await dragMaterialToCanvas(page, '下拉框', { x: 520, y: 240 });
    await expect(selectedNode(page).locator('.studio-node__form-control.is-select')).toBeVisible({
      timeout: 5000
    });
    await expect(rightPanel(page).locator('.studio-panel__title')).toHaveText('下拉框', { timeout: 5000 });
  });

  test('素材：拖入页签并可点子项', async ({ page }) => {
    await dragMaterialToCanvas(page, '页签', { x: 380, y: 360 });
    const tabs = selectedNode(page).locator('.studio-node__tabs-item');
    await expect(tabs.first()).toBeVisible({ timeout: 5000 });
    const second = tabs.nth(1);
    await second.click();
    await expect(second).toHaveClass(/is-active/);
  });
});
