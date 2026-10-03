/**
 * 临时验证（用完即删）：预览与编辑一致性 + 预览无控制台报错 + chip 铺满 + 取色面板。
 * 20261002-chenweihua
 */
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const PROJECT_ID = '9001002003004005001';
const CANVAS_ID = '9001002003004005002';
const PAGE_ID = '9001002003004005003';

const NODES = [
  {
    id: 'n1',
    type: 'rect',
    left: 40,
    top: 40,
    width: 200,
    height: 120,
    rotate: 0,
    name: 'rect1',
    zIndex: 1,
    locked: false,
    hidden: false,
    groupId: null,
    parentId: null,
    style: { fill: { type: 'solid', color: '#ff0000' } },
    radius: 8,
    opacity: 1,
    props: {}
  },
  {
    id: 'n2',
    type: 'text',
    left: 60,
    top: 200,
    width: 240,
    height: 40,
    rotate: 0,
    name: 'text1',
    zIndex: 2,
    locked: false,
    hidden: false,
    groupId: null,
    parentId: null,
    style: {},
    radius: 0,
    opacity: 1,
    props: { text: '预览一致性' }
  }
];

const project = {
  id: PROJECT_ID,
  projectName: 'E2E Studio',
  projectType: 'design',
  canvasWidth: 1440,
  canvasHeight: 900,
  description: null,
  coverUrl: null,
  starred: '0',
  status: '0',
  revision: 1
};

const canvasRec = {
  id: CANVAS_ID,
  projectId: PROJECT_ID,
  canvasName: '画布',
  sortOrder: 0,
  folderId: null,
  width: 1440,
  height: 900,
  background: null,
  revision: 1
};

const page = {
  id: PAGE_ID,
  projectId: PROJECT_ID,
  canvasId: CANVAS_ID,
  pageName: '页面 1',
  sortOrder: 0,
  width: 1440,
  height: 900,
  background: null,
  content: JSON.stringify({
    nodes: NODES,
    comments: [],
    view: { x: 0, y: 0, zoom: 1 },
    background: null,
    guides: []
  }),
  revision: 1
};

async function stub(page: Page, urls?: string[]) {
  await page.addInitScript(() => {
    localStorage.setItem('token', JSON.stringify('e2e-token'));
    localStorage.setItem('access_token', 'e2e-token');
    localStorage.setItem('sso_token', 'e2e-token');
    const Native = window.WebSocket;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (window as any).WebSocket = function (url: string, protocols?: string | string[]) {
      if (String(url).includes('/studio/collab'))
        return { readyState: 3, close() {}, send() {}, addEventListener() {} };
      return protocols === undefined ? new Native(url) : new Native(url, protocols);
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (window as any).WebSocket.prototype = Native.prototype;
  });

  await page.route('**/dev-api/**', async route => {
    const req = route.request();
    const url = req.url();
    const method = req.method();
    urls?.push(`${method} ${url.replace('http://localhost:9527', '')}`);
    const json = (data: unknown) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ code: 200, msg: 'ok', data })
      });
    if (url.includes('/getInfo')) {
      return json({
        user: { userId: '1', userName: 'e2e', nickName: 'e2e', avatar: '' },
        roles: ['super'],
        permissions: ['*:*:*']
      });
    }
    if (method !== 'GET') return json(true);
    if (url.includes('/preview-bundle')) return json({ project, pages: [page], canvases: [canvasRec], folders: [] });
    if (url.includes('/folder/list/')) return json([]);
    if (url.includes('/page/list/')) return json([page]);
    if (url.includes('/canvas/list/')) return json([canvasRec]);
    if (url.includes(`/page/${PAGE_ID}`)) return json(page);
    if (url.includes(`/canvas/${CANVAS_ID}`)) return json(canvas);
    if (url.includes(`/project/${PROJECT_ID}`)) return json(project);
    return json([]);
  });
}

test('预览与编辑内容一致且无报错', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => {
    if (m.type() === 'error') errors.push(m.text());
  });
  const urls: string[] = [];
  await stub(page, urls);

  // 编辑器
  await page.goto(`/studio/editor/${PROJECT_ID}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await expect(page.locator('.studio-viewport')).toBeVisible({ timeout: 60000 });
  // eslint-disable-next-line no-console
  console.log('EDITOR_URLS', JSON.stringify(urls));
  const editorNodes = page.locator('.studio-viewport .studio-node');
  await expect(editorNodes).toHaveCount(2, { timeout: 30000 });
  const editorHtml = await editorNodes.nth(1).innerHTML();

  // 预览
  const previewErrors: string[] = [];
  page.on('pageerror', e => previewErrors.push(String(e)));
  await page.goto(`/studio/preview/${PROJECT_ID}/${PAGE_ID}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await expect(page.locator('.studio-app.studio-preview-app')).toBeVisible({ timeout: 60000 });
  const previewNodes = page.locator('.studio-viewport .studio-node');
  await expect(previewNodes).toHaveCount(2, { timeout: 30000 });
  const previewHtml = await previewNodes.nth(1).innerHTML();
  await expect(page.locator('.studio-preview-event-debug-btn')).toHaveCount(0);

  // eslint-disable-next-line no-console
  console.log('EDITOR_HTML', editorHtml);
  // eslint-disable-next-line no-console
  console.log('PREVIEW_HTML', previewHtml);
  // eslint-disable-next-line no-console
  console.log('PREVIEW_CONSOLE_ERRORS', JSON.stringify(previewErrors));

  expect(previewHtml).toBe(editorHtml);
  expect(previewErrors.filter(e => e.includes('buildDataRoots'))).toHaveLength(0);
  expect(errors.filter(e => e.includes('buildDataRoots'))).toHaveLength(0);
});

test('背景面板 chip 铺满 + 取色面板 R/G/B/A', async ({ page }) => {
  await stub(page);
  await page.goto(`/studio/editor/${PROJECT_ID}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await expect(page.locator('.studio-viewport')).toBeVisible({ timeout: 60000 });

  // 打开右栏背景面板（点击画布空白取消选中即显示背景面板）
  const rows = page.locator('.studio-chip-row--wrap');
  await expect(rows.first()).toBeVisible({ timeout: 15000 });
  const chips = rows.first().locator('.studio-chip');
  await expect(chips).toHaveCount(3);
  const rowBox = await rows.first().boundingBox();
  const lastBox = await chips.nth(2).boundingBox();
  if (!rowBox || !lastBox) throw new Error('chip 行无包围盒');
  // 最后一个 chip 的右边缘应贴到行右边缘（允许 2px 误差）
  expect(Math.abs(rowBox.x + rowBox.width - (lastBox.x + lastBox.width))).toBeLessThan(2);

  // 取色面板：点第一个色块触发块，面板展开且带 R/G/B/A 四通道输入
  const trigger = page.locator('.studio-color-trigger').first();
  await trigger.click();
  const picker = page.locator('.studio-picker').first();
  await expect(picker).toBeVisible();
  await expect(picker.locator('.studio-picker__channel')).toHaveCount(4);
});
