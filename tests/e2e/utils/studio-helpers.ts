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
  // 阻断协作 WS：否则 sinceSeq 回放会把真实房间操作叠到 mock 空页上。20260922-chenweihua
  await page.addInitScript(() => {
    try {
      for (let i = sessionStorage.length - 1; i >= 0; i -= 1) {
        const key = sessionStorage.key(i);
        if (key && key.startsWith('studio.collab.seq.')) sessionStorage.removeItem(key);
      }
    } catch {
      /* ignore */
    }
    const Native = window.WebSocket;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (window as any).WebSocket = function (url: string | URL, protocols?: string | string[]) {
      const href = String(url);
      if (href.includes('/studio/collab')) {
        const closed = {
          CONNECTING: 0,
          OPEN: 1,
          CLOSING: 2,
          CLOSED: 3,
          readyState: 3,
          url: href,
          protocol: '',
          extensions: '',
          bufferedAmount: 0,
          binaryType: 'blob' as BinaryType,
          close() {},
          send() {},
          addEventListener() {},
          removeEventListener() {},
          dispatchEvent() {
            return false;
          },
          onopen: null,
          onmessage: null,
          onclose: null,
          onerror: null
        };
        return closed;
      }
      return protocols === undefined ? new Native(url) : new Native(url, protocols);
    };
    (window as any).WebSocket.prototype = Native.prototype;
    (window as any).WebSocket.CONNECTING = 0;
    (window as any).WebSocket.OPEN = 1;
    (window as any).WebSocket.CLOSING = 2;
    (window as any).WebSocket.CLOSED = 3;
  });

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
  // 冷编译 / 首屏可超过 20s；以壳出现为准。20260922-chenweihua
  await expect(page.locator('.studio-app')).toBeVisible({ timeout: 90000 });
  await expect(page.locator('.studio-statusbar')).toBeVisible({ timeout: 30000 });
  // 顶栏与底栏各有一个缩放输入，同 aria-label；就绪只认底栏。20260922-chenweihua
  await expect(page.locator('.studio-statusbar').getByLabel('缩放百分比')).toBeVisible({ timeout: 15000 });
}

/**
 * 免登录直开编辑器（mock API）。
 * @returns 固定 E2E 项目 id
 */
export async function openStudioEditor(page: Page): Promise<string> {
  await mockStudioApis(page);
  // 勿等 load：代理/长连接会拖死 navigationTimeout。壳可见即可。20260922-chenweihua
  await page.goto(`/studio/editor/${PROJECT_ID}`, {
    waitUntil: 'domcontentloaded',
    timeout: 90000
  });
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

/** 底栏缩放输入（勿用全局 getByLabel：顶栏同名） */
export function zoomInput(page: Page) {
  return page.locator('.studio-statusbar').getByLabel('缩放百分比');
}

/** 左栏「素材」页签 */
export function materialsTab(page: Page) {
  return page.locator('.studio-rail button[title="素材"]');
}

/** 素材卡片（按标签文案；勿依赖 title 冒号全半角）。20260922-chenweihua */
export function materialCard(page: Page, label: string) {
  return page
    .locator('.studio-panel--left .studio-material-card')
    .filter({ has: page.locator('.studio-material-card__label', { hasText: label }) })
    .first();
}

/** 画布投放面（pragmatic drop 绑在 viewport，不是 world） */
export function canvasViewport(page: Page) {
  return page.locator('.studio-viewport');
}

/** 当前选中节点 */
export function selectedNode(page: Page) {
  return page.locator('.studio-viewport .studio-node.is-selected');
}

/** 右侧检查器根 */
export function rightPanel(page: Page) {
  return page.locator('.studio-panel--right');
}

/** 专属属性分组（按 h4 标题） */
export function specificGroup(page: Page, title: string) {
  return rightPanel(page)
    .locator('.studio-group')
    .filter({ has: page.locator('h4.studio-group__title', { hasText: title }) });
}

/** 表格面板动作芯片 */
export function tablePanelAction(page: Page, label: string) {
  return rightPanel(page).locator('.studio-table-actions .studio-chip', { hasText: label });
}

/** 顶栏工具按钮（title 形如「表格 (B)」） */
export function toolbarTool(page: Page, name: string) {
  return page.locator(`button.studio-tool[title^="${name}"]`);
}

/**
 * 打开素材页签并把指定素材拖到画布中心偏右。
 * pragmatic-dnd 吃真实指针序列；失败时断言选中节点。20260922-chenweihua
 */
export async function dragMaterialToCanvas(page: Page, label: string, at = { x: 420, y: 280 }): Promise<void> {
  await materialsTab(page).click();
  const card = materialCard(page, label);
  await expect(card).toBeVisible({ timeout: 10000 });
  const viewport = canvasViewport(page);
  await expect(viewport).toBeVisible({ timeout: 10000 });
  await card.dragTo(viewport, { targetPosition: at });
  await expect(selectedNode(page)).toBeVisible({ timeout: 10000 });
}

/**
 * 顶栏切表格工具后点画布放置（不依赖素材拖拽）。20260922-chenweihua
 */
export async function placeTableOnCanvas(page: Page, at = { x: 360, y: 260 }): Promise<void> {
  await toolbarTool(page, '表格').click();
  await canvasViewport(page).click({ position: at });
  await expect(selectedNode(page).locator('.studio-node__table')).toBeVisible({ timeout: 10000 });
}

/** 右侧表格迷你格（按行列，0 起） */
export function tablePanelCell(page: Page, row: number, col: number) {
  return rightPanel(page).locator('.studio-table-grid tbody tr').nth(row).locator('td').nth(col);
}

/**
 * 画布拖列缝改列宽。返回拖前/拖后首列表头单元格宽度。20260922-chenweihua
 */
export async function dragTableColHandle(page: Page, deltaX = 48): Promise<{ before: number; after: number }> {
  const table = selectedNode(page);
  await expect(table.locator('.studio-node__col-handle').first()).toBeVisible({ timeout: 5000 });
  const firstCell = table.locator('.studio-node__table tr').first().locator('th, td').first();
  const beforeBox = await firstCell.boundingBox();
  if (!beforeBox) throw new Error('表格首格无包围盒');
  const handle = table.locator('.studio-node__col-handle').first();
  const box = await handle.boundingBox();
  if (!box) throw new Error('列宽手柄无包围盒');
  const x = box.x + box.width / 2;
  const y = box.y + Math.min(12, box.height / 2);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + deltaX, y, { steps: 8 });
  await page.mouse.up();
  const afterBox = await firstCell.boundingBox();
  if (!afterBox) throw new Error('拖列宽后首格无包围盒');
  return { before: beforeBox.width, after: afterBox.width };
}
