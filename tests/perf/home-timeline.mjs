/**
 * 首屏请求时间线（开发模式，全新 BrowserContext = 冷启动）
 *
 * 用法：
 *   node tests/perf/home-timeline.mjs                # 默认 http://localhost:9527/，窗口 30s
 *   PERF_WINDOW=20000 node tests/perf/home-timeline.mjs
 *   PERF_OUT=logs/perf-timeline.txt node tests/perf/home-timeline.mjs
 *
 * 【为什么需要它】
 *   home-load.mjs 只给「总请求数 + 可交互时间」，无法区分：
 *     - 首屏关键路径上的模块（真正决定「打开慢不慢」）
 *     - mount 后 12s 才触发的 deferredBootstrap（Element Plus / form-create 设计器 / Avue / Umo）
 *   在 dev 下后者会在首屏之后把单进程 dev server 再次打满，
 *   表现为「页面出来了但之后十几秒一直卡」。这里按时间分桶把两者切开。
 *
 * 【输出】
 *   1) 各时间点的累计请求数（分桶：views / src 其它 / 预打包依赖 / 虚拟模块 / 接口 / 其它）
 *   2) 首个 <input> 出现的时间（视为工作台可交互）
 *   3) 每个请求的「相对导航起点的发起毫秒 + 类型 + URL」明细，写到 PERF_OUT
 */
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { chromium } from '@playwright/test';

const TARGET = process.env.PERF_URL || 'http://localhost:9527/';
const WINDOW_MS = Number(process.env.PERF_WINDOW || 30000);
const OUT = process.env.PERF_OUT || 'logs/perf-timeline.txt';
const BUCKETS = [1000, 2000, 3000, 5000, 8000, 12000, 15000, 20000, 25000, 30000].filter(b => b <= WINDOW_MS);

const WATCHDOG_MS = Number(process.env.PERF_WATCHDOG || 600000);
setTimeout(() => {
  console.error('[timeline] 看门狗超时，强制退出');
  process.exit(2);
}, WATCHDOG_MS).unref?.();

/** 把 URL 归到桶里，用于看「谁在什么时候被拉走」 */
function classify(url, type) {
  const u = url.replace(/^https?:\/\/[^/]+/, '');
  if (type === 'xhr' || type === 'fetch') return 'api';
  if (u.includes('/node_modules/.vite/deps/')) return 'deps';
  if (u.includes('/node_modules/')) return 'node_modules';
  if (u.startsWith('/@id/') || u.startsWith('/@vite/') || u.startsWith('/@fs/')) return 'virtual';
  if (u.startsWith('/src/views/')) return 'views';
  if (u.startsWith('/src/')) return 'src';
  if (u.startsWith('/boot/') || u.startsWith('/public/')) return 'boot';
  return 'other';
}

let browser;
try {
  browser = await chromium.launch({ channel: 'msedge' });
} catch {
  browser = await chromium.launch();
}

try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();

  const records = [];
  const t0 = Date.now();
  page.on('request', r => {
    records.push({ at: Date.now() - t0, type: r.resourceType(), url: r.url() });
  });

  await page.goto(TARGET, { waitUntil: 'commit', timeout: 240000 });
  const committedAt = Date.now() - t0;
  console.log(`[timeline] 导航已提交 @${committedAt}ms，开始观察 ${WINDOW_MS}ms`);

  // 轮询首个 input（工作台/登录页的可交互标志），不阻塞请求采集
  let inputAt = null;
  const deadline = t0 + WINDOW_MS;
  while (Date.now() < deadline) {
    // eslint-disable-next-line no-await-in-loop
    const found = await page.evaluate(() => Boolean(document.querySelector('input'))).catch(() => false);
    if (found) {
      inputAt = Date.now() - t0;
      break;
    }
    // eslint-disable-next-line no-await-in-loop
    await page.waitForTimeout(250);
  }

  const remain = deadline - Date.now();
  if (remain > 0) await page.waitForTimeout(remain);

  const nav = await page
    .evaluate(() => {
      const n = performance.getEntriesByType('navigation')[0];
      return n
        ? {
            domInteractive: Math.round(n.domInteractive),
            domContentLoaded: Math.round(n.domContentLoadedEventEnd),
            load: Math.round(n.loadEventEnd)
          }
        : null;
    })
    .catch(() => null);

  // 相对「导航提交」重算偏移，桶边界才有可比性
  const rel = records.map(r => ({ ...r, at: r.at - committedAt, cat: classify(r.url, r.type) }));

  const bucketRows = BUCKETS.map(b => {
    const within = rel.filter(r => r.at <= b);
    const byCat = {};
    within.forEach(r => {
      byCat[r.cat] = (byCat[r.cat] || 0) + 1;
    });
    return { atMs: b, total: within.length, byCat };
  });

  const totalByCat = {};
  rel.forEach(r => {
    totalByCat[r.cat] = (totalByCat[r.cat] || 0) + 1;
  });

  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, rel.map(r => `${r.at}\t${r.type}\t${r.cat}\t${r.url}`).join('\n'), 'utf8');

  const summary = {
    url: TARGET,
    windowMs: WINDOW_MS,
    committedAtMs: committedAt,
    firstInputAtMs: inputAt,
    nav,
    totalRequests: rel.length,
    totalByCat,
    buckets: bucketRows,
    detailFile: OUT
  };
  console.log(JSON.stringify(summary, null, 2));
} finally {
  await browser.close();
}
process.exit(0);
