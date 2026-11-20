/**
 * FE4.3 —— SQL 工作台结果表格「万行」性能实测 / 分页器修复复测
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
 *
 * 🔴 20261013 修复后复测（commit ac316e07）：
 *   ResultTable.vue 原用 `pageRows.length > pageSize` 判渲染 ⇒ 恒为假 ⇒ 分页器永不渲染。
 *   修复后改用 utils/resultPaging.ts 的 analyzePage（判据＝「本页是否读满」）。
 *   本轮 run() 的主流程已改为验证这次修复：
 *     R1 万行结果集 → 分页器必须渲染 + 连续翻页 2/3/4/5 页，校验行号连续、DOM 行数恒定
 *     R2 10 行小结果集 → 分页器必须「不」渲染（否则就是新的死入口）
 */
import { chromium } from 'playwright';
import process from 'node:process';

// 20261115（审计 B3）：压测凭据只从环境变量读取，源码内不得留真实口令 / clientId。
const PERF_USERNAME = process.env.TEST_ADMIN_USERNAME;
const PERF_PASSWORD = process.env.TEST_ADMIN_PASSWORD;
const PERF_CLIENT_ID = process.env.TEST_CLIENT_ID;
if (!PERF_USERNAME || !PERF_PASSWORD || !PERF_CLIENT_ID) {
  throw new Error('[perf] 请先设置 TEST_ADMIN_USERNAME / TEST_ADMIN_PASSWORD / TEST_CLIENT_ID');
}
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const BASE = 'http://127.0.0.1:9527';
const BACKEND = 'http://127.0.0.1:8083';
const CONN_ID = '2109975688404418561';
const TEN_K_SQL = `SELECT generate_series(1,10000) AS id, md5(generate_series(1,10000)::text) AS hash_val, 'row-' || generate_series(1,10000) AS label, now() - (generate_series(1,10000) * interval '1 second') AS created_at`;
const TEN_ROW_SQL = `SELECT generate_series(1,10) AS id, md5(generate_series(1,10)::text) AS hash_val, 'row-' || generate_series(1,10) AS label`;
/** 恰好一页：后端能读完结果集 ⇒ total 精确、truncated=false ⇒ 前端走「服务端分页」分支 */
const EXACT_PAGE_SQL = `SELECT generate_series(1,50) AS id, md5(generate_series(1,50)::text) AS hash_val`;

const log = (...a) => console.log('[fe4.3]', ...a);
const out = { meta: {}, retest: {}, smallSet: {}, exactPage: {}, apiDirect: {}, notes: [] };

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

/** 抓取页面上「用户能看见」的错误提示（弹窗 / message / 错误 alert） */
const UI_ERRORS = () => {
  const grab = sel =>
    Array.from(document.querySelectorAll(sel))
      .map(e => (e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 120))
      .filter(Boolean);
  return {
    messages: [...new Set(grab('.n-message'))],
    dialogs: [...new Set(grab('.n-dialog'))],
    alerts: [...new Set(grab('.n-alert'))]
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

/** 启动一个 rAF 采样器 */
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
    data: { username: PERF_USERNAME, password: PERF_PASSWORD, clientId: PERF_CLIENT_ID, grantType: 'password', tenantId: '000000' }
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

async function typeSql(page, sql) {
  const cm = page.locator('.sql-execute .cm-content').last();
  await cm.waitFor({ timeout: 30000 });
  await cm.click();
  await page.keyboard.press('Control+A');
  await page.keyboard.press('Delete');
  await page.keyboard.insertText(sql);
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

/** 读一次「结果区首行首列」的文本（万行场景下即 generate_series 的 id） */
async function firstCell(page) {
  return (await page.locator('.result-card .n-data-table tbody tr td').first().textContent().catch(() => null))?.trim() ?? null;
}

/** 读取分页器快照：是否渲染、DOM 片段、页码按钮文案 */
async function paginationSnapshot(page) {
  const root = page.locator('.result-card .n-pagination');
  const count = await root.count();
  if (!count) {
    return {
      paginationRendered: false,
      paginationCount: 0,
      paginationText: null,
      paginationItemTexts: [],
      paginationHtml: null
    };
  }
  return {
    paginationRendered: true,
    paginationCount: count,
    paginationText: (await root.first().innerText().catch(() => null))?.replace(/\s+/g, ' ').trim() ?? null,
    paginationItemTexts: (await page.locator('.result-card .n-pagination .n-pagination-item').allTextContents()).map(t =>
      t.trim()
    ),
    paginationHtml: (await root.first().innerHTML().catch(() => null))?.slice(0, 300) ?? null
  };
}

/**
 * 点击分页器上指定页码，并测量全过程
 *
 * @param page Playwright page
 * @param n 目标页码
 * @param pageSize 当前每页行数（用于推导期望的首行 id）
 */
async function clickPageNumber(page, n, pageSize) {
  const items = page.locator('.result-card .n-pagination .n-pagination-item');
  const texts = (await items.allTextContents()).map(t => t.trim());
  const idx = texts.indexOf(String(n));
  if (idx < 0) return { target: n, error: 'pagination item not found', itemTexts: texts };

  // 复位滚动位置，保证每次读到的是本页第 1 行
  await page.evaluate(() => { const vl = document.querySelector('.result-card .v-vl'); if (vl) vl.scrollTop = 0; });
  await page.waitForTimeout(300);

  const before = await firstCell(page);
  const domBefore = (await page.evaluate(COUNT)).domRows;

  const t0 = Date.now();
  const respPromise = page
    .waitForResponse(r => r.url().includes('/database/sql/query/paged'), { timeout: 30000 })
    .catch(() => null);
  await items.nth(idx).click();
  const resp = await respPromise;
  const networkMs = resp ? Date.now() - t0 : null;
  const body = resp ? await resp.json().catch(() => null) : null;

  // 等 loading 结束
  await page.waitForFunction(() => !document.querySelector('.result-card .n-spin--show'), { timeout: 30000 }).catch(() => {});
  const settledMs = Date.now() - t0;
  await page.waitForTimeout(400);

  const after = await firstCell(page);
  const domAfter = (await page.evaluate(COUNT)).domRows;
  const uiErrors = await page.evaluate(UI_ERRORS);
  const expectedFirstCell = String((n - 1) * pageSize + 1);

  return {
    target: n,
    itemTexts: texts,
    firstCellBefore: before,
    firstCellAfter: after,
    expectedFirstCell,
    dataChanged: before !== after,
    rowNumberContinuous: after === expectedFirstCell,
    httpStatus: resp ? resp.status() : null,
    backendRows: body?.data?.rows?.length ?? null,
    backendTotal: body?.data?.total ?? null,
    backendElapsedMs: body?.data?.elapsedMs ?? null,
    networkMs,
    settledMs,
    domRowsBefore: domBefore,
    domRowsAfter: domAfter,
    uiErrors
  };
}

async function run() {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1680, height: 1050 } });
  const page = await ctx.newPage();

  const consoleErrors = [];
  const pageErrors = [];
  page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 160)); });
  page.on('pageerror', e => pageErrors.push(String(e && e.message).slice(0, 200)));

  const nav = await boot(page);
  out.meta.navToInteractiveMs = nav.navMs;
  out.meta.tokenLen = nav.tokenLen;
  out.meta.landedOn = page.url();
  out.meta.startedAt = new Date().toLocaleString('zh-CN', { hour12: false });
  log('page ready in', nav.navMs, 'ms');

  await page.waitForTimeout(2000);

  // ============ R1：万行结果集 —— 核心验收：分页器是否渲染 + 能否翻页 ============
  // 全程无任何 page.route 拦截，后端返回什么就是什么。
  await typeSql(page, TEN_K_SQL);

  const clickAt = Date.now();
  const firstRespPromise = page
    .waitForResponse(r => r.url().includes('/database/sql/query/paged'), { timeout: 60000 })
    .catch(() => null);
  await page.locator('.sql-execute button:has-text("执行")').first().click();
  const firstResp = await firstRespPromise;
  const firstBody = firstResp ? await firstResp.json().catch(() => null) : null;
  await page.waitForFunction(() => document.querySelectorAll('.result-card .n-data-table tbody tr').length > 0, {
    timeout: 60000
  });
  const rowsAt = Date.now();
  await page.waitForTimeout(1200);

  out.retest.firstQuery = {
    clickToFirstRowMs: rowsAt - clickAt,
    httpStatus: firstResp ? firstResp.status() : null,
    backendRows: firstBody?.data?.rows?.length ?? null,
    backendTotal: firstBody?.data?.total ?? null,
    backendTruncated: firstBody?.data?.truncated ?? null,
    backendElapsedMs: firstBody?.data?.elapsedMs ?? null
  };
  out.retest.domInitial = await page.evaluate(COUNT);
  out.retest.headerTags = await page.locator('.result-card .n-tag').allTextContents();
  Object.assign(out.retest, await paginationSnapshot(page));

  log('R1 paginationRendered =', out.retest.paginationRendered, '| items =', JSON.stringify(out.retest.paginationItemTexts));

  // 空闲基线：证明 headless 没有限帧，否则后续耗时数字不可信
  out.retest.idleBaselineFps = await page.evaluate(IDLE_FPS);

  // 连续翻页 2 → 3 → 4 → 5
  out.retest.pageChanges = [];
  for (const target of [2, 3, 4, 5]) {
    const step = await clickPageNumber(page, target, 50);
    out.retest.pageChanges.push(step);
    if (step.error) {
      log('翻到第', target, '页失败：', step.error);
      break;
    }
    log(
      `翻页 → ${target}: 首行 ${step.firstCellBefore} → ${step.firstCellAfter} (期望 ${step.expectedFirstCell})`,
      `网络 ${step.networkMs}ms / 落定 ${step.settledMs}ms / DOM ${step.domRowsAfter} 行`
    );
  }

  out.retest.domAfterPaging = await page.evaluate(COUNT);
  out.retest.uiErrorsAfterPaging = await page.evaluate(UI_ERRORS);

  // ============ R2：10 行小结果集 —— 分页器必须「不」渲染（否则是死入口） ============
  await typeSql(page, TEN_ROW_SQL);
  const smallRespPromise = page
    .waitForResponse(r => r.url().includes('/database/sql/query/paged'), { timeout: 60000 })
    .catch(() => null);
  await page.locator('.sql-execute button:has-text("执行")').first().click();
  const smallResp = await smallRespPromise;
  const smallBody = smallResp ? await smallResp.json().catch(() => null) : null;
  await page.waitForFunction(() => document.querySelectorAll('.result-card .n-data-table tbody tr').length > 0, {
    timeout: 60000
  });
  await page.waitForTimeout(1000);
  out.smallSet = {
    httpStatus: smallResp ? smallResp.status() : null,
    backendRows: smallBody?.data?.rows?.length ?? null,
    backendTotal: smallBody?.data?.total ?? null,
    backendTruncated: smallBody?.data?.truncated ?? null,
    headerTags: await page.locator('.result-card .n-tag').allTextContents(),
    domRows: (await page.evaluate(COUNT)).domRows
  };
  Object.assign(out.smallSet, await paginationSnapshot(page));
  log('R2 paginationRendered =', out.smallSet.paginationRendered, '(期望 false)');

  // ============ R3：恰好一页（truncated=false）—— 证明修复代码本身已生效 ============
  // 后端能读完整个结果集 ⇒ truncated=false ⇒ 前端走「服务端分页」分支
  // ⇒ analyzePage 判据是「本页是否读满」（rowCount >= pageSize），此时为真。
  await typeSql(page, EXACT_PAGE_SQL);
  const exactRespPromise = page
    .waitForResponse(r => r.url().includes('/database/sql/query/paged'), { timeout: 60000 })
    .catch(() => null);
  await page.locator('.sql-execute button:has-text("执行")').first().click();
  const exactResp = await exactRespPromise;
  const exactBody = exactResp ? await exactResp.json().catch(() => null) : null;
  await page.waitForFunction(() => document.querySelectorAll('.result-card .n-data-table tbody tr').length > 0, {
    timeout: 60000
  });
  await page.waitForTimeout(1000);
  out.exactPage = {
    httpStatus: exactResp ? exactResp.status() : null,
    backendRows: exactBody?.data?.rows?.length ?? null,
    backendTotal: exactBody?.data?.total ?? null,
    backendTruncated: exactBody?.data?.truncated ?? null,
    headerTags: await page.locator('.result-card .n-tag').allTextContents(),
    domRows: (await page.evaluate(COUNT)).domRows
  };
  Object.assign(out.exactPage, await paginationSnapshot(page));
  log('R3 paginationRendered =', out.exactPage.paginationRendered, '| items =', JSON.stringify(out.exactPage.paginationItemTexts));

  // 若渲染出来了，点一次第 2 页，验证「多给的探测入口」会不会自我收敛回真实末页
  if (out.exactPage.paginationRendered) {
    const step = await clickPageNumber(page, 2, 50);
    out.exactPage.pageChange = step;
    Object.assign(out.exactPage, await paginationSnapshot(page));
    log('R3 翻页 →', JSON.stringify({ before: step.firstCellBefore, after: step.firstCellAfter, ms: step.settledMs }));
  }
  out.exactPage.uiErrors = await page.evaluate(UI_ERRORS);

  // ============ 场景 C：后端直连（真实服务端口径，确认后端仍健康） ============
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

  out.meta.consoleErrorSample = [...new Set(consoleErrors)].slice(0, 6);
  out.meta.pageErrors = [...new Set(pageErrors)].slice(0, 6);
  out.notes.push('本轮主流程为 ac316e07 分页器修复的浏览器复测；R1 全程无 page.route 拦截');

  writeFileSync(fileURLToPath(new URL('../../docs/.fe43-perf-raw.json', import.meta.url)), JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
  await browser.close();
}

run().catch(e => {
  console.error('[fe4.3] FAILED:', e.message);
  writeFileSync(fileURLToPath(new URL('../../docs/.fe43-perf-raw.json', import.meta.url)), JSON.stringify({ ...out, fatal: e.message }, null, 2));
  process.exit(1);
});
