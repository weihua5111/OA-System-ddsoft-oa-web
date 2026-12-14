/**
 * 在首屏窗口内抓取所有 XHR/fetch 响应体，找出「哪个接口返回了离线图标包里没有的 iconify 图标名」。
 *
 * 用法：node tests/perf/find-icon-source.mjs [关键字]
 *   默认关键字：account-filter-outline
 */
import process from 'node:process';
import { chromium } from '@playwright/test';

const TARGET = process.env.PERF_URL || 'http://localhost:9527/';
const KEYWORD = process.argv[2] || 'account-filter-outline';
const WINDOW_MS = Number(process.env.PERF_WINDOW || 20000);

setTimeout(() => {
  console.error('[find-icon] 看门狗超时');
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

  const hits = [];
  page.on('response', async res => {
    const url = res.url();
    const ct = res.headers()['content-type'] || '';
    if (!/json|text/.test(ct)) return;
    if (url.includes('/iconify-api/')) return;
    try {
      const body = await res.text();
      if (body.includes(KEYWORD)) {
        const idx = body.indexOf(KEYWORD);
        hits.push({
          url: url.replace(/^https?:\/\/[^/]+/, ''),
          snippet: body.slice(Math.max(0, idx - 160), idx + 160)
        });
      }
    } catch {
      /* 响应体不可读（重定向 / 已释放）跳过 */
    }
  });

  await page.goto(TARGET, { waitUntil: 'commit', timeout: 240000 });
  await page.waitForTimeout(WINDOW_MS);

  if (!hits.length) {
    console.log(`[find-icon] 窗口内没有任何接口响应包含 "${KEYWORD}"`);
  } else {
    hits.forEach((h, i) => {
      console.log(`#${i + 1} ${h.url}`);
      console.log(`    ...${h.snippet.replace(/\s+/g, ' ')}...`);
    });
  }
} finally {
  await browser.close();
}
process.exit(0);
