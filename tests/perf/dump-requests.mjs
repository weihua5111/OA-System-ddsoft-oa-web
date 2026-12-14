/**
 * 导出一次首屏（未登录 → /login）加载的完整请求清单，用于分析模块瀑布构成。
 *
 * 用法：node tests/perf/dump-requests.mjs [输出文件]
 * 默认输出到 logs/perf-requests.txt
 */
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const TARGET = process.env.PERF_URL || 'http://localhost:9527/';
const OUT = process.argv[2] || 'logs/perf-requests.txt';

setTimeout(() => {
  console.error('[dump] 看门狗超时');
  process.exit(2);
}, 600000).unref?.();

let browser;
try {
  browser = await chromium.launch({ channel: 'msedge' });
} catch {
  browser = await chromium.launch();
}

try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  const urls = [];
  page.on('request', r => urls.push(`${r.resourceType()}\t${r.url()}`));
  await page.goto(TARGET, { waitUntil: 'commit', timeout: 240000 });
  await page.waitForTimeout(15000);
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, urls.join('\n'), 'utf8');
  console.log(`[dump] 共 ${urls.length} 个请求 → ${OUT}`);
} finally {
  await browser.close();
}
process.exit(0);
