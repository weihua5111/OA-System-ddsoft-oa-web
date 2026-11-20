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
 *   5. **采样器自身开销必须先减掉**：`Profiler.start` / `Profiler.stop` 会把渲染进程主线程堵住
 *      170–200 ms（结果里的 `profilerOverhead` 就是空转一次的实测值，每次都量）。它会计入被包住
 *      那一相的计数器差分与长任务里。所以：短动作（一次悬停）不要包采样器；长动作（拖动、载入）
 *      报数时要按包了几次减掉。做法：拖动相的长任务 641 ms 里约有 400 ms 是两趟启停。
 *   6. `loaf`（长动画帧）是帧级拆分的唯一来源：`script` / `styleLayout` / `render` 三段。
 *      被采样器堵住的那一帧表现为 dur 很长但三段全 0、blocking 0——看到这种就是量尺自己。
 *   7. dev 模式下 `domContentLoaded` 相基本在等 Vite 模块图（2–5 s 墙钟、任务时间只有几百毫秒），
 *      不能当产品开销看；并行 Agent 的 HMR 会随机再插一段。
 *   8. **写请求的字节是真的，网络与服务端成本量不到**：`mockStudioApis` 把所有 `/dev-api/studio/**`
 *      就地 fulfill，body 由前端真实构造出来（`request.postData()` 长度即上行字节），
 *      但没有真远端往返、也没有真实写库。所以拿这里的字节下「换 patch 协议省多少」的结论时，
 *      只能算「省了多少上行字节」，省下的 RTT 与数据库写不能从本表推。
 *      同一个 mock 还有一个副作用要分清：版本历史补推拿不到 `backendId`（mock 给不出雪花 ID），
 *      于是每次载入都会把本地积压的版本重推一遍 —— `load.writes` 里那几条 POST /studio/version
 *      是量尺环境造成的，不是产品问题。要判版本上行成本，只看 `commit` 相。
 *   9. `commit` 相是「一次提交」的独立窗口：前面的 `nodeDrag` 相为了量冷启动把悬停与采样器
 *      自检都包了进去，窗口里混着三件事，分不出哪一笔是提交。该相从编辑动作起、到 PUT 回执
 *      与版本点写完为止，只统计本窗口的写请求（含 method/path/字节/回执耗时）与计数器差分。
 *      另附 `versionWrite` 自检：按当前真实的版本桶大小复现 `pushVersion` 底部三件事（解析整桶 /
 *      序列化整桶 / 写回 localStorage）的耗时 —— 它是量尺自己造的一次测量，只在结果里作参照。
 *  10. 每一相都带 `devtoolsMs`（`DevToolsCommandDuration`）：渲染进程应答 DevTools 命令的时间。
 *      它是「采样器启停」的真实成分 —— `profilerOverhead` 实测 task 260–390 ms，其中
 *      258–320 ms 就是这个数。所以 §7.6 「采样器自己吃掉 170–380 ms」应读作
 *      「DevTools 命令处理吃掉 170–380 ms」；反过来，某一相 `devtoolsMs` 很小时，
 *      它的 task 就不是量尺造成的，别拿“量尺开销”去扣。20261006-chenweihua
 */

import { chromium } from '@playwright/test';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// 浏览器 profile 目录落在系统临时目录，跨平台通用（原来写死 C:/Users/<本人>/...）
const PROFILE_DIR = join(tmpdir(), 'studio-perf-profile');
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
  const probe = { t0: performance.now(), frames: [], longs: [], muts: [], loaf: [], marks: {} };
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
  // 长动画帧：把一帧拆成「脚本 / 样式与布局 / 渲染」三段。
  // 计数器差分只能告诉你「烧了多少主线程任务」，剩下那几百毫秒没 JS 也没样式时靠它定位。20261006-chenweihua
  try {
    new PerformanceObserver(list => {
      for (const entry of list.getEntries()) {
        const styleLayout =
          entry.renderStart && entry.styleAndLayoutStart
            ? Math.round(entry.renderStart - entry.styleAndLayoutStart)
            : 0;
        probe.loaf.push({
          t: Math.round(entry.startTime),
          dur: Math.round(entry.duration),
          blocking: Math.round(entry.blockingDuration ?? 0),
          script: Math.round(entry.scripts.reduce((sum, item) => sum + item.duration, 0)),
          styleLayout,
          render: entry.renderStart ? Math.round(entry.startTime + entry.duration - entry.renderStart) : 0,
          scripts: entry.scripts.length,
          inputDelay: entry.firstUIEventTimestamp ? Math.round(entry.startTime - entry.firstUIEventTimestamp) : -1
        });
      }
    }).observe({ type: 'long-animation-frame', buffered: true });
  } catch {
    // 旧内核无 LoAF：该维度留空，其余维度不受影响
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

/**
 * 写请求逐笔明细。
 * 汇总数字只告诉你「一共传了多少」，分不出「一笔 838 KB 的整页」与「多条小请求」——
 * 这两类的优化手段完全不同（前者要 patch 协议，后者要合并请求）。20261006-chenweihua
 */
function writeDetails(writes, fromWall, toWall) {
  return writes
    .filter(item => item.t >= fromWall && item.t <= toWall)
    .map(item => ({
      req: `${item.method} ${item.path}`,
      reqBytes: item.bytes,
      status: item.status ?? 0,
      durMs: item.durMs ?? -1
    }));
}

/**
 * 版本历史本地桶（`route.ts` 的 LS_VERSIONS = studio.versions.v1）。
 * 字节口径与页面 content 一致（都是 UTF-16 码元），条数跨项目求和 ——
 * pushVersion 的读写都是整桶级，条数直接决定那一下有多贵。20261006-chenweihua
 */
async function versionBucket(page) {
  return page.evaluate(() => {
    const raw = localStorage.getItem('studio.versions.v1');
    let count = null;
    try {
      const parsed = JSON.parse(raw ?? '{}');
      count = Object.values(parsed).reduce((sum, list) => sum + (Array.isArray(list) ? list.length : 0), 0);
    } catch {
      count = -1;
    }
    let totalBytes = 0;
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i) ?? '';
      totalBytes += key.length + (localStorage.getItem(key) ?? '').length;
    }
    return { bytes: (raw ?? '').length, count, totalBytes };
  });
}

/**
 * 版本点本地写的价格自检：按当前真实的桶大小，复现 pushVersion 底部那三件事 ——
 * 整桶 `JSON.parse`、整桶 `JSON.stringify`、`localStorage` 写回。
 * 用真实载荷而不是造数据，数字才能直接当「一次自动版本点值多少毫秒」用。
 * 写回落到一个自用 key，测完即删 —— 不碰真实桶（测完把桶改坏比不测更坏）。
 * 与 profilerOverhead 同一性质：量尺自己造的一次测量，只在结果里作参照。20261006-chenweihua
 */
async function versionWriteSelfCheck(page) {
  return page.evaluate(async () => {
    const raw = localStorage.getItem('studio.versions.v1');
    if (!raw) return null;
    const scratch = 'studio.perf-probe.v1';
    const now = () => performance.now();
    // 不用外层的 round：这个函数体是在页面里跑的，拿不到模块作用域
    const ms = value => Math.round(value * 100) / 100;
    const t0 = now();
    const parsed = JSON.parse(raw);
    const parseMs = ms(now() - t0);
    // 整页对象图的深拷贝：`serializePageAsync` 走 Worker 时，在 postMessage 里同步付这一笔。
    // 它才是 off-thread 序列化的真正预付成本 —— 而 stringify 本身便宜得多，两个数要放在一起看。
    const t1 = now();
    structuredClone(parsed);
    const cloneMs = ms(now() - t1);
    const t2 = now();
    const text = JSON.stringify(parsed);
    const stringifyMs = ms(now() - t2);
    const t3 = now();
    let writeMs = -1;
    try {
      localStorage.setItem(scratch, text);
      writeMs = ms(now() - t3);
    } catch {
      // 配额满：如实标 -1，不当 0 混入结论
    }
    localStorage.removeItem(scratch);
    // Worker 往返：产品那条 off-thread stringify 的路（postMessage 整页对象图 → worker 内 stringify → 回传字符串）。
    // 与 cloneMs 一起看，就知道「为了不阻塞主线程 5ms 的 stringify，到底预付了多少」。
    let roundTripMs = -1;
    let workerStringifyMs = -1;
    try {
      const url = URL.createObjectURL(
        new Blob(
          [
            'self.onmessage = e => {' +
              '  const t = performance.now();' +
              '  const s = JSON.stringify(e.data.value);' +
              '  self.postMessage({ ms: performance.now() - t, len: s.length });' +
              '};'
          ],
          { type: 'text/javascript' }
        )
      );
      const worker = new Worker(url);
      const t4 = now();
      const replied = await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('worker timeout')), 15000);
        worker.onmessage = event => {
          clearTimeout(timer);
          resolve(event.data);
        };
        worker.postMessage({ value: parsed });
      });
      roundTripMs = ms(now() - t4);
      workerStringifyMs = ms(replied.ms);
      worker.terminate();
      URL.revokeObjectURL(url);
    } catch {
      // Worker 不可用：留 -1，不当 0 混入结论
    }
    return { bytes: raw.length, parseMs, cloneMs, stringifyMs, writeMs, roundTripMs, workerStringifyMs };
  });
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
        nodes: at('Nodes'),
        // 渲染进程里花在「应答 DevTools 命令」上的时间。Playwright 的请求拦截要把整个 body
        // 读回驱动侧，那段成本记在这里 —— 提交相那几百毫秒非 JS 时间里有多少是量尺自己，靠它分。
        // 指标名不存在时 at() 返回 0，不影响其余维度。20261006-chenweihua
        devtools: at('DevToolsCommandDuration'),
        devtoolsCount: at('DevToolsCommandCount'),
        heap: at('JSHeapUsedSize')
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
    nodes: Math.round(after.nodes - before.nodes),
    devtoolsMs: gap(before.devtools, after.devtools),
    devtoolsCount: Math.round(after.devtoolsCount - before.devtoolsCount),
    heapMb: round((after.heap - before.heap) / 1048576, 2)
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
    const record = { path, method, bytes: (request.postData() ?? '').length, t: Date.now() };
    writes.push(record);
    // 回执耗时补进同一条记录：不给 await（会拖住事件回调），拿到就填。
    // 提交相靠它把「上行」与「服务端回执」分开看。20261006-chenweihua
    request
      .response()
      .then(response => {
        if (!response) return;
        record.status = response.status();
        record.durMs = Date.now() - record.t;
      })
      .catch(() => {
        // 无回执（中止 / 断网）：留空，writeDetails 会如实标出来
      });
  });

  await mockStudioApis(page, buildNodes(count));
  // 计数器与采样器都在导航前建好：脚本模块的求值发生在 DOMContentLoaded 之前，晚了就只能看到后半段
  const perf = await counters(page);
  const loadProfiler = await startProfile(page);
  const loadBefore = await perf.snap();
  const loadWallStart = Date.now();
  // 载入窗口拆相：模块求值 / 应用壳挂载 / 状态栏 / 首帧节点各占多少任务时间。
  // 只看总数分不出「网络等」与「主线程忙」，分相后每相都带一份计数器差分。
  // 口径：每相结尾取一次快照（一次 CDP 往返，~10ms 量级），这段开销算进该相。20261006-chenweihua
  const loadPhases = [];
  let phaseCounters = loadBefore;
  let phaseWall = loadWallStart;
  const closePhase = async name => {
    const now = Date.now();
    const snap = await perf.snap();
    loadPhases.push({ name, wallMs: now - phaseWall, ...counterDelta(phaseCounters, snap) });
    phaseCounters = snap;
    phaseWall = now;
  };
  await page.goto(`${BASE}/studio/editor/${PROJECT_ID}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await closePhase('domContentLoaded');
  await page.locator('.studio-app').waitFor({ state: 'visible', timeout: 90000 });
  await closePhase('appVisible');
  await page.locator('.studio-statusbar').waitFor({ state: 'visible', timeout: 30000 });
  await closePhase('statusbar');
  const viewport = page.locator('.studio-viewport');
  const nodes = viewport.locator('.studio-node');
  await nodes.first().waitFor({ state: 'attached', timeout: 60000 });
  await closePhase('firstNode');
  const loadWallEnd = Date.now();
  // 导航与绘制的关键时间点：把「网络/解析」与「主线程忙」分开看
  const paint = await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0] ?? {};
    const paints = Object.fromEntries(
      performance.getEntriesByType('paint').map(item => [item.name, Math.round(item.startTime)])
    );
    return {
      requestStart: Math.round(nav.requestStart ?? 0),
      responseEnd: Math.round(nav.responseEnd ?? 0),
      domInteractive: Math.round(nav.domInteractive ?? 0),
      domContentLoaded: Math.round(nav.domContentLoadedEventEnd ?? 0),
      loadEvent: Math.round(nav.loadEventEnd ?? 0),
      firstPaint: paints['first-paint'] ?? null,
      firstContentfulPaint: paints['first-contentful-paint'] ?? null
    };
  });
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
      // canvas 的「位图尺寸」与「CSS 尺寸」是两回事：位图是真实内存与重绘成本，
      // 悬停一帧里没有 JS / 无样式重算却烧掉几百毫秒主线程任务时，头一个要查的就是它。20261006-chenweihua
      canvases: [...document.querySelectorAll('canvas')].map(canvas => {
        const rect = canvas.getBoundingClientRect();
        return {
          cls: canvas.className || '(none)',
          w: canvas.width,
          h: canvas.height,
          cssW: Math.round(rect.width),
          cssH: Math.round(rect.height),
          kpx: Math.round((canvas.width * canvas.height) / 1000)
        };
      })
      // 图层的行图标守卫见下面 layerTab 相：20261006 起图层树首次打开才挂载，这里量不到。
      // 载入窗口里 layerTree / layerRows 应当是 0 —— 这就是「延时挂载生效」的证据。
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
  // 首次交互分两段量：悬停（首次命中量测与悬停高亮）与拖动（首帧选中 + 建吸附会话）。
  // 合在一起只能得到一个总数，拆开后才知道该盯哪一段。20261006-chenweihua
  // 先在画布空白处碰一下：把「首个输入事件唤醒渲染管线」与「悬停在节点上」两件事分开。
  // 若空白处就贵，那是首输入/唤醒的一次性成本；若只有节点贵，才是悬停高亮自己的绘制。20261006-chenweihua
  const hover0CountersBefore = await perf.snap();
  const hover0WallStart = Date.now();
  const hover0Start = await mark(page, 'hover0Start');
  await page.mouse.move(viewportBox.x + 6, viewportBox.y + 6);
  const hover0At = await mark(page, 'hover0End');
  const hover0WallEnd = Date.now();
  const hover0CountersAfter = await perf.snap();
  // 悬停不包采样器：Profiler 启停本身会把渲染进程堵住 ~200ms（见结果里的 profilerOverhead），
  // 比悬停本身贵十几倍；短动作只统计数器差分，归因靠下面的 LoAF 帧拆分。20261006-chenweihua
  const hoverCountersBefore = await perf.snap();
  const hoverWallStart = Date.now();
  const hoverStart = await mark(page, 'hoverStart');
  if (picked) await page.mouse.move(picked.x, picked.y);
  const hoverAt = await mark(page, 'hoverEnd');
  const hoverWallEnd = Date.now();
  const hoverCountersAfter = await perf.snap();
  // 第二次悬停（同一节点内小挪一点）：第一次若是一次性冷成本（首次命中量测/首次建覆盖层），
  // 这一下就该便宜下来；若仍然烧几百毫秒，说明是每次悬停都在重做。20261006-chenweihua
  const hover2CountersBefore = await perf.snap();
  const hover2WallStart = Date.now();
  if (picked) await page.mouse.move(picked.x + 2, picked.y + 2);
  const hover2WallEnd = Date.now();
  const hover2CountersAfter = await perf.snap();
  // 量尺自检：只 start/stop 一次 Profiler，什么都不做。
  // 采样器自己也要吃主线程（启停与采样汇总都在渲染进程），这段开销会落在被包住那一相的
  // 计数器差分里。短动作（一次悬停、一次提交）扣不掉它就别拿差分当结论——实测它能到几百毫秒量级。
  // 20261006-chenweihua
  const overheadCountersBefore = await perf.snap();
  const overheadWallStart = Date.now();
  const overheadProfiler = await startProfile(page);
  const profilerOverheadTop = await stopProfile(overheadProfiler);
  const overheadWallEnd = Date.now();
  const overheadCountersAfter = await perf.snap();
  const coldProfiler = await startProfile(page);
  if (picked) {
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
    const firstRow = document.querySelector('.studio-layer-tree__row');
    const btn = document.querySelector('.studio-layer-tree__ops .studio-icon-btn');
    return {
      treeHeight: rect ? Math.round(rect.height) : 0,
      laidOut: [...document.querySelectorAll('*')].filter(el => el.offsetParent !== null).length,
      total: document.querySelectorAll('*').length,
      layerTree: tree ? tree.querySelectorAll('*').length : 0,
      layerRows: document.querySelectorAll('.studio-layer-tree__row').length,
      perRow: firstRow ? firstRow.querySelectorAll('*').length + 1 : 0,
      // 图标类上按钮后必须仍是 28×28 的点击区 + 16px 图标（见 studio.css 的钉死规则）。
      // 现在量在这里而不是载入时：图层树首次打开才挂载（20261006-chenweihua），载入时它不在 DOM 里。
      // 校验尺寸要看计算样式 —— 图标工具的 1em 会把点击区改小，而 background-size 不受影响。
      opsBtn: (() => {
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

  // ---- 交互相 6：一次真实提交 ----
  // 前面的拖动相里包着悬停与采样器自检，窗口里至少三件事，分不出哪一笔是保存。
  // 这一相只关一次提交：先等之前的写安静下来，再做一次真实编辑，
  // 从编辑落地一直等到 PUT 回执与版本点写完，只统计本窗口的写请求与主线程成本。
  // 编辑用图层行的隐藏开关而不是画布拖拽：此刻画布已被前面的平移缩放推到 300%，
  // 几何选点不可靠（`pickNodeInViewport` 要求节点完整落在视口内），而图层行必在。
  // 窗口从「编辑落地」起算，编辑自身的成本已由拖动相量过；防抖那 900ms 是空转，不进 task 计数。
  // 20261006-chenweihua
  await waitWritesSettle(writes);
  const commitLsBefore = await versionBucket(page);
  // PUT 的回执是「这次提交落库了」的凭证；先挂监听再动手，别在防抖窗口里错过
  // (b) patch 化后，节点级编辑的落库请求是 PUT /studio/page/patch，整页 PUT 仍在（兜底），
  // 回执监听两者都认，否则命中 patch 时这里会白等 8s 超时、提交窗口失真。20261006-chenweihua
  // pathname 含 vite 代理前缀（/dev-api/studio/page），不能用严格相等匹配端点。20261006-chenweihua
  const isCommitPut = res =>
    res.request().method() === 'PUT' &&
    (new URL(res.url()).pathname.endsWith('/studio/page') ||
      new URL(res.url()).pathname.endsWith('/studio/page/patch'));
  const commitPutDone = page
    .waitForResponse(isCommitPut, { timeout: 8000 })
    .catch(() => null);
  const commitEdit = page.locator('.studio-layer-tree__ops .studio-icon-btn').first();
  const commitEditCount = await commitEdit.count();
  if (commitEditCount > 0) await commitEdit.click();
  // 编辑自己的重渲染（画布节点增删 + 图层行 class 变化）不能算进提交窗口。
  // 不隔这一拍，它有时会落到窗口里：同一档两次实测的 task 能差出 300ms 以上（样式重算与脚本一起偏大）。
  // 隔 300ms 后防抖还剩 ~600ms，PUT 仍完整落在窗口内。20261006-chenweihua
  await page.waitForTimeout(300);
  const commitCountersBefore = await perf.snap();
  await mark(page, 'commitStart');
  const commitWallStart = Date.now();
  const commitResponse = await commitPutDone;
  // 版本点紧跟在 onSaved 里同步写 localStorage（pushVersion 整桶读改写），回执后再等一拍落定
  await page.waitForTimeout(400);
  const commitWallEnd = Date.now();
  await mark(page, 'commitEnd');
  const commitCountersAfter = await perf.snap();
  const commitLsAfter = await versionBucket(page);
  const commitVersionWrite = await versionWriteSelfCheck(page);

  const settleMs = await waitWritesSettle(writes);
  const probe = await page.evaluate(() => {
    const data = window.__sPerf;
    return { t0: data.t0, frames: data.frames, longs: data.longs, muts: data.muts, loaf: data.loaf, marks: data.marks };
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
      phases: loadPhases,
      paint,
      profile: loadProfile,
      writes: writeStats(writes, loadWallStart, loadWallEnd)
    },
    nodeDrag: {
      ...windowStats(probe, markAt('nodeDragStart'), markAt('nodeDragEnd')),
      counters: counterDelta(dragCountersBefore, dragCountersAfter),
      writes: writeStats(writes, dragWallStart, dragWallEnd)
    },
    dragProfile,
    hover0: {
      wallMs: hover0WallEnd - hover0WallStart,
      longTasks: probe.longs.filter(item => item.t >= hover0Start && item.t <= hover0At).length,
      counters: counterDelta(hover0CountersBefore, hover0CountersAfter)
    },
    hover: {
      wallMs: hoverWallEnd - hoverWallStart,
      longTasks: probe.longs.filter(item => item.t >= hoverStart && item.t <= hoverAt).length,
      counters: counterDelta(hoverCountersBefore, hoverCountersAfter)
    },
    hover2: {
      wallMs: hover2WallEnd - hover2WallStart,
      counters: counterDelta(hover2CountersBefore, hover2CountersAfter)
    },
    // 空转一次采样器的开销：读每相计数器差分时先减掉它
    profilerOverhead: {
      wallMs: overheadWallEnd - overheadWallStart,
      counters: counterDelta(overheadCountersBefore, overheadCountersAfter),
      profile: profilerOverheadTop
    },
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
    // 一次提交的独立窗口：写请求逐笔明细（字节与回执耗时）+ 主线程计数器差分 +
    // 版本桶变化 + 版本点本地写的价格自检。
    // `versionWrite` 是量尺自己造的复现测量（与 profilerOverhead 同一性质），只在结果里作参照。
    commit: {
      ...windowStats(probe, markAt('commitStart'), markAt('commitEnd')),
      wallMs: commitWallEnd - commitWallStart,
      counters: counterDelta(commitCountersBefore, commitCountersAfter),
      writes: writeDetails(writes, commitWallStart, commitWallEnd),
      edited: commitEditCount > 0,
      putStatus: commitResponse ? commitResponse.status() : 0,
      versionBucket: { before: commitLsBefore, after: commitLsAfter },
      versionWrite: commitVersionWrite
    },
    writesTotal: writes.length,
    // 帧级拆分：按耗时取前十二条，看「脚本 / 样式与布局 / 渲染」各自占多少，以及是被哪个输入触发的
    loaf: [...probe.loaf].sort((a, b) => b.dur - a.dur).slice(0, 12),
    // 各相起点（页面时钟）：帧/长任务要跟相时刻对得上才有归因价值
    marks: Object.fromEntries(Object.entries(probe.marks).map(([key, value]) => [key, Math.round(value)])),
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
