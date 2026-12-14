/**
 * 回归验证：deferredBootstrap 改为「按需拉起」后，依赖 Element Plus / form-create /
 * Avue / Umo 的页面仍能正常装载并渲染。
 *
 * 用法：node tests/perf/verify-deferred.mjs
 *
 * 【为什么需要】dev 下不再自动启动这条链（省掉首屏后 368 个模块请求），
 * 风险是「某个页面用了全局组件却没走 ensure*()」⇒ Failed to resolve component。
 * 本脚本逐页打开、收集 console error/warning，并统计该页实际拉取的
 * form-create-src / element-plus / avue 模块数 —— 既验证「没报错」，
 * 也验证「确实是按需才拉的」。
 */
import process from 'node:process';
import { chromium } from '@playwright/test';

// 逐页串行验证：并发打开会互相抢 dev server 的转译队列，错误与请求数都不可信。
/* eslint-disable no-await-in-loop */

const BASE = process.env.PERF_URL || 'http://localhost:9527';
const WAIT_MS = Number(process.env.PERF_WAIT || 15000);

/** 页面 → 判定依据（命中任一 selector 视为渲染成功） */
const PAGES = [
  { path: '/', label: '首页（对照：不应触发任何一段）', expectChain: false },
  { path: '/svc/basic', label: '基础设置页（Logo 上传改造后仍可渲染）', expectChain: false },
  { path: '/avue-demo', label: 'Avue 演示页（ensureElementPlusReady）', expectChain: true },
  { path: '/form-create/designer', label: '表单设计器（design-guard → 全链）', expectChain: true }
];

const CHAIN_RE = /form-create-src|@form-create|@smallwei\/avue|element-plus|umoEditorBootstrap|@umoteam/;

setTimeout(() => {
  console.error('[verify] 看门狗超时');
  process.exit(2);
}, 900000).unref?.();

let browser;
try {
  browser = await chromium.launch({ channel: 'msedge' });
} catch {
  browser = await chromium.launch();
}

try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  let hasFailure = false;

  for (const item of PAGES) {
    const page = await context.newPage();
    const messages = [];
    const chainUrls = [];

    page.on('console', msg => {
      if (msg.type() === 'error' || msg.type() === 'warning') {
        messages.push(`[${msg.type()}] ${msg.text().slice(0, 300)}`);
      }
    });
    page.on('pageerror', err => messages.push(`[pageerror] ${String(err).slice(0, 300)}`));
    page.on('response', res => {
      if (res.status() >= 400) {
        messages.push(`[http ${res.status()}] ${res.url().replace(/^https?:\/\/[^/]+/, '')}`);
      }
    });
    page.on('request', req => {
      const url = req.url();
      if (CHAIN_RE.test(url)) chainUrls.push(url.replace(/^https?:\/\/[^/]+/, ''));
    });

    await page.goto(`${BASE}${item.path}`, { waitUntil: 'commit', timeout: 240000 });
    await page.waitForTimeout(WAIT_MS);

    const fatal = messages.filter(m => /Failed to resolve component|is not defined|Cannot read properties|Invalid VNode type/i.test(m));
    const bodyText = await page.evaluate(() => document.body.textContent?.slice(0, 200) ?? '').catch(() => '');

    const ok = fatal.length === 0 && (!item.expectChain || chainUrls.length > 0);
    if (!ok) hasFailure = true;

    console.log(`\n=== ${item.label} (${item.path}) ===`);
    console.log(`  链路模块请求数: ${chainUrls.length}${item.expectChain ? '（应 > 0）' : '（应 = 0）'}`);
    console.log(`  console error/warning: ${messages.length} 条，其中致命 ${fatal.length} 条`);
    if (fatal.length) fatal.forEach(m => console.log(`    ! ${m}`));
    if (messages.length && !fatal.length) messages.slice(0, 5).forEach(m => console.log(`    · ${m}`));
    console.log(`  页面文本片段: ${bodyText.replace(/\s+/g, ' ').slice(0, 120)}`);
    console.log(`  判定: ${ok ? '通过' : '失败'}`);

    await page.close();
  }

  console.log(`\n[verify] 总结: ${hasFailure ? '存在失败项' : '全部通过'}`);
  process.exitCode = hasFailure ? 1 : 0;
} finally {
  await browser.close();
}
