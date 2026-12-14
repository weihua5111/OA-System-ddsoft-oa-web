/**
 * 抓取 /iconify-api 请求的 JS 发起栈（CDP Network.requestWillBeSent.initiator），
 * 用于定位「首屏到底是谁在渲染这些离线包里没有的图标」。
 *
 * 用法：node tests/perf/iconify-initiator.mjs [输出文件]
 */
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { chromium } from '@playwright/test';

const TARGET = process.env.PERF_URL || 'http://localhost:9527/';
const OUT = process.argv[2] || 'logs/perf-iconify-initiator.txt';
const WINDOW_MS = Number(process.env.PERF_WINDOW || 20000);

setTimeout(() => {
  console.error('[initiator] 看门狗超时');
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
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');

  const hits = [];
  cdp.on('Network.requestWillBeSent', evt => {
    const url = evt.request.url;
    if (!url.includes('/iconify-api/')) return;
    const frames = evt.initiator?.stack?.callFrames || [];
    hits.push({
      url: url.replace(/^https?:\/\/[^/]+/, ''),
      type: evt.initiator?.type,
      stack: frames.slice(0, 12).map(f => {
        const fn = f.functionName || '(anonymous)';
        const loc = `${f.url.replace(/^https?:\/\/[^/]+/, '')}:${f.lineNumber}:${f.columnNumber}`;
        return `${fn} @ ${loc}`;
      })
    });
  });

  await page.goto(TARGET, { waitUntil: 'commit', timeout: 240000 });
  await page.waitForTimeout(WINDOW_MS);

  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  const text = hits
    .map(
      (h, i) =>
        `#${i + 1} ${h.url}\n  initiator=${h.type}\n${h.stack.map(s => `    ${s}`).join('\n') || '    (无调用栈)'}\n`
    )
    .join('\n');
  fs.writeFileSync(OUT, text || '(窗口内没有任何 /iconify-api 请求)', 'utf8');
  console.log(`[initiator] 命中 ${hits.length} 个 /iconify-api 请求 → ${OUT}`);
  console.log(text || '(窗口内没有任何 /iconify-api 请求)');
} finally {
  await browser.close();
}
process.exit(0);
