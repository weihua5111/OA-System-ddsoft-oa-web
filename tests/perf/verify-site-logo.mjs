/**
 * 校验站点 Logo 迁移后前端确实渲染出图片（不是 404、不是空 src）。
 *
 * 用法：node tests/perf/verify-site-logo.mjs
 */
import process from 'node:process';
import { chromium } from '@playwright/test';

const BASE = process.env.PERF_URL || 'http://localhost:9527';

setTimeout(() => {
  console.error('[verify-logo] 看门狗超时');
  process.exit(2);
}, 600000).unref?.();

let browser;
try {
  browser = await chromium.launch({ channel: 'msedge' });
} catch {
  browser = await chromium.launch();
}

try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  const siteResponses = [];
  page.on('response', async res => {
    if (!res.url().includes('/system/user-config/site')) return;
    try {
      const body = await res.text();
      siteResponses.push({ status: res.status(), bytes: body.length });
    } catch {
      siteResponses.push({ status: res.status(), bytes: -1 });
    }
  });

  await page.goto(BASE, { waitUntil: 'commit', timeout: 240000 });
  await page.waitForTimeout(15000);

  const info = await page.evaluate(() => {
    const img = document.querySelector('img[alt="logo"]');
    return img
      ? { src: img.getAttribute('src'), naturalWidth: img.naturalWidth, naturalHeight: img.naturalHeight, complete: img.complete }
      : null;
  });

  console.log('[verify-logo] /system/user-config/site 响应：', JSON.stringify(siteResponses));
  console.log('[verify-logo] 侧栏 Logo：', JSON.stringify(info));

  const ok = Boolean(info && info.src && !info.src.startsWith('data:') && info.naturalWidth > 0);
  console.log(`[verify-logo] 判定: ${ok ? '通过（已走文件 URL 且图片已加载）' : '失败'}`);
  process.exitCode = ok ? 0 : 1;
} finally {
  await browser.close();
}
