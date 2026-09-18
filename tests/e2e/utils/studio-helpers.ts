/**
 * 20260918-chenweihua
 * Studio E2E 进场（文档 16 附录 C SB-01）。
 * 口径对齐 MEMORY：9527 免登录直开编辑器；`page.route` 拦截 `/dev-api/studio/**`，
 * R 外壳成功码必须是 200（或 '0'），脱离后端验证底栏交互。
 */

import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';

const PROJECT_ID = '9001002003004005001';
const CANVAS_ID = '9001002003004005002';
const PAGE_ID = '9001002003004005003';

function ok<T>(data: T) {
  return { code: 200, msg: 'ok', data };
}

function projectRecord() {
  return {
    id: PROJECT_ID,
    projectName: 'E2E Studio',
    projectType: 'design',
    description: null,
    canvasWidth: 1440,
    canvasHeight: 900,
    coverUrl: null,
    starred: '0',
    status: '0',
    revision: 1,
    createBy: 'e2e',
    createTime: '2026-09-18 00:00:00',
    updateBy: 'e2e',
    updateTime: '2026-09-18 00:00:00'
  };
}

function canvasRecord() {
  return {
    id: CANVAS_ID,
    projectId: PROJECT_ID,
    canvasName: '画布',
    sortOrder: 0,
    folderId: null,
    width: 1440,
    height: 900,
    background: null,
    deletedAt: null,
    revision: 1,
    createBy: 'e2e',
    createTime: '2026-09-18 00:00:00',
    updateBy: 'e2e',
    updateTime: '2026-09-18 00:00:00'
  };
}

function pageRecord() {
  return {
    id: PAGE_ID,
    projectId: PROJECT_ID,
    canvasId: CANVAS_ID,
    pageName: '页面 1',
    sortOrder: 0,
    width: 1440,
    height: 900,
    background: null,
    content: JSON.stringify({
      nodes: [],
      comments: [],
      view: { x: 0, y: 0, zoom: 1 },
      background: null,
      guides: []
    }),
    revision: 1,
    createBy: 'e2e',
    createTime: '2026-09-18 00:00:00',
    updateBy: 'e2e',
    updateTime: '2026-09-18 00:00:00'
  };
}

/**
 * 拦截 Studio HTTP，返回最小可编辑文档树。
 * 须在 goto 编辑器之前调用。
 */
export async function mockStudioApis(page: Page): Promise<void> {
  await page.route('**/dev-api/studio/**', async route => {
    const req = route.request();
    const url = req.url();
    const method = req.method();

    // PUT 画布尺寸 / 缩放落库等写路径：统一成功
    if (method === 'PUT' || method === 'POST' || method === 'DELETE') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(ok(method === 'PUT' && url.includes('/canvas') && !url.includes('/order') ? 2 : true))
      });
      return;
    }

    if (url.includes(`/project/${PROJECT_ID}`) || url.match(/\/project\/[^/?]+$/)) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(ok(projectRecord()))
      });
      return;
    }

    if (url.includes('/page/list/') || url.includes(`/page/list/${PROJECT_ID}`)) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(ok([pageRecord()]))
      });
      return;
    }

    if (url.includes('/canvas/list/') || url.includes(`/canvas/list/${PROJECT_ID}`)) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(ok([canvasRecord()]))
      });
      return;
    }

    if (url.includes('/folder/list/')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(ok([]))
      });
      return;
    }

    if (url.includes(`/page/${PAGE_ID}`) || url.match(/\/page\/[^/?]+$/)) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(ok(pageRecord()))
      });
      return;
    }

    if (url.includes(`/canvas/${CANVAS_ID}`) || url.match(/\/canvas\/[^/?]+$/)) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(ok(canvasRecord()))
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(ok(null))
    });
  });
}

/** 等 Studio 编辑器壳与底栏就绪 */
export async function waitForStudioEditor(page: Page): Promise<void> {
  await expect(page.locator('.studio-app')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('.studio-statusbar')).toBeVisible({ timeout: 20000 });
  await expect(page.getByLabel('缩放百分比')).toBeVisible({ timeout: 10000 });
}

/**
 * 免登录直开编辑器（mock API）。
 * @returns 固定 E2E 项目 id
 */
export async function openStudioEditor(page: Page): Promise<string> {
  await mockStudioApis(page);
  await page.goto(`/studio/editor/${PROJECT_ID}`);
  await waitForStudioEditor(page);
  return PROJECT_ID;
}

/** 底栏画布尺寸触发按钮 */
export function canvasSizeTrigger(page: Page) {
  return page.locator('button.studio-status-canvas__trigger');
}

/** 画布尺寸浮层（Teleport 到 body） */
export function canvasSizeMenu(page: Page) {
  return page.locator('#studio-canvas-size-menu');
}

/** 底栏帮助按钮 */
export function helpTrigger(page: Page) {
  return page.locator('button.studio-statusbar__help');
}

/** 帮助浮层 */
export function helpMenu(page: Page) {
  return page.locator('#studio-help-menu');
}

/** 底栏缩放输入 */
export function zoomInput(page: Page) {
  return page.getByLabel('缩放百分比');
}
