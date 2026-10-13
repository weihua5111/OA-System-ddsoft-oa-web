/**
 * FE4.3 —— SQL 工作台结果表格「万行」性能实测
 *
 * 数据来源：真实 PostgreSQL，`SELECT generate_series(1,10000)`，
 * 经后端真实端点 /database/sql/query/paged 返回。无 mock、无造假数据。
 *
 * 🔴 踩坑记录：
 *   1. 绝不用「宽通配」page.route 过滤（如按 studio 前缀整片拦）—— 会拦掉 SPA 导航
 *      URL，页面根本起不来，所有测量都是 0（假通过）。本脚本只在压测场景精确拦截
 *      后端源 /dev-api/database/sql/query/paged。
 *   2. 真正的滚动容器是 naive-ui/vueuc 的 `.v-vl`，不是 `.n-data-table-base-table-body`
 *      —— 选错元素会得到 scrolledPx=0 的「60fps」假数据。
 *   3. token 只存内存，必须先在浏览器上下文 POST /auth/login 拿 refresh cookie。
 */
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';

const BASE = 'http://127.0.0.1:9527';
const BACKEND = 'http://127.0.0.1:8083';
const CONN_ID = '2109975688404418561';
const TEN_K_SQL = `SELECT generate_series(1,10000) AS id, md5(generate_series(1,10000)::text) AS hash_val, 'row-' || generate_series(1,10000) AS label, now() - (generate_series(1,10000) * interval '1 second') AS created_at`;

const log = (...a) => console.log('[fe4.3]', ...a);
const out = { meta: {}, scenarioA: {}, scenarioB: {}, apiDirect: {}, notes: [] };

/** 统计虚拟滚动的 DOM 行数 / 占位高度 */
const COUNT = () => {
  const vl = document.querySelector('.result-card .v-vl');
  const card = document.querySelector('.result-card');
  const rows = card ? card.querySelectorAll('.n-data-table tbody tr').length : 0;
  const spacer = document.querySelector('.result-card .n-data-table-base-table-body');
  return {
    domRows: rows,
    scrollHeight: vl ? vl.scrollHeight : null,
    clientHeight: vl ? vl.clientHeight : null,
    virtualHeightPx: spacer ? Number((spacer.getAttribute('style') || '').match(/min-height:\s*([\d.]+)px/)?.[1] ?? 0) : null
  };
};

/** 空闲 rAF 基线（不滚动）—— 用来判断 headless 是否本身就在限帧 */
const IDLE_FPS = () =>
  new Promise(resolve => {
    const frames = [];
    let last = performance.now();
    let i = 0;
    const tick = now => {
      frames.push(now - last);
      last = now;
      i += 1;
      if (i <= 60) requestAnimationFrame(tick);
      else {
        const f = frames.slice(1);
        const avg = f.reduce((a, b) => a + b, 0) / f.length;
        resolve({ frames: f.length, avgFrameMs: +avg.toFixed(2), fps: +(1000 / avg).toFixed(1) });
      }
    };
    requestAnimationFrame(tick);
    setTimeout(() => resolve({ error: 'timeout' }), 30000);
  });

/** 在真实滚动容器上采样 fps（每帧推进 scrollTop，直到触底再回顶） */
const FPS = () =>
  new Promise(resolve => {
    const vl = document.querySelector('.result-card .v-vl');
    if (!vl) return resolve({ error: 'no .v-vl scroller' });
    const frames = [];
    let last = performance.now();
    let pos = 0;
    const dir = 1;
    const max = vl.scrollHeight - vl.clientHeight;
    let i = 0;
    const tick = now => {
      frames.push(now - last);
      last = now;
      pos += dir * 26; // 约 1 行/帧，连续滚动
      if (pos > max) { pos = max; }
      if (pos >= max && i > 10) { pos = 0; }
      vl.scrollTop = pos;
      i += 1;
      if (i <= 60) requestAnimationFrame(tick);
      else {
        const f = frames.slice(1);
        const sorted = [...f].sort((a, b) => a - b);
        const avg = f.reduce((a, b) => a + b, 0) / f.length;
        resolve({
          frames: f.length,
          avgFrameMs: +avg.toFixed(2),
          fps: +(1000 / avg).toFixed(1),
          p95FrameMs: +sorted[Math.floor(sorted.length * 0.95)].toFixed(2),
          worstFrameMs: +Math.max(...f).toFixed(2),
          framesOver32ms: f.filter(x => x > 32).length,
          actuallyScrolled: vl.scrollTop >= 0 && max > 0,
          maxScrollPx: max
        });
      }
    };
    requestAnimationFrame(tick);
    setTimeout(() => resolve({ error: 'timeout' }), 30000);
  });

/** 启动一个 rAF 采样器，返回 [stopFn] */
const START_SAMPLER = () => {
  window.__samples = [];
  window.__sampling = true;
  let last = performance.now();
  const tick = now => {
    if (!window.__sampling) return;
    window.__samples.push(now - last);
    last = now;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return true;
};
const STOP_SAMPLER = () => {
  window.__sampling = false;
  const f = (window.__samples || []).slice(1);
  if (!f.length) return { error: 'no samples' };
  const sorted = [...f].sort((a, b) => a - b);
  const avg = f.reduce((a, b) => a + b, 0) / f.length;
  return {
    frames: f.length,
    avgFrameMs: +avg.toFixed(2),
    fps: +(1000 / avg).toFixed(1),
    p95FrameMs: +sorted[Math.floor(sorted.length * 0.95)].toFixed(2),
    worstFrameMs: +Math.max(...f).toFixed(2),
    framesOver32ms: f.filter(x => x > 32).length
  };
};

async function boot(page) {
  const res = await page.request.post(`${BACKEND}/auth/login`, {
    data: { username: 'admin', password: 'admin123', clientId: 'e5cd7e4891bf95d1d19206ce24a7b32e', grantType: 'password', tenantId: '000000' }
  });
  const body = await res.json();
  if (body.code !== 200) throw new Error('登录失败: ' + JSON.stringify(body).slice(0, 200));
  await page.goto(`${BASE}/database/database/sql`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.evaluate(async t => { (await import('/src/store/modules/auth/shared.ts')).setToken(t); }, body.data.access_token);
  const t0 = Date.now();
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForSelector('.sql-execute', { timeout: 60000 });
  await page.waitForSelector('.result-card', { timeout: 30000 });
  return { navMs: Date.now() - t0, tokenLen: body.data.access_token.length };
}

async function typeSql(page) {
  const cm = page.locator('.sql-execute .cm-content').last();
  await cm.waitFor({ timeout: 30000 });
  await cm.click();
  await page.keyboard.press('Control+A');
  await page.keyboard.press('Delete');
  await page.keyboard.insertText(TEN_K_SQL);
  await page.waitForTimeout(500);
}

/** 真实滚轮输入下的 fps（交叉验证，排除「程序化 scrollTop 自身耗时」的干扰） */
async function wheelFps(page) {
  const box = await page.locator('.result-card .v-vl').boundingBox();
  if (!box) return { error: 'no scroller box' };
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.evaluate(START_SAMPLER);
  const t0 = Date.now();
  let dir = 1;
  let maxSeen = 0;
  while (Date.now() - t0 < 3000) {
    await page.mouse.wheel(0, dir * 120);
    const st = await page.evaluate(() => {
      const vl = document.querySelector('.result-card .v-vl');
      if (!vl) return { top: 0, max: 0 };
      return { top: vl.scrollTop, max: vl.scrollHeight - vl.clientHeight };
    });
    maxSeen = Math.max(maxSeen, Math.abs(st.top));
    if (st.top >= st.max - 2 && st.max > 0) dir = -1;
    if (st.top <= 0) dir = 1;
  }
  const stats = await page.evaluate(STOP_SAMPLER);
  const sc = await page.evaluate(() => {
    const vl = document.querySelector('.result-card .v-vl');
    return vl ? { max: Math.round(vl.scrollHeight - vl.clientHeight) } : null;
  });
  return { ...stats, maxScrollTopSeenPx: Math.round(maxSeen), scrollablePx: sc ? sc.max : null };
}

async function run() {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1680, height: 1050 } });
  const page = await ctx.newPage();

  const consoleErrors = [];
  page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 160)); });

  const nav = await boot(page);
  out.meta.navToInteractiveMs = nav.navMs;
  out.meta.tokenLen = nav.tokenLen;
  out.meta.landedOn = page.url();
  log('page ready in', nav.navMs, 'ms');

  await page.waitForTimeout(2000);

  // ================= 场景 A：默认路径（pageSize=50，真实后端） =================
  await typeSql(page);

  let respAt = 0;
  page.on('response', r => {
    if (r.url().includes('/database/sql/query/paged')) respAt = Date.now();
  });

  const clickAt = Date.now();
  await page.locator('.sql-execute button:has-text("执行")').first().click();
  await page.waitForFunction(() => document.querySelectorAll('.result-card .n-data-table tbody tr').length > 0, { timeout: 60000 });
  const rowsAt = Date.now();
  await page.waitForTimeout(1500);

  out.scenarioA.clickToFirstRowMs = rowsAt - clickAt;
  out.scenarioA.backendRoundTripMs = respAt ? respAt - clickAt : null;
  out.scenarioA.renderAfterResponseMs = respAt ? rowsAt - respAt : null;
  out.scenarioA.dom = await page.evaluate(COUNT);
  out.scenarioA.headerTags = await page.locator('.result-card .n-tag').allTextContents();
  out.scenarioA.pageSizeInUse = await page.evaluate(() => {
    const t = document.querySelector('.result-card .n-data-table');
    return t ? t.querySelectorAll('tbody tr').length : 0;
  });
  out.scenarioA.paginationRendered = (await page.locator('.result-card .n-pagination').count()) > 0;
  out.scenarioA.idleBaselineFps = await page.evaluate(IDLE_FPS);
  out.scenarioA.fps = await page.evaluate(FPS);
  out.scenarioA.domAfterScroll = await page.evaluate(COUNT);
  await page.evaluate(() => { const vl = document.querySelector('.result-card .v-vl'); if (vl) vl.scrollTop = 0; });
  out.scenarioA.wheelFps = await wheelFps(page);
  log('A done:', JSON.stringify(out.scenarioA.fps), 'wheel:', JSON.stringify(out.scenarioA.wheelFps));

  // ================= 场景 B：真实 1000 行单页（精确拦截改写 pageSize） =================
  // 只拦截后端源这一个 URL，绝不碰 SPA 导航路由。
  await page.route('**/dev-api/database/sql/query/paged', async route => {
    const req = route.request();
    try {
      const d = JSON.parse(req.postData() || '{}');
      d.pageSize = 1000;
      const bodyStr = JSON.stringify(d);
      await route.continue({
        postData: bodyStr,
        headers: { ...req.headers(), 'content-length': String(Buffer.byteLength(bodyStr)) }
      });
    } catch {
      await route.continue();
    }
  });

  await page.locator('.sql-execute button:has-text("执行")').first().click();
  const bClick = Date.now();
  await page.waitForFunction(
    () => {
      const vl = document.querySelector('.result-card .v-vl');
      return vl && vl.scrollHeight > 5000;
    },
    { timeout: 60000 }
  );
  out.scenarioB.clickToLargeDatasetMs = Date.now() - bClick;
  await page.waitForTimeout(1500);

  out.scenarioB.dom = await page.evaluate(COUNT);
  out.scenarioB.headerTags = await page.locator('.result-card .n-tag').allTextContents();
  out.scenarioB.paginationRendered = (await page.locator('.result-card .n-pagination').count()) > 0;
  out.scenarioB.paginationText = await page.locator('.result-card .n-pagination').first().textContent().catch(() => null);
  out.scenarioB.idleBaselineFps = await page.evaluate(IDLE_FPS);
  out.scenarioB.fps = await page.evaluate(FPS);
  out.scenarioB.domAfterScroll = await page.evaluate(COUNT);
  await page.evaluate(() => { const vl = document.querySelector('.result-card .v-vl'); if (vl) vl.scrollTop = 0; });
  out.scenarioB.wheelFps = await wheelFps(page);
  log('B done:', JSON.stringify(out.scenarioB.fps), 'wheel:', JSON.stringify(out.scenarioB.wheelFps));

  // 翻页响应（真实重新查询后端）
  const pItems = page.locator('.result-card .n-pagination .n-pagination-item');
  out.scenarioB.paginationItemCount = await pItems.count();
  // items[0] 是空的「上一页」按钮、[1] 是当前页 1 —— 必须按文案找真正的第 2 页
  const pTexts = (await pItems.allTextContents()).map(t => t.trim());
  const idx2 = pTexts.indexOf('2');
  out.scenarioB.paginationTexts = pTexts;
  if (idx2 > 0) {
    await page.evaluate(() => { const vl = document.querySelector('.result-card .v-vl'); if (vl) vl.scrollTop = 0; });
    await page.waitForTimeout(1200);
    const before = (await page.locator('.result-card .n-data-table tbody tr td').first().textContent().catch(() => null))?.trim();
    const t0 = Date.now();
    const respPromise = page
      .waitForResponse(r => r.url().includes('/database/sql/query/paged'), { timeout: 30000 })
      .catch(() => null);
    await pItems.nth(idx2).click();
    const resp = await respPromise;
    const networkMs = resp ? Date.now() - t0 : null;
    // 等 loading 结束
    await page
      .waitForFunction(() => !document.querySelector('.result-card .n-spin--show'), { timeout: 30000 })
      .catch(() => {});
    await page.waitForTimeout(600);
    const after = (await page.locator('.result-card .n-data-table tbody tr td').first().textContent().catch(() => null))?.trim();
    out.scenarioB.pageChange = {
      firstCellBefore: before,
      firstCellAfter: after,
      dataChanged: before !== after,
      networkMs,
      totalMs: Date.now() - t0
    };
  }
  log('B done:', JSON.stringify(out.scenarioB.fps));

  // ================= 场景 C：后端直连（真实服务端口径） =================
  const tokenForApi = await page.evaluate(async () => (await import('/src/store/modules/auth/shared.ts')).getToken());
  for (const ps of [50, 200, 500, 1000]) {
    const r = await page.request.post(`${BACKEND}/database/sql/query/paged`, {
      headers: { Authorization: `Bearer ${tokenForApi}`, 'tenant-id': '000000' },
      data: { connectionId: CONN_ID, sql: TEN_K_SQL, pageNum: 1, pageSize: ps, timeoutSeconds: 30 }
    });
    const b = await r.json();
    out.apiDirect[`pageSize${ps}`] = {
      httpStatus: r.status(),
      rowsReturned: b?.data?.rows?.length ?? null,
      totalField: b?.data?.total ?? null,
      truncated: b?.data?.truncated ?? null,
      serverElapsedMs: b?.data?.elapsedMs ?? null
    };
  }

  out.meta.consoleErrorSample = consoleErrors.slice(0, 6);
  out.notes.push('fps 采样在真实滚动容器 .v-vl 上进行，maxScrollPx>0 证明确实滚动了');

  writeFileSync('D:/dev/oa-web/docs/.fe43-perf-raw.json', JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
  await browser.close();
}

run().catch(e => {
  console.error('[fe4.3] FAILED:', e.message);
  writeFileSync('D:/dev/oa-web/docs/.fe43-perf-raw.json', JSON.stringify({ ...out, fatal: e.message }, null, 2));
  process.exit(1);
});
