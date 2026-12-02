/**
 * 20261201-chenweihua：流程详情页加载耗时实测
 *
 * 用途：在真实后端上打开指定实例详情，记录导航耗时、关键 DOM 出现时间、
 *       后端接口资源瀑布、Long Task 与 FormBody 诊断日志；用于优化前后对比。
 *
 * 凭据只从环境变量读取，源码内不留口令。
 */
import { writeFileSync } from 'node:fs';
import process from 'node:process';
import { chromium } from 'playwright';

const USERNAME = process.env.TEST_ADMIN_USERNAME;
const PASSWORD = process.env.TEST_ADMIN_PASSWORD;
const CLIENT_ID = process.env.TEST_CLIENT_ID;
if (!USERNAME || !PASSWORD || !CLIENT_ID) {
  throw new Error('请先设置 TEST_ADMIN_USERNAME / TEST_ADMIN_PASSWORD / TEST_CLIENT_ID');
}

const BASE = 'http://127.0.0.1:9527';
const BACKEND = 'http://127.0.0.1:8083';
const DETAIL_URL =
  `${BASE}/workflow/form-detail/018a11ae91384d57a08c27c12604f627/model_7fcc0acc336e4fbd` +
  '?instanceId=018a11ae91384d57a08c27c12604f627&procId=model_7fcc0acc336e4fbd' +
  '&stepId=Activity_0qsro1w&taskId=37523';
const OUT = process.env.PERF_OUT || 'D:/dev/.tmp-detail-perf.json';

const consoleMessages = [];
const pageErrors = [];
const network = [];
let startedAt = 0;

async function login(page) {
  const res = await page.request.post(`${BACKEND}/auth/login`, {
    data: { username: USERNAME, password: PASSWORD, clientId: CLIENT_ID, grantType: 'password', tenantId: '000000' }
  });
  const body = await res.json();
  if (body.code !== 200) throw new Error(`登录失败: ${JSON.stringify(body).slice(0, 200)}`);
  return body.data.access_token;
}

const browser = await chromium.launch({
  headless: true,
  ...(process.env.PERF_CHROME ? { executablePath: process.env.PERF_CHROME } : {})
});
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(() => {
    window.wfLongTasks = [];
    try {
      new PerformanceObserver(list => {
        list.getEntries().forEach(entry => {
          window.wfLongTasks.push({ start: Math.round(entry.startTime), duration: Math.round(entry.duration) });
        });
      }).observe({ entryTypes: ['longtask'] });
    } catch {
      /* 浏览器不支持时留空，不伪造数据 */
    }
  });

  const token = await login(await ctx.newPage());
  const page = await ctx.newPage();
  page.on('console', msg => {
    const text = msg.text();
    if (text.includes('wf-diag') || text.includes('[FormBody]')) consoleMessages.push(text.slice(0, 500));
  });
  page.on('pageerror', err => pageErrors.push(String(err).slice(0, 500)));
  page.on('request', req => {
    const type = req.resourceType();
    if (type === 'xhr' || type === 'fetch') {
      const url = new URL(req.url());
      network.push({
        path: url.pathname + url.search,
        method: req.method(),
        startMs: startedAt ? Date.now() - startedAt : -1,
        endMs: 0
      });
    }
  });
  page.on('response', res => {
    const type = res.request().resourceType();
    if (type !== 'xhr' && type !== 'fetch') return;
    const url = new URL(res.url());
    const path = url.pathname + url.search;
    const item = network.findLast(n => n.path === path && n.endMs === 0);
    if (item) {
      item.status = res.status();
      item.endMs = Date.now() - startedAt;
    }
  });
  page.on('requestfinished', req => {
    const type = req.resourceType();
    if (type !== 'xhr' && type !== 'fetch') return;
    const url = new URL(req.url());
    const path = url.pathname + url.search;
    const item = network.findLast(n => n.path === path && n.endMs === 0);
    if (item) {
      item.status ||= 200;
      item.endMs = Date.now() - startedAt;
    }
  });

  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.evaluate(async t => {
    const auth = await import('/src/store/modules/auth/shared.ts');
    auth.setToken(t);
  }, token);

  network.length = 0;
  startedAt = Date.now();
  await page.goto(DETAIL_URL, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForSelector('.wf-detail-wrap', { timeout: 90000 });
  const wrapMs = Date.now() - startedAt;
  await page.waitForSelector('.wf-formcreate-renderer', { timeout: 90000 });
  const formMs = Date.now() - startedAt;
  await page.waitForTimeout(2500);

  const measured = await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0] || {};
    const resources = performance
      .getEntriesByType('resource')
      .filter(e => e.name.includes(':8083') || e.initiatorType === 'fetch' || e.initiatorType === 'xmlhttprequest')
      .map(e => {
        const url = new URL(e.name);
        return {
          path: url.pathname + url.search,
          startMs: Math.round(e.startTime),
          endMs: Math.round(e.responseEnd),
          durationMs: Math.round(e.duration),
          encodedBytes: e.encodedBodySize || 0
        };
      })
      .sort((a, b) => a.startMs - b.startMs);
    return {
      nav: {
        domContentLoadedMs: Math.round(nav.domContentLoadedEventEnd || 0),
        loadEventMs: Math.round(nav.loadEventEnd || 0),
        responseEndMs: Math.round(nav.responseEnd || 0)
      },
      resources,
      longTasks: window.wfLongTasks || [],
      domNodes: document.querySelectorAll('*').length
    };
  });

  let stepCheck = null;
  if (process.env.PERF_CHECK_STEP === '1') {
    const before = network.length;
    const step = page.locator('.wf-naive-steps .n-step').nth(1);
    if (await step.count()) {
      await step.click();
      await page.waitForTimeout(1500);
      stepCheck = {
        clicked: true,
        newFormDataCalls: network.slice(before).filter(n => n.path.includes('/workflow/formdata/load')).length,
        newProfileCalls: network.slice(before).filter(n => n.path.includes('/workflow/process/instance/profile')).length
      };
    }
  }

  const result = {
    url: DETAIL_URL,
    startedAt,
    wrapMs,
    formMs,
    totalMs: Date.now() - startedAt,
    ...measured,
    network,
    stepCheck,
    consoleMessages,
    pageErrors
  };
  writeFileSync(OUT, JSON.stringify(result, null, 2), 'utf8');
  console.log(
    JSON.stringify(
      {
        out: OUT,
        wrapMs,
        formMs,
        totalMs: result.totalMs,
        backendCalls: network.filter(r => r.startMs >= 0 && r.endMs > 0).length,
        backendTotalMs: network
          .filter(r => r.startMs >= 0 && r.endMs > 0)
          .reduce((sum, r) => sum + r.endMs - r.startMs, 0),
        longTasks: measured.longTasks.length,
        longTaskMaxMs: measured.longTasks.reduce((max, t) => Math.max(max, t.duration), 0),
        domNodes: measured.domNodes,
        stepCheck,
        pageErrors: pageErrors.length
      },
      null,
      2
    )
  );
} finally {
  await browser.close();
}
