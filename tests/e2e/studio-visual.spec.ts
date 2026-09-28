/**
 * Studio 视觉回归（P2-T38-02 / D20.6）。
 *
 * 口径：Chromium + 固定 1920×1080；底栏 / 编辑器壳截图比对。
 * 基线 PNG 在 `studio-visual.spec.ts-snapshots/`（按 OS 后缀，本机 win32）。
 * 故意改 UI 后刷新：`pnpm test:e2e:studio-visual -- --update-snapshots`
 * 20260923-chenweihua
 */

import { expect, test } from '@playwright/test';
import { openStudioEditor } from './utils/studio-helpers';

test.describe('Studio 视觉回归（T38-02）', () => {
  test.describe.configure({ mode: 'serial' });
  test.setTimeout(120000);
  test.skip(({ browserName }) => browserName !== 'chromium', '视觉基线仅 Chromium');

  test.beforeEach(async ({ page }) => {
    await openStudioEditor(page);
    // 锁 light，避免系统/上次偏好 dark 导致基线漂移。20260923-chenweihua
    await page.locator('.studio-app').evaluate(el => {
      el.setAttribute('data-theme', 'light');
    });
    // 文档已装载：底栏「页面 —」→「页面 x / y」
    await expect(page.locator('.studio-statusbar')).not.toContainText('页面 —', { timeout: 30000 });
    await page.waitForTimeout(300);
  });

  test('底栏 statusbar 截图', async ({ page }) => {
    const bar = page.locator('.studio-statusbar');
    await expect(bar).toBeVisible();
    await expect(bar).toHaveScreenshot('studio-statusbar.png', {
      animations: 'disabled',
      maxDiffPixelRatio: 0.03,
      // 保存态 / 悬停名会变，不进结构比对
      mask: [page.locator('.studio-statusbar__slot')]
    });
  });

  test('编辑器壳（顶栏+画布区）截图', async ({ page }) => {
    const app = page.locator('.studio-app');
    await expect(app).toBeVisible();
    await expect(app).toHaveScreenshot('studio-app-shell.png', {
      animations: 'disabled',
      maxDiffPixelRatio: 0.04,
      mask: [page.locator('.studio-statusbar__slot')]
    });
  });
});
