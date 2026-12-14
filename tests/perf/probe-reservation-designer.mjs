/**
 * 探针：reservation 设计页里 FcDesigner 全局注册与渲染状态的原始证据。
 * 只读，不改源码。用法：node tests/perf/probe-reservation-designer.mjs
 */
/* eslint-disable no-await-in-loop, no-underscore-dangle */
import process from 'node:process';
import { chromium } from '@playwright/test';

const BASE = process.env.PERF_URL || 'http://localhost:9527';
const PATH = process.env.PERF_PATH || '/reservation/admin/form';

let browser;
try {
  browser = await chromium.launch({ channel: 'msedge' });
} catch {
  browser = await chromium.launch();
}

try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const logs = [];
  page.on('console', m => logs.push(`[${m.type()}] ${m.text().slice(0, 240)}`));
  page.on('pageerror', e => logs.push(`[pageerror] ${String(e).slice(0, 240)}`));

  await page.goto(`${BASE}${PATH}`, { waitUntil: 'commit', timeout: 240000 });
  await page.waitForTimeout(8000);

  const select = page.locator('.n-select').first();
  await select.waitFor({ state: 'visible', timeout: 20000 });
  await select.click();
  const option = page.locator('.n-base-select-option').first();
  await option.waitFor({ state: 'visible', timeout: 15000 });
  await option.click();

  for (const wait of [3000, 15000, 30000]) {
    await page.waitForTimeout(wait);
    const snap = await page
      .evaluate(() => {
        const app = document.querySelector('#app')?.__vue_app__;
        const comps = app?._context?.components ?? {};
        const keys = Object.keys(comps);
        const box = document.querySelector('.fd-designer');
        const inst = box?.__vueParentComponent;
        return {
          t: Date.now(),
          appFound: Boolean(app),
          hasFcDesignerGlobal: keys.includes('FcDesigner'),
          hasElInput: keys.includes('ElInput'),
          fcLikeKeys: keys.filter(k => /^Fc/i.test(k)).slice(0, 20),
          elKeyCount: keys.filter(k => /^El/i.test(k)).length,
          totalKeys: keys.length,
          windowFcDesigner: typeof window.FcDesigner !== 'undefined',
          designerNodes: document.querySelectorAll('._fc-designer').length,
          unknownTags: document.querySelectorAll('fcdesigner').length,
          spin: document.querySelectorAll('.fd-designer__loading').length,
          boxHtmlHead: box?.innerHTML?.slice(0, 200) ?? null,
          setupDesignerReady: inst?.setupState?.designerReady ?? 'n/a'
        };
      })
      .catch(e => ({ error: String(e).slice(0, 200) }));
    console.log(`\n--- 等待 ${wait}ms 后 ---`);
    console.log(JSON.stringify(snap, null, 2));
  }

  console.log('\n--- console ---');
  logs.forEach(l => console.log(`  ${l}`));
} finally {
  await browser.close();
}
