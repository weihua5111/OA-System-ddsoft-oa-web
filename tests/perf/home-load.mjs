/**
 * 首屏加载测量脚本（开发模式，冷/热各一次）
 *
 * 用法：
 *   node tests/perf/home-load.mjs                # 默认 http://localhost:9527/
 *   PERF_URL=http://localhost:9527/ node tests/perf/home-load.mjs
 *
 * 【为什么用全新 BrowserContext】
 *   「第一次打开特别慢」是冷启动问题，必须在没有 HTTP 缓存的全新上下文里量；
 *   同一 context 内再访问一次得到热缓存对照。
 *
 * 【量的是什么】
 *   未登录态会被路由守卫重定向到 /login，因此这里量的是「应用外壳 + 登录页」：
 *   main.ts / router / store / plugins（含图标离线包）这条启动链，与登录后
 *   首页共用同一份外壳，能代表模块瀑布与 dev server 转换成本。
 *   登录后的工作台额外组件与接口不在本脚本覆盖范围内。
 *
 * 【输出】
 *   每个请求的客户端往返耗时（request → requestfinished，含浏览器连接池排队），
 *   按资源类型汇总，并列出最慢的 N 个请求。进度实时打印到 stdout。
 */
import { chromium } from '@playwright/test';

const TARGET = process.env.PERF_URL || 'http://localhost:9527/';
const TOP_N = Number(process.env.PERF_TOP || 15);
// 整体看门狗：任何一步卡死都强制退出，避免挂住终端
const WATCHDOG_MS = Number(process.env.PERF_WATCHDOG || 900000);
setTimeout(() => {
  console.error('[perf] 看门狗超时，强制退出');
  process.exit(2);
}, WATCHDOG_MS).unref?.();

const log = msg => console.log(`[perf ${new Date().toTimeString().slice(0, 8)}] ${msg}`);

/** 登录表单出现即视为「可交互」；选择器取宽，覆盖多种输入框写法 */
const READY_SELECTOR = 'input[placeholder*="用户名"], input[type="password"], .n-input--password, form input';

async function measure(context, label) {
  const page = await context.newPage();
  const reqs = new Map();
  const list = [];

  page.on('request', r => {
    reqs.set(r, { url: r.url(), type: r.resourceType(), start: Date.now(), end: null, size: 0 });
  });
  page.on('requestfinished', r => {
    const rec = reqs.get(r);
    if (!rec) return;
    rec.end = Date.now();
    const len = r.headers()['content-length'];
    if (len) rec.size = Number(len);
    list.push(rec);
  });
  page.on('requestfailed', r => {
    const rec = reqs.get(r);
    if (!rec) return;
    rec.end = Date.now();
    rec.failed = r.failure()?.errorText || 'failed';
    list.push(rec);
  });

  const t0 = Date.now();
  log(`${label} 开始导航`);
  await page.goto(TARGET, { waitUntil: 'commit', timeout: 240000 });
  log(`${label} 已提交导航（${Date.now() - t0}ms）`);

  let readyMs = null;
  const deadline = Date.now() + 240000;
  while (Date.now() < deadline) {
    const found = await page.evaluate(() => !!document.querySelector('input')).catch(() => false);
    if (found) {
      readyMs = Date.now() - t0;
      break;
    }
    await page.waitForTimeout(500);
  }
  log(`${label} 可交互：${readyMs === null ? '超时未出现输入框' : `${readyMs}ms`}`);

  await page.waitForTimeout(4000);
  const settleMs = Date.now() - t0;

  const nav = await page.evaluate(() => {
    const n = performance.getEntriesByType('navigation')[0];
    return n
      ? {
          domInteractive: Math.round(n.domInteractive),
          domContentLoaded: Math.round(n.domContentLoadedEventEnd),
          load: Math.round(n.loadEventEnd)
        }
      : null;
  });

  const done = list.filter(r => r.end);
  const byType = {};
  for (const r of done) {
    const d = r.end - r.start;
    byType[r.type] = byType[r.type] || { count: 0, sumMs: 0, sizeKB: 0 };
    byType[r.type].count += 1;
    byType[r.type].sumMs += d;
    byType[r.type].sizeKB += r.size / 1024;
  }
  for (const k of Object.keys(byType)) {
    byType[k].sumMs = Math.round(byType[k].sumMs);
    byType[k].sizeKB = Math.round(byType[k].sizeKB);
  }

  const top = done
    .slice()
    .sort((a, b) => b.end - b.start - (a.end - a.start))
    .slice(0, TOP_N)
    .map(r => ({
      ms: r.end - r.start,
      type: r.type,
      kb: Math.round(r.size / 1024),
      url: r.url.replace('http://localhost:9527', '').slice(0, 120),
      failed: r.failed || undefined
    }));

  const failed = done.filter(r => r.failed).map(r => ({ url: r.url.slice(0, 120), err: r.failed }));

  await page.close();
  log(`${label} 完成：${done.length} 个请求，累计 ${Math.round(done.reduce((s, r) => s + (r.end - r.start), 0))}ms`);
  return {
    label,
    url: TARGET,
    readyMs,
    settleMs,
    nav,
    requestCount: done.length,
    totalSizeKB: Math.round(done.reduce((s, r) => s + r.size, 0) / 1024),
    sumRequestMs: Math.round(done.reduce((s, r) => s + (r.end - r.start), 0)),
    byType,
    top,
    failed
  };
}

// 本仓 @playwright/test 期望的浏览器版本与本机 ms-playwright 缓存不一致（缺 1254），
// 优先用系统已装的 Edge 通道，失败再退回默认 chromium。
let browser;
try {
  browser = await chromium.launch({ channel: 'msedge' });
} catch {
  browser = await chromium.launch();
}

try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const cold = await measure(context, 'cold');
  const warm = await measure(context, 'warm');
  console.log(JSON.stringify({ cold, warm }, null, 2));
} finally {
  await browser.close();
}
process.exit(0);
