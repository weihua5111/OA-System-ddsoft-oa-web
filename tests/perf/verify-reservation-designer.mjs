/**
 * 回归验证：reservation 表单设计页（/reservation/admin/form）用的全局 <FcDesigner>
 * 在 deferredBootstrap「按需拉起」之后仍能正常渲染。
 *
 * 用法：node tests/perf/verify-reservation-designer.mjs
 *
 * 【为什么需要】该路由不在 /form-create 前缀内，design-guard 接不住；
 * 组件必须在自身 onMounted 里 await ensureElementPlusReady() 再渲染，
 * 否则报 Failed to resolve component: FcDesigner 且画布空白。
 *
 * 【判定】三层：① 无致命 console（Failed to resolve component / VNode type 等）；
 * ② 真正出现 ._fc-designer 根节点（证明全局组件已注册并挂载）；
 * ③ 左侧拖拽规则面板有条目（证明设计器不是空壳）。
 */
import process from 'node:process';
import { chromium } from '@playwright/test';

const BASE = process.env.PERF_URL || 'http://localhost:9527';
const PATH = process.env.PERF_PATH || '/reservation/admin/form';
const READY_MS = Number(process.env.PERF_WAIT || 60000);

setTimeout(() => {
  console.error('[verify-rsv] 看门狗超时');
  process.exit(2);
}, 600000).unref?.();

let browser;
try {
  browser = await chromium.launch({ channel: 'msedge' });
} catch {
  browser = await chromium.launch();
}

let hasFailure = false;

try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const messages = [];

  page.on('console', msg => {
    if (msg.type() === 'error' || msg.type() === 'warning') {
      messages.push(`[${msg.type()}] ${msg.text().slice(0, 300)}`);
    }
  });
  page.on('pageerror', err => messages.push(`[pageerror] ${String(err).slice(0, 300)}`));
  page.on('response', res => {
    if (res.status() >= 400) messages.push(`[http ${res.status()}] ${res.url().replace(/^https?:\/\/[^/]+/, '')}`);
  });

  await page.goto(`${BASE}${PATH}`, { waitUntil: 'commit', timeout: 240000 });
  await page.waitForTimeout(8000);

  const bodyBefore = await page.evaluate(() => document.body.textContent?.replace(/\s+/g, ' ').slice(0, 160) ?? '');
  console.log(`=== ${PATH} ===`);
  console.log(`  进入页面文本: ${bodyBefore}`);

  // 选第一个服务（Naive UI NSelect：点开下拉 → 点第一项）
  let selected = false;
  try {
    const select = page.locator('.n-select').first();
    await select.waitFor({ state: 'visible', timeout: 20000 });
    await select.click();
    const option = page.locator('.n-base-select-option').first();
    await option.waitFor({ state: 'visible', timeout: 15000 });
    const optionText = (await option.textContent())?.trim() ?? '';
    await option.click();
    selected = true;
    console.log(`  已选择服务: ${optionText}`);
  } catch (e) {
    console.log(`  ! 未能选择服务（可能没有服务数据）: ${String(e).slice(0, 200)}`);
  }

  // 等设计器出现
  let designerVisible = false;
  let ruleItems = 0;
  if (selected) {
    try {
      await page.waitForSelector('._fc-designer', { state: 'visible', timeout: READY_MS });
      designerVisible = true;
      await page.waitForTimeout(3000);
      ruleItems = await page.locator('._fc-l-item').count();
    } catch {
      designerVisible = false;
    }
  }

  const fatal = messages.filter(m =>
    /Failed to resolve component|is not defined|Cannot read properties|Invalid VNode type/i.test(m)
  );

  console.log(`  ._fc-designer 渲染: ${designerVisible}`);
  console.log(`  左侧规则条目数: ${ruleItems}`);
  console.log(`  console error/warning: ${messages.length} 条，其中致命 ${fatal.length} 条`);
  messages.forEach(m => console.log(`    · ${m}`));
  const probe = await page
    .evaluate(() => ({
      hasGlobalFcDesigner: typeof window.FcDesigner !== 'undefined',
      spinVisible: Boolean(document.querySelector('.fd-designer__loading, .n-spin')),
      designerNodes: document.querySelectorAll('._fc-designer').length,
      unknownTags: Array.from(document.querySelectorAll('fcdesigner')).length
    }))
    .catch(() => ({}));
  console.log(`  探针: ${JSON.stringify(probe)}`);

  const ok = fatal.length === 0 && designerVisible && ruleItems > 0;
  if (!ok) hasFailure = true;
  console.log(`  判定: ${ok ? '通过' : '失败'}`);
  console.log(`\n[verify-rsv] 总结: ${hasFailure ? '存在失败项' : '通过'}`);
  process.exitCode = hasFailure ? 1 : 0;
} finally {
  await browser.close();
}
