/**
 * Studio 渲染层性能基线：加载 / 交互 / 保存三段（测量工具，非门禁用例）。
 *
 * 20261006-chenweihua
 * 为什么是独立脚本而不是 e2e 用例：9527 无会话会跳登录页（含验证码），会话令牌还会被
 * 后端轮换，"抓 storageState → 交给用例复用" 实测不可靠。这里用持久化浏览器配置，
 * 登录与测量在同一进程内完成，之后重跑直接命中已登录的配置目录。
 *
 * 采集全部在页面外注入，产品代码零改动：
 *   帧间隔 / 长任务 / 世界子树 DOM 变更 / 上行写请求。
 * 用法：
 *   node tests/e2e/studio-perf-baseline.mjs           # 默认 5,300,2000 三档
 *   STUDIO_PERF_NODES=300 node tests/e2e/studio-perf-baseline.mjs
 * 输出：每档一行 `PERF_BASELINE {...}`，以及 `PERF_DONE` 收尾标记。
 *
 * 口径边界（实测后写下，避免下游误用）：
 *   1. DOM 变更数只能反映「真写进 DOM 的改动」。重渲染后输出值没变时 Vue 不会动 DOM，
 *      所以本表不能直接当「组件重渲染次数」用。
 *   2. CPU 采样只覆盖 JS：2000 节点拖拽的 dragProfile 里 (idle)+(program) 占八成以上、
 *      无业务函数进前五，说明那几秒阻塞不在 JS 逻辑，而在样式/布局/重绘，JS profiler 归因不到。
 *   3. 方向键微移探针已删：canvas 上的合成点击选不中节点（节点不经 DOM 命中测试），
 *      按键也就无从生效，留着只会出来一串 0。
 *   4. 规模档位靠 mock 注入，帧率会受同机并行负载影响；字节数与请求条数是确定量。
 */

import { chromium } from '@playwright/test';

const PROFILE_DIR = 'C:/Users/45113/AppData/Local/Temp/studio-perf-profile';
const PROJECT_ID = '9001002003004005001';
const CANVAS_ID = '9001002003004005002';
const PAGE_ID = '9001002003004005003';
const BASE = 'http://localhost:9527';
const NODE_COUNTS = (process.env.STUDIO_PERF_NODES ?? '5,300,2000')
  .split(',')
  .map(item => Number(item.trim()))
  .filter(item => Number.isFinite(item) && item > 0);

/** 帧间隔上限：超过视为切后台/长空转，不入统计（与 core/perfMonitor 同口径） */
const FRAME_DT_CAP_MS = 250;

/** 真实页面里的三类节点：矩形 / 便签 / 按钮（模板取自 studio_page 2100402580249108483） */
const TEMPLATES = [
  {
    type: 'rect',
    width: 336,
    height: 108,
    rotate: 0,
    name: '矩形',
    locked: false,
    hidden: false,
    groupId: null,
    parentId: null,
    style: { fill: { type: 'solid', color: '#cea1a1', opacity: 0.2 }, stroke: { color: '#22252a', width: 0 } },
    radius: 0,
    opacity: 0.5,
    props: { text: '基线矩形' },
    transformOriginX: 0.5,
    transformOriginY: 0.5
  },
  {
    type: 'sticky',
    width: 160,
    height: 160,
    rotate: 0,
    name: '便签',
    locked: false,
    hidden: false,
    groupId: null,
    parentId: null,
    style: {
      fill: { type: 'solid', color: '#f76464', opacity: 1 },
      color: '#111827',
      fontSize: 12,
      textAlign: 'center'
    },
    radius: 0,
    opacity: 1,
    props: { text: '基线便签' }
  },
  {
    type: 'button',
    width: 120,
    height: 36,
    rotate: 0,
    name: '确定',
    locked: false,
    hidden: false,
    groupId: null,
    parentId: null,
    style: { fill: { type: 'solid', color: '#2b7fff', opacity: 1 }, color: '#ffffff', fontSize: 14 },
    radius: 6,
    opacity: 1,
    props: { text: '确定' }
  }
];

/** 网格铺开：步长大于最大节点尺寸，避免上层节点盖住下层导致手势落到别的节点上 */
function buildNodes(count) {
  const nodes = [];
  const columns = Math.max(1, Math.ceil(Math.sqrt(count)));
  for (let i = 0; i < count; i += 1) {
    const template = TEMPLATES[i % TEMPLATES.length];
    nodes.push({
      ...template,
      id: `${template.type}_perf_${i}`,
      left: 40 + (i % columns) * 380,
      top: 40 + Math.floor(i / columns) * 220,
      zIndex: i
    });
  }
  return nodes;
}

function ok(data) {
  return { code: 200, msg: 'ok', data };
}

function projectRecord() {
  return {
    id: PROJECT_ID,
    projectName: 'E2E Studio',
    projectType: 'design',
    canvasWidth: 1440,
    canvasHeight: 900,
    coverUrl: null,
    starred: '0',
    status: '0',
    revision: 1,
    createBy: 'perf',
    createTime: '2026-09-18 00:00:00',
    updateBy: 'perf',
    updateTime: '2026-09-18 00:00:00'
  };
}

function canvasRecord() {
  return { id: CANVAS_ID, projectId: PROJECT_ID, canvasName: '画布', sortOrder: 0, width: 1440, height: 900 };
}

function pageRecord(nodes) {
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
      nodes,
      comments: [],
      view: { x: 0, y: 0, zoom: 1 },
      background: null,
      guides: []
    }),
    revision: 1
  };
}

/** 拦截 Studio HTTP：测量跑在固定文档上，不受真实项目内容变化影响 */
async function mockStudioApis(page, nodes) {
  // 阻断协作 WS：否则房间回放会叠到 mock 文档上。20260922-chenweihua
  await page.addInitScript(() => {
    const Native = window.WebSocket;
    window.WebSocket = function (url, protocols) {
      if (String(url).includes('/studio/collab')) {
        return {
          readyState: 3,
          close() {},
          send() {},
          addEventListener() {},
          removeEventListener() {},
          dispatchEvent() {
            return false;
          }
        };
      }
      return protocols === undefined ? new Native(url) : new Native(url, protocols);
    };
    window.WebSocket.prototype = Native.prototype;
  });

  await page.route('**/dev-api/studio/**', async route => {
    const request = route.request();
    const url = request.url();
    const method = request.method();
    const json = body => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });

    if (method !== 'GET') return json(ok(true));
    if (url.includes('/page/list/')) return json(ok([pageRecord(nodes)]));
    if (url.includes('/page/')) return json(ok(pageRecord(nodes)));
    if (url.includes('/canvas/list/')) return json(ok([canvasRecord()]));
    if (url.includes('/canvas/')) return json(ok(canvasRecord()));
    if (url.includes('/folder/list/')) return json(ok([]));
    if (url.includes('/project/')) return json(ok(projectRecord()));
    return json(ok(null));
  });
}

/** 页面内采集器：帧间隔 + 长任务；随每张新页重置 */
const PROBE_SCRIPT = () => {
  const probe = { t0: performance.now(), frames: [], longs: [], muts: [], marks: {} };
  window.__sPerf = probe;
  let last = 0;
  const tick = t => {
    if (last > 0) probe.frames.push({ t, dt: t - last });
    last = t;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  try {
    new PerformanceObserver(list => {
      for (const entry of list.getEntries()) probe.longs.push({ t: entry.startTime, dt: entry.duration });
    }).observe({ entryTypes: ['longtask'] });
  } catch {
    // 无 longtask 支持：长任务维度留空，其余维度不受影响
  }
};

async function mark(page, name) {
  return page.evaluate(label => {
    const at = performance.now();
    window.__sPerf.marks[label] = at;
    return at;
  }, name);
}

async function attachMutationCounter(page) {
  await page.evaluate(() => {
    const probe = window.__sPerf;
    const root = document.querySelector('.studio-world');
    if (!root) return;
    new MutationObserver(records => {
      let style = 0;
      let child = 0;
      const ids = new Set();
      for (const record of records) {
        if (record.type === 'attributes') style += 1;
        else child += 1;
        const target = record.target;
        const element = target.nodeType === 1 ? target : target.parentElement;
        const id = element?.closest?.('[data-node-id]')?.getAttribute('data-node-id');
        if (id) ids.add(id);
      }
      probe.muts.push({ t: performance.now(), style, child, ids: ids.size });
    }).observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['style', 'class'] });
  });
}

/** 视口内挑一个完整可见的节点（后挂载的在上层）；节点类手势必须先于平移缩放 */
async function pickNodeInViewport(page) {
  return page.evaluate(() => {
    const host = document.querySelector('.studio-viewport');
    if (!host) return null;
    const view = host.getBoundingClientRect();
    const margin = 40;
    const list = Array.from(document.querySelectorAll('.studio-node'));
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const box = list[i].getBoundingClientRect();
      const x = box.left + box.width / 2;
      const y = box.top + box.height / 2;
      const inside =
        x > view.left + margin && x < view.right - margin && y > view.top + margin && y < view.bottom - margin;
      if (!inside || box.width < 8 || box.height < 8) continue;
      const id = list[i].getAttribute('data-node-id');
      if (id) return { id, x, y };
    }
    return null;
  });
}

async function nodeBoxById(page, id) {
  return page.evaluate(nodeId => {
    const el = document.querySelector(`.studio-node[data-node-id="${nodeId}"]`);
    if (!el) return null;
    const box = el.getBoundingClientRect();
    return { x: box.x, y: box.y, width: box.width, height: box.height };
  }, id);
}

async function worldTransform(page) {
  return page.locator('.studio-world').evaluate(el => el.style.transform);
}

async function zoomReading(page) {
  return page.locator('.studio-statusbar').getByLabel('缩放百分比').first().inputValue();
}

function percentile(sorted, ratio) {
  if (sorted.length === 0) return 0;
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * ratio))];
}

function round(value, digits = 2) {
  const power = 10 ** digits;
  return Math.round(value * power) / power;
}

/** 窗口内的帧分布 / 长任务 / DOM 变更统计 */
function windowStats(probe, from, to) {
  const dts = probe.frames
    .filter(item => item.t >= from && item.t <= to && item.dt > 0 && item.dt <= FRAME_DT_CAP_MS)
    .map(item => item.dt)
    .sort((a, b) => a - b);
  const longs = probe.longs.filter(item => item.t >= from && item.t <= to);
  const muts = probe.muts.filter(item => item.t >= from && item.t <= to);
  const p50 = percentile(dts, 0.5);
  return {
    windowMs: round(to - from),
    frames: dts.length,
    fps: p50 > 0 ? round(1000 / p50, 1) : 0,
    p50: round(p50),
    p95: round(percentile(dts, 0.95)),
    max: round(dts.length ? dts[dts.length - 1] : 0),
    longTasks: longs.length,
    longTaskMs: round(longs.reduce((sum, item) => sum + item.dt, 0)),
    mutBatches: muts.length,
    mutStyle: muts.reduce((sum, item) => sum + item.style, 0),
    mutChild: muts.reduce((sum, item) => sum + item.child, 0),
    mutNodes: muts.reduce((sum, item) => sum + item.ids, 0)
  };
}

function writeStats(writes, fromWall, toWall) {
  const hit = writes.filter(item => item.t >= fromWall && item.t <= toWall);
  return {
    count: hit.length,
    bytes: hit.reduce((sum, item) => sum + item.bytes, 0),
    endpoints: [...new Set(hit.map(item => `${item.method} ${item.path}`))]
  };
}

/** 等到写请求安静下来：近 quietMs 无新写视为落库结束 */
async function waitWritesSettle(writes, quietMs = 900, maxMs = 20000) {
  const started = Date.now();
  const deadline = started + maxMs;
  let quietStart = Date.now();
  let seen = writes.length;
  while (Date.now() < deadline) {
    await new Promise(resolve => setTimeout(resolve, 100));
    if (writes.length !== seen) {
      seen = writes.length;
      quietStart = Date.now();
    }
    if (Date.now() - quietStart >= quietMs) return Date.now() - started;
  }
  return Date.now() - started;
}

/**
 * CDP 采样归因：把 CPU 时间落到函数名下。
 * 采样间隔按 ≈1ms 生效（Chrome 不理会更小的间隔值；旧稿按 0.2ms 换算导致量级低估 5 倍），
 * 所以 hitCount × 1ms 才是估算耗时；相对排序与占比不受影响。20261006-chenweihua
 */
async function startProfile(page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 1000 });
  await cdp.send('Profiler.start');
  return cdp;
}

/** 按函数 + 文件汇总，取前 10；空 profile（跨导航等异常）返回空表，不让测量中断 */
function topFunctions(data) {
  const hits = new Map();
  for (const node of data.nodes) {
    const name = node.callFrame.functionName || '(anonymous)';
    const file = (node.callFrame.url || '').split('/').slice(-2).join('/');
    const key = `${name} @ ${file}`;
    hits.set(key, (hits.get(key) ?? 0) + node.hitCount);
  }
  const total = [...hits.values()].reduce((sum, value) => sum + value, 0);
  return [...hits.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([key, hit]) => ({ key, ms: round(hit), pct: total ? round((hit / total) * 100, 1) : 0 }));
}

async function stopProfile(cdp) {
  try {
    const { profile: data } = await cdp.send('Profiler.stop');
    return topFunctions(data);
  } catch {
    return [];
  } finally {
    await cdp.detach();
  }
}

async function profile(page, action) {
  const cdp = await startProfile(page);
  await action();
  return stopProfile(cdp);
}

/**
 * CDP 累加计数器：把墙上时间拆成脚本 / 样式 / 布局 / 任务，补上「采样只看得到 JS」的盲区。
 * 值是进程启动以来的秒累加量，取前后差；TaskDuration 兜住脚本、样式、布局之外的部分。
 * 20261006-chenweihua
 */
async function counters(page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  return {
    snap: async () => {
      const { metrics } = await cdp.send('Performance.getMetrics');
      const at = name => metrics.find(item => item.name === name)?.value ?? 0;
      return {
        task: at('TaskDuration'),
        script: at('ScriptDuration'),
        style: at('RecalcStyleDuration'),
        layout: at('LayoutDuration'),
        recalc: at('RecalcStyleCount'),
        layouts: at('LayoutCount'),
        nodes: at('Nodes')
      };
    },
    close: () => cdp.detach()
  };
}

/** 计数器差分，秒 → 毫秒 */
function counterDelta(before, after) {
  const gap = (a, b) => round((b - a) * 1000);
  return {
    taskMs: gap(before.task, after.task),
    scriptMs: gap(before.script, after.script),
    styleMs: gap(before.style, after.style),
    layoutMs: gap(before.layout, after.layout),
    recalc: Math.round(after.recalc - before.recalc),
    layouts: Math.round(after.layouts - before.layouts),
    nodes: Math.round(after.nodes - before.nodes)
  };
}

/** 单档规模测量 */
async function measure(context, count) {
  const page = await context.newPage();
  const writes = [];
  page.on('request', request => {
    const path = new URL(request.url()).pathname;
    if (!path.includes('/studio/')) return;
    const method = request.method();
    if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return;
    writes.push({ path, method, bytes: (request.postData() ?? '').length, t: Date.now() });
  });

  await mockStudioApis(page, buildNodes(count));
  // 计数器与采样器都在导航前建好：脚本模块的求值发生在 DOMContentLoaded 之前，晚了就只能看到后半段
  const perf = await counters(page);
  const loadProfiler = await startProfile(page);
  const loadBefore = await perf.snap();
  const loadWallStart = Date.now();
  await page.goto(`${BASE}/studio/editor/${PROJECT_ID}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.locator('.studio-app').waitFor({ state: 'visible', timeout: 90000 });
  await page.locator('.studio-statusbar').waitFor({ state: 'visible', timeout: 30000 });
  const viewport = page.locator('.studio-viewport');
  const nodes = viewport.locator('.studio-node');
  await nodes.first().waitFor({ state: 'attached', timeout: 60000 });
  const loadWallEnd = Date.now();
  const loadReady = await mark(page, 'loadReady');
  const loadAfter = await perf.snap();
  const loadProfile = await stopProfile(loadProfiler);
  await attachMutationCounter(page);
  // DOM 组成：载入窗口的样式/布局成本直接跟节点数挂钩，先量清是哪一块撑起来的
  const dom = await page.evaluate(() => {
    const layout = document.querySelector('.studio-layer-tree');
    const firstRow = document.querySelector('.studio-layer-tree__row');
    return {
      total: document.querySelectorAll('*').length,
      layerTree: layout ? layout.querySelectorAll('*').length : 0,
      layerRows: document.querySelectorAll('.studio-layer-tree__row').length,
      perRow: firstRow ? firstRow.querySelectorAll('*').length + 1 : 0,
      canvasNodes: document.querySelectorAll('.studio-node').length,
      // 建了 DOM 不等于参与样式/布局：隐藏面板（display:none 子树）不进样式计算。
      // offsetParent 不为空即「有布局盒」，用它把「DOM 规模」与「真正花钱的规模」分开。
      laidOut: [...document.querySelectorAll('*')].filter(el => el.offsetParent !== null).length,
      layerTreeRect: (() => {
        const el = document.querySelector('.studio-layer-tree');
        if (!el) return null;
        const rect = el.getBoundingClientRect();
        return { w: Math.round(rect.width), h: Math.round(rect.height) };
      })(),
      navRect: (() => {
        const el = document.querySelector('.studio-nav');
        if (!el) return null;
        const rect = el.getBoundingClientRect();
        return { w: Math.round(rect.width), h: Math.round(rect.height) };
      })(),
      // 图标类上按钮后必须仍是 28×28 的点击区 + 16px 图标（见 studio.css 的钉死规则）
      // 隐藏面板里的元素没有布局盒，rect 恒为 0；校验尺寸要看计算样式（它不受布局影响）
      opsBtn: (() => {
        const btn = document.querySelector('.studio-layer-tree__ops .studio-icon-btn');
        if (!btn) return null;
        const style = getComputedStyle(btn);
        return {
          w: style.width,
          h: style.height,
          bg: style.backgroundSize,
          maskSize: style.maskSize,
          drawn: style.backgroundImage !== 'none' ? 'background' : style.maskImage !== 'none' ? 'mask' : 'none'
        };
      })()
    };
  });

  // 静置 1.2s 再开始交互：真实用户不会在 ready 后 0.5s 内就点中节点；这段静置也让画布的空闲预热
  // （400ms 静默 + idle）有机会跑完，否则量到的是「预热还没轮到就被点了」。20261006-chenweihua
  await page.waitForTimeout(1200);

  const renderedNodes = await nodes.count();
  const viewportBox = await viewport.boundingBox();
  if (!viewportBox) throw new Error('视口未就绪，无法测量交互');
  const centerX = viewportBox.x + viewportBox.width / 2;
  const centerY = viewportBox.y + viewportBox.height / 2;

  // ---- 交互相 1：单节点拖动（改一个节点的几何）----
  const picked = await pickNodeInViewport(page);
  const dragCountersBefore = await perf.snap();
  await mark(page, 'nodeDragStart');
  const dragWallStart = Date.now();
  const dragId = picked?.id ?? null;
  const dragBefore = picked ? await nodeBoxById(page, picked.id) : null;
  let dragAfter = null;
  // 首次交互动不动就要几百毫秒的冷启动（首次悬停量测 / 首次选中 / 首次提交），单独拿一份采样归因
  const coldProfiler = await startProfile(page);
  if (picked) {
    await page.mouse.move(picked.x, picked.y);
    await page.mouse.down();
    await page.mouse.move(picked.x + 200, picked.y + 120, { steps: 60 });
    await page.mouse.up();
    dragAfter = await nodeBoxById(page, picked.id);
  }
  const dragColdProfile = await stopProfile(coldProfiler);
  const dragWallEnd = Date.now();
  const dragCountersAfter = await perf.snap();
  await mark(page, 'nodeDragEnd');
  const dragProfile = await profile(page, async () => {
    if (!picked) return;
    await page.mouse.move(picked.x, picked.y);
    await page.mouse.down();
    await page.mouse.move(picked.x + 120, picked.y + 80, { steps: 30 });
    await page.mouse.up();
  });

  // ---- 交互相 2：中键平移 ----
  const panWallStart = Date.now();
  const panBefore = await worldTransform(page);
  await mark(page, 'panStart');
  await page.mouse.move(centerX, centerY);
  await page.mouse.down({ button: 'middle' });
  await page.mouse.move(centerX + 360, centerY + 240, { steps: 60 });
  await page.mouse.up({ button: 'middle' });
  await mark(page, 'panEnd');
  const panAfter = await worldTransform(page);
  const panWallEnd = Date.now();

  // ---- 交互相 4：Ctrl+滚轮缩放（每帧一次 apply → persistView）----
  const zoomBefore = await zoomReading(page);
  await mark(page, 'zoomStart');
  const zoomWallStart = Date.now();
  await page.evaluate(async () => {
    const host = document.querySelector('.studio-viewport');
    if (!host) return;
    const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
    // 6 个刻度：约 100% → 300%，接近真实用户的缩放幅度
    for (let i = 0; i < 6; i += 1) {
      host.dispatchEvent(
        new WheelEvent('wheel', {
          deltaY: -120,
          deltaX: 0,
          ctrlKey: true,
          clientX: window.innerWidth / 2,
          clientY: window.innerHeight / 2,
          bubbles: true,
          cancelable: true
        })
      );
      await frame();
    }
  });
  const zoomWallEnd = Date.now();
  const zoomAfter = await zoomReading(page);
  await mark(page, 'zoomEnd');

  // ---- 交互相 5：首次切到「图层」Tab ----
  // 图层树默认待在未激活 Tab 的 display:none 子树里（导航器默认页签是「页面」），DOM 在载入时就建好了，
  // 这一下才把它真正放进样式计算与布局 —— 它剩多少成本，看这一相。
  const layerCountersBefore = await perf.snap();
  const layerProfiler = await startProfile(page);
  await mark(page, 'layerTabStart');
  const layerWallStart = Date.now();
  await page.locator('.studio-nav__tab', { hasText: '图层' }).first().click();
  await page.waitForTimeout(400);
  const layerWallEnd = Date.now();
  await mark(page, 'layerTabEnd');
  const layerCountersAfter = await perf.snap();
  const layerProfile = await stopProfile(layerProfiler);
  const layerAfter = await page.evaluate(() => {
    const tree = document.querySelector('.studio-layer-tree');
    const rect = tree ? tree.getBoundingClientRect() : null;
    return {
      treeHeight: rect ? Math.round(rect.height) : 0,
      laidOut: [...document.querySelectorAll('*')].filter(el => el.offsetParent !== null).length
    };
  });

  const settleMs = await waitWritesSettle(writes);
  const probe = await page.evaluate(() => {
    const data = window.__sPerf;
    return { t0: data.t0, frames: data.frames, longs: data.longs, muts: data.muts, marks: data.marks };
  });
  const markAt = name => probe.marks[name] ?? 0;

  const result = {
    nodes: count,
    renderedNodes,
    dom,
    loadReadyMs: round(loadReady),
    effects: {
      panTransform: { before: panBefore, after: panAfter },
      zoomPercent: { before: zoomBefore, after: zoomAfter },
      nodeDrag: {
        id: dragId,
        picked: picked ? { x: round(picked.x), y: round(picked.y) } : null,
        dx: dragBefore && dragAfter ? round(dragAfter.x - dragBefore.x) : 0,
        dy: dragBefore && dragAfter ? round(dragAfter.y - dragBefore.y) : 0
      },
      dragProfileTop: dragProfile.slice(0, 5)
    },
    load: {
      ...windowStats(probe, probe.t0, markAt('loadReady')),
      wallMs: loadWallEnd - loadWallStart,
      counters: counterDelta(loadBefore, loadAfter),
      profile: loadProfile,
      writes: writeStats(writes, loadWallStart, loadWallEnd)
    },
    nodeDrag: {
      ...windowStats(probe, markAt('nodeDragStart'), markAt('nodeDragEnd')),
      counters: counterDelta(dragCountersBefore, dragCountersAfter),
      writes: writeStats(writes, dragWallStart, dragWallEnd)
    },
    dragProfile,
    dragColdProfile,
    pan: {
      ...windowStats(probe, markAt('panStart'), markAt('panEnd')),
      writes: writeStats(writes, panWallStart, panWallEnd)
    },
    zoom: {
      ...windowStats(probe, markAt('zoomStart'), markAt('zoomEnd')),
      writes: writeStats(writes, zoomWallStart, zoomWallEnd)
    },
    layerTab: {
      ...windowStats(probe, markAt('layerTabStart'), markAt('layerTabEnd')),
      wallMs: layerWallEnd - layerWallStart,
      counters: counterDelta(layerCountersBefore, layerCountersAfter),
      profile: layerProfile,
      after: layerAfter
    },
    writesTotal: writes.length,
    writeAvgBytes: writes.length ? Math.round(writes.reduce((sum, item) => sum + item.bytes, 0) / writes.length) : 0,
    settleMs
  };

  console.log(`PERF_BASELINE ${JSON.stringify(result)}`);
  await perf.close();
  await page.close();
}

const context = await chromium.launchPersistentContext(PROFILE_DIR, {
  headless: false,
  viewport: null,
  args: ['--start-maximized']
});
await context.addInitScript(PROBE_SCRIPT);

const boot = await context.newPage();
await mockStudioApis(boot, buildNodes(5));
await boot.goto(`${BASE}/studio/editor/${PROJECT_ID}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
if (!(await boot.locator('.studio-app').isVisible().catch(() => false))) {
  console.log('PERF_WAIT_LOGIN 请在打开的窗口里完成登录（含验证码），登录后编辑器会自动进入…');
  await boot.locator('.studio-app').waitFor({ state: 'visible', timeout: 600000 });
}
console.log('PERF_READY 已登录，开始测量');
await boot.close();

for (const count of NODE_COUNTS) {
  await measure(context, count);
}

await context.close();
console.log('PERF_DONE');
