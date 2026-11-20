/**
 * FE8.2 —— 表单物理表「万行数据滚动 fps」实测
 *
 * 被测对象：src/views/FormCreate/data/index.vue + components/DataGrid.vue
 *           (NDataTable :remote + :virtual-scroll，未设 max-height)
 * 被测路由：/formcreate/data?formKey=fd_6（elegant-router 生成，见 src/router/elegant/routes.ts:1491）
 * 数据来源：真实 PostgreSQL 物理表 fe_frm_fd_6_v1 的 10000 行真实数据
 *          （dept_id=103，与 admin 同部门，能过数据权限）。
 *          各梯度所需行数一律由后端 /workflow/formdata/query/list 现取（pageSize=500 × n 页），
 *          不做任何伪造/填充。
 *
 * 🔴 踩坑记录（与 scripts/perf/fe43-sql-table-perf.mjs 同源）：
 *   1. 绝不用宽通配 page.route（如 '**\/studio/**'）整片拦 —— 会拦掉 SPA 导航 URL，
 *      页面根本起不来，所有测量都是 0（假通过）。本脚本只精确匹配后端端点
 *      /workflow/formdata/query/cross-version。
 *   2. 真正的滚动容器要先探测再滚：本脚本用 FIND_SCROLLER 报告候选容器，
 *      没有内部滚动容器时退化为整页滚动并如实标注。
 *   3. headless 默认被 vsync 锁 60fps ⇒ 空闲基线必须先测，否则 fps 数字不可读。
 *      本脚本同时记录 avgFrameMs / 超 32ms 帧数 / Long Task，这些不受限帧影响。
 *
 * 🔴 为什么需要 route 拦截（不说明则数字不可信）：
 *   (a) 页面默认 currentVersion=null ⇒ 走 /workflow/formdata/query/cross-version，
 *       而该接口对 fd_6 实测返回 rows=[]、total=0、partial=true（真实缺陷）。
 *       UI 上无法切到 v1：versionOptions 由「退役字段」反推，fd_6 退役字段为空
 *       ⇒ VersionSwitch 被 disabled。
 *   (b) 因此本脚本把该请求**真实转发**到后端 /workflow/formdata/query/list（versions=[1]）：
 *       route.fetch 真发请求、真后端返回，只是换了端点与补了 versions；
 *       数据 100% 来自真实库，没有一行是编的。
 *   (c) 梯度压测时再按需要把多个后端分页拼成 N 行返回（仍是真实行）。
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
const FORM_KEY = 'fd_6';
const PAGE_URL = `${BASE}/formcreate/data?formKey=${FORM_KEY}`;
/** 精确后端端点（不用通配前缀） */
const CROSS_FRAGMENT = '/workflow/formdata/query/cross-version';
const LIST_URL = `${BACKEND}/workflow/formdata/query/list`;
/** 后端 MAX_PAGE_SIZE=500 */
const BACKEND_PAGE = 500;

/** 梯度：数据量 → 看 DOM 行数与耗时怎么长 */
const GRADIENT = [200, 1000, 2000, 10000];

const log = (...a) => console.log('[fe8.2]', ...a);

// ============================================================
// 浏览器内测量函数
// ============================================================

const COUNT = () => {
  const grid = document.querySelector('.data-grid');
  if (!grid) return { error: 'no .data-grid' };
  const vl = grid.querySelector('.v-vl');
  const body = grid.querySelector('.n-data-table-base-table-body');
  return {
    domRows: grid.querySelectorAll('tbody tr').length,
    vlItems: vl ? vl.querySelectorAll('.v-vl-item').length : null,
    hasVl: !!vl,
    vlScrollHeight: vl ? vl.scrollHeight : null,
    vlClientHeight: vl ? vl.clientHeight : null,
    bodyScrollHeight: body ? body.scrollHeight : null,
    bodyClientHeight: body ? body.clientHeight : null,
    columnCount: grid.querySelectorAll('.n-data-table-thead th').length,
    paginationRendered: !!grid.querySelector('.n-pagination'),
    paginationText: grid.querySelector('.n-pagination')?.innerText?.replace(/\s+/g, ' ').trim() ?? null
  };
};

const FIND_SCROLLER = () => {
  const grid = document.querySelector('.data-grid');
  if (!grid) return { error: 'no .data-grid' };
  const cands = [];
  grid.querySelectorAll('*').forEach(el => {
    const over = el.scrollHeight - el.clientHeight;
    if (over > 8) cands.push({ cls: String(el.className).slice(0, 80), over, scrollHeight: el.scrollHeight, clientHeight: el.clientHeight });
  });
  const se = document.scrollingElement;
  return {
    innerCandidates: cands.slice(0, 6),
    innerScrollable: cands.length > 0,
    pageScrollablePx: se ? se.scrollHeight - se.clientHeight : 0
  };
};

/** 空闲 rAF 基线（不滚动）—— 判断 headless 是否本身限帧 */
const IDLE_FPS = n =>
  new Promise(resolve => {
    const frames = [];
    let last = performance.now();
    let i = 0;
    const tick = now => {
      frames.push(now - last);
      last = now;
      i += 1;
      if (i <= n) requestAnimationFrame(tick);
      else {
        const f = frames.slice(1);
        const avg = f.reduce((a, b) => a + b, 0) / f.length;
        resolve({ frames: f.length, avgFrameMs: +avg.toFixed(2), fps: +(1000 / avg).toFixed(1) });
      }
    };
    requestAnimationFrame(tick);
    setTimeout(() => resolve({ error: 'timeout' }), 60000);
  });

/** 挂 Long Task 观察器（渲染阻塞的直接证据，与是否限帧无关） */
const START_LONGTASK = () => {
  window.__lt = [];
  try {
    window.__ltObs = new PerformanceObserver(list => {
      list.getEntries().forEach(e => window.__lt.push(Math.round(e.duration)));
    });
    window.__ltObs.observe({ entryTypes: ['longtask'] });
    return true;
  } catch (e) {
    window.__ltSupported = false;
    return false;
  }
};
const STOP_LONGTASK = () => {
  try {
    window.__ltObs?.disconnect();
  } catch {
    /* ignore */
  }
  const l = window.__lt || [];
  if (!l.length) return { count: 0, maxMs: 0, sumMs: 0 };
  return {
    count: l.length,
    maxMs: Math.max(...l),
    sumMs: l.reduce((a, b) => a + b, 0),
    top5: [...l].sort((a, b) => b - a).slice(0, 5)
  };
};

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
  const pick = p => +sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))].toFixed(2);
  return {
    frames: f.length,
    avgFrameMs: +avg.toFixed(2),
    fps: +(1000 / avg).toFixed(1),
    p50FrameMs: pick(0.5),
    p95FrameMs: pick(0.95),
    worstFrameMs: +Math.max(...f).toFixed(2),
    framesOver16ms: f.filter(x => x > 16.7).length,
    framesOver32ms: f.filter(x => x > 32).length
  };
};

const UI_ERRORS = () => {
  const grab = sel =>
    [...new Set(Array.from(document.querySelectorAll(sel)).map(e => (e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 160)))].filter(Boolean);
  return { messages: grab('.n-message'), dialogs: grab('.n-dialog'), alerts: grab('.n-alert') };
};

const READ_TOP = () => Math.round(document.scrollingElement?.scrollTop ?? window.scrollY ?? 0);

// ============================================================
// 驱动
// ============================================================

async function login(page) {
  const res = await page.request.post(`${BACKEND}/auth/login`, {
    data: { username: PERF_USERNAME, password: PERF_PASSWORD, clientId: PERF_CLIENT_ID, grantType: 'password', tenantId: '000000' }
  });
  const body = await res.json();
  if (body.code !== 200) throw new Error('登录失败: ' + JSON.stringify(body).slice(0, 200));
  return body.data.access_token;
}

async function freshPage(ctx, token) {
  const page = await ctx.newPage();
  page.setDefaultTimeout(20000);
  await page.goto(PAGE_URL, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.evaluate(async t => {
    (await import('/src/store/modules/auth/shared.ts')).setToken(t);
  }, token);
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForSelector('.data-grid', { timeout: 60000 });
  await page.waitForTimeout(1500);
  return page;
}

/** 从真实后端取前 n 行（pageSize=500 分页拼装） */
async function fetchRealRows(page, token, n) {
  const rows = [];
  const t0 = Date.now();
  let total = null;
  for (let p = 1; rows.length < n; p += 1) {
    const r = await page.request.post(LIST_URL, {
      headers: { Authorization: `Bearer ${token}`, 'tenant-id': '000000', clientid: PERF_CLIENT_ID, 'content-type': 'application/json' },
      data: { formKey: FORM_KEY, versions: [1], pageNum: p, pageSize: Math.min(BACKEND_PAGE, n - rows.length) }
    });
    const b = await r.json();
    const got = b?.data?.rows ?? [];
    total = b?.data?.total ?? total;
    if (!got.length) break;
    rows.push(...got);
  }
  return { rows, serverTotal: total, fetchMs: Date.now() - t0 };
}

/**
 * 拦截 cross-version，用真实后端数据回放
 * @param page
 * @param big 给了就用这批真实行覆盖（梯度压测）；否则按前端 pageSize 真实转发 /query/list
 */
async function installProxy(page, token, big) {
  await page.route(
    url => url.href.includes(CROSS_FRAGMENT),
    async route => {
      if (big) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json;charset=UTF-8',
          body: JSON.stringify({ code: 200, msg: 'success', success: true, data: { rows: big.rows, total: big.rows.length, versionStats: [], partial: false } })
        });
        return;
      }
      const req = route.request();
      let payload = {};
      try {
        payload = JSON.parse(req.postData() || '{}');
      } catch {
        payload = {};
      }
      const resp = await route.fetch({
        url: LIST_URL,
        method: 'POST',
        headers: {
          ...req.headers(),
          authorization: `Bearer ${token}`,
          'tenant-id': '000000',
          clientid: PERF_CLIENT_ID,
          'content-type': 'application/json'
        },
        data: { formKey: FORM_KEY, versions: [1], pageNum: Number(payload.pageNum) || 1, pageSize: Number(payload.pageSize) || 20 }
      });
      await route.fulfill({ response: resp });
    }
  );
}

/** 点「查询」并测首屏（点击 → DOM 首行出现） */
async function clickSearchAndWait(page, budgetMs) {
  await page.evaluate(START_LONGTASK);
  const respPromise = page.waitForResponse(r => r.url().includes('formdata/query'), { timeout: budgetMs }).catch(() => null);
  const t0 = Date.now();
  // 🔴 noWaitAfter：实测在 1000 行场景里，点击后 Playwright 卡在
  //    "waiting for scheduled navigations to finish" 直到超时，
  //    而页面其实已经处理了点击。这里只关心查询是否已发出，不等导航。
  await page.locator('.form-data-page button:has-text("查询")').first().click({ timeout: 30000, noWaitAfter: true });
  const resp = await respPromise;
  const networkMs = resp ? Date.now() - t0 : null;
  let backendRows = null;
  let backendTotal = null;
  if (resp) {
    const b = await resp.json().catch(() => null);
    backendRows = b?.data?.rows?.length ?? null;
    backendTotal = b?.data?.total ?? null;
  }
  const appeared = await page
    .waitForFunction(() => document.querySelectorAll('.data-grid tbody tr').length > 0, { timeout: budgetMs, polling: 1000 })
    .then(() => true)
    .catch(() => false);
  const firstRowMs = Date.now() - t0;
  return { firstRowAppeared: appeared, clickToFirstRowMs: appeared ? firstRowMs : null, networkMs, httpStatus: resp ? resp.status() : null, backendRows, backendTotal, budgetMs };
}

/** 真实滚轮 + rAF 采样。innerSel 为空则滚整页 */
async function wheelFps(page, innerSel, durationMs) {
  const box = innerSel ? await page.locator(innerSel).first().boundingBox() : { x: 840, y: 520, width: 100, height: 100 };
  if (!box) return { error: `no box for ${innerSel}` };
  await page.mouse.move(box.x + Math.min(box.width / 2, 300), box.y + Math.min(box.height / 2, 150));
  await page.evaluate(START_SAMPLER);
  const t0 = Date.now();
  let dir = 1;
  let maxSeen = 0;
  let wheels = 0;
  while (Date.now() - t0 < durationMs) {
    await page.mouse.wheel(0, dir * 200);
    wheels += 1;
    const st = await page.evaluate(sel => {
      if (sel) {
        const el = document.querySelector(sel);
        return el ? { top: el.scrollTop, max: el.scrollHeight - el.clientHeight } : { top: 0, max: 0 };
      }
      const se = document.scrollingElement;
      return { top: se.scrollTop, max: se.scrollHeight - se.clientHeight };
    }, innerSel || null);
    maxSeen = Math.max(maxSeen, Math.abs(st.top));
    if (st.top >= st.max - 2 && st.max > 0) dir = -1;
    if (st.top <= 0) dir = 1;
  }
  const stats = await page.evaluate(STOP_SAMPLER);
  const sc = await page.evaluate(sel => {
    if (sel) {
      const el = document.querySelector(sel);
      return el ? { max: Math.round(el.scrollHeight - el.clientHeight), top: Math.round(el.scrollTop) } : null;
    }
    const se = document.scrollingElement;
    return { max: Math.round(se.scrollHeight - se.clientHeight), top: Math.round(se.scrollTop) };
  }, innerSel || null);
  return { ...stats, wheelEvents: wheels, durationMs: Date.now() - t0, maxScrollTopSeenPx: Math.round(maxSeen), scrollablePx: sc?.max ?? null, finalScrollTopPx: sc?.top ?? null, scroller: innerSel ?? 'window' };
}

// ============================================================
// 主流程
// ============================================================

async function main() {
  const out = { meta: {}, steps: {} };
  out.meta.startedAt = new Date().toLocaleString('zh-CN', { hour12: false });
  out.meta.pageUrl = PAGE_URL;
  out.meta.formKey = FORM_KEY;
  out.meta.dataSource = 'fe_frm_fd_6_v1（真实 PostgreSQL 物理表，10000 行，dept_id=103）';
  out.meta.viewport = { width: 1680, height: 1050 };
  out.meta.launchArgs = '(默认 headless，未解除帧率限制)';

  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1680, height: 1050 } });

  const token = await login(await ctx.newPage()).catch(async () => null);
  const tokenFinal = token ?? (await login(await ctx.newPage()));

  // ---------- 步骤 0：后端直连健康度 ----------
  const probe = await ctx.newPage();
  out.steps.backendDirect = {};
  for (const ps of [20, 100, 200, 500]) {
    const r = await probe.request.post(LIST_URL, {
      headers: { Authorization: `Bearer ${tokenFinal}`, 'tenant-id': '000000', clientid: PERF_CLIENT_ID, 'content-type': 'application/json' },
      data: { formKey: FORM_KEY, versions: [1], pageNum: 1, pageSize: ps }
    });
    const b = await r.json();
    out.steps.backendDirect[`pageSize${ps}`] = { httpStatus: r.status(), rowsReturned: b?.data?.rows?.length ?? null, total: b?.data?.total ?? null };
  }
  await probe.close();
  log('backendDirect', JSON.stringify(out.steps.backendDirect));

  // ---------- 步骤 1：默认路径（无任何拦截）如实记录 ----------
  {
    const page = await freshPage(ctx, tokenFinal);
    const errs = [];
    page.on('pageerror', e => errs.push(String(e?.message).slice(0, 160)));
    const s = await clickSearchAndWait(page, 30000);
    await page.waitForTimeout(1500);
    out.steps.s1DefaultPath = { ...s, dom: await page.evaluate(COUNT), scroller: await page.evaluate(FIND_SCROLLER), pageErrors: [...new Set(errs)] };
    log('S1 默认路径 rows=', out.steps.s1DefaultPath.dom.domRows, 'total=', out.steps.s1DefaultPath.backendTotal);
    await page.close();
  }

  // ---------- 步骤 2：单版本真实路径（pageSize=20 默认）----------
  {
    const page = await freshPage(ctx, tokenFinal);
    const errs = [];
    page.on('pageerror', e => errs.push(String(e?.message).slice(0, 160)));
    await installProxy(page, tokenFinal, null);
    const s = await clickSearchAndWait(page, 30000);
    await page.waitForTimeout(1500);
    const dom = await page.evaluate(COUNT);
    const sc = await page.evaluate(FIND_SCROLLER);
    out.steps.s2RealDefault20 = { ...s, dom, scroller: sc, longTask: await page.evaluate(STOP_LONGTASK), pageErrors: [...new Set(errs)] };
    out.steps.idleBaselineFps = await page.evaluate(IDLE_FPS, 90);
    log('S2 domRows=', dom.domRows, 'hasVl=', dom.hasVl, 'idle fps=', out.steps.idleBaselineFps.fps);

    // 翻页耗时（真实后端）
    out.steps.s2Paging = [];
    for (const n of [2, 3]) {
      const items = page.locator('.data-grid .n-pagination .n-pagination-item');
      const texts = (await items.allTextContents().catch(() => [])).map(t => t.trim());
      const idx = texts.indexOf(String(n));
      if (idx < 0) {
        out.steps.s2Paging.push({ target: n, error: 'pagination item not found', itemTexts: texts });
        continue;
      }
      const before = await page.locator('.data-grid tbody tr td').first().textContent().catch(() => null);
      const rp = page.waitForResponse(r => r.url().includes('formdata/query'), { timeout: 30000 }).catch(() => null);
      const t0 = Date.now();
      await items.nth(idx).click({ timeout: 20000 });
      const resp = await rp;
      const networkMs = resp ? Date.now() - t0 : null;
      await page.waitForTimeout(800);
      const after = await page.locator('.data-grid tbody tr td').first().textContent().catch(() => null);
      const b = resp ? await resp.json().catch(() => null) : null;
      out.steps.s2Paging.push({
        target: n,
        firstCellBefore: before?.trim() ?? null,
        firstCellAfter: after?.trim() ?? null,
        httpStatus: resp?.status() ?? null,
        backendRows: b?.data?.rows?.length ?? null,
        backendTotal: b?.data?.total ?? null,
        networkMs,
        settledMs: Date.now() - t0,
        domRows: (await page.evaluate(COUNT)).domRows
      });
      log(`  S2 翻页 → ${n}: ${networkMs}ms 网络 / ${out.steps.s2Paging.at(-1).settledMs}ms 落定`);
    }
    out.steps.s2UiErrors = await page.evaluate(UI_ERRORS);
    await page.close();
  }

  // ---------- 步骤 3：数据量梯度（200 → 10000），核心验收 ----------
  // 🔴 每个梯度用独立 page + 独立预算，单档卡住不影响其它档（万行档可能长时间占满主线程）
  out.steps.gradient = [];
  for (const n of GRADIENT) {
    const budget = n >= 10000 ? 300000 : 120000;
    const rec = { dataRows: n, budgetMs: budget };
    const page = await freshPage(ctx, tokenFinal).catch(e => null);
    if (!page) {
      rec.fatal = 'freshPage 失败';
      out.steps.gradient.push(rec);
      continue;
    }
    const errs = [];
    page.on('pageerror', e => errs.push(String(e?.message).slice(0, 160)));
    try {
      const big = await fetchRealRows(page, tokenFinal, n);
      rec.rowsFetchMs = big.fetchMs;
      rec.serverTotal = big.serverTotal;
      rec.actualRowsFetched = big.rows.length;
      await installProxy(page, tokenFinal, big);

      const run = async () => {
        const s = await clickSearchAndWait(page, budget);
        Object.assign(rec, s);
        await page.waitForTimeout(2000);
        rec.dom = await page.evaluate(COUNT);
        rec.scroller = await page.evaluate(FIND_SCROLLER);
        rec.longTask = await page.evaluate(STOP_LONGTASK);
        rec.virtualRatio = rec.dom?.domRows ? +((rec.dom.domRows / big.rows.length) * 100).toFixed(2) : null;
        const innerSel = rec.dom?.hasVl && rec.scroller?.innerScrollable ? '.data-grid .v-vl' : null;
        rec.scrollTarget = innerSel ?? 'window';
        if (rec.firstRowAppeared) {
          await page.evaluate(START_LONGTASK);
          rec.wheelFps = await wheelFps(page, innerSel, 3000);
          rec.longTaskWhileScroll = await page.evaluate(STOP_LONGTASK);
        } else {
          rec.wheelFps = { skipped: `首行未在 ${budget}ms 预算内出现，未做滚动采样` };
        }
      };
      const guard = new Promise((_, rej) => setTimeout(() => rej(new Error(`梯度 ${n} 超出 ${budget}ms 预算`)), budget + 60000));
      await Promise.race([run(), guard]);
    } catch (e) {
      rec.error = String(e.message || e).slice(0, 200);
    }
    rec.pageErrors = [...new Set(errs)].slice(0, 5);
    out.steps.gradient.push(rec);
    log(
      `梯度 ${n}: DOM ${rec.dom?.domRows ?? '-'} 行 (${rec.virtualRatio ?? '-'}%)，首行 ${rec.clickToFirstRowMs ?? '-'}ms，` +
        `LT max ${rec.longTask?.maxMs ?? '-'}ms，fps ${rec.wheelFps?.fps ?? '-'}`
    );
    await page.close().catch(() => {});
  }

  out.meta.finishedAt = new Date().toLocaleString('zh-CN', { hour12: false });
  writeFileSync(fileURLToPath(new URL('../../docs/.fe82-perf-raw.json', import.meta.url)), JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
  await browser.close();
}

main().catch(e => {
  console.error('[fe8.2] FAILED:', e.stack || e.message);
  process.exit(1);
});
