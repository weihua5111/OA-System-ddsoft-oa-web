import { readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { type Page, type Route, expect, test } from '@playwright/test';
import { ACTION_WHITELIST } from '../../src/views/_business/ai-native-shell/contract';
import {
  D5_TASK_CARDS,
  buildD5RawSchema,
  resolveD5Intent
} from '../../src/views/_business/ai-native-shell/d5Projection';

/**
 * D5 双轨前端 E2E：真实浏览器挂载 D5CapabilityEntry.vue，
 * 以 page.route('**\/dev-api/**') 注入与后端契约同源的确定性响应，
 * 校验八卡传统路由与 AI 投影同源共存、L3 二次确认、人工接手与零 Vue 运行时错误。
 * 直接经 Vite 加载组件模块，不依赖并行线路由文件与真实租户数据。
 */
const HARNESS_URL = '/d5-ai-native-harness.html';
const HARNESS_HTML = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>D5 AI Native Harness</title></head>
<body><div id="app"></div><script type="module">
  const { createApp, h, ref } = await import('/node_modules/.vite/deps/vue.js');
  const { default: D5CapabilityEntry } = await import('/src/views/_business/ai-native-shell/D5CapabilityEntry.vue');
  const { D5_TASK_CARDS, projectD5Capability, resolveD5Intent } = await import('/src/views/_business/ai-native-shell/d5Projection.ts');
  const { adaptBackendSchema } = await import('/src/views/_business/ai-native-shell/adapter.ts');
  const { projectDualTrack } = await import('/src/views/_business/ai-native-shell/contract.ts');
  const state = ref({ aiAvailable: true, policySource: '', failureReason: '', lastAction: '', lastHandoff: null, lastFallback: '' });
  createApp({
    setup() {
      return () => h(D5CapabilityEntry, {
        policySource: state.value.policySource,
        aiAvailable: state.value.aiAvailable,
        failureReason: state.value.failureReason,
        onAction: payload => { state.value.lastAction = payload.action; },
        onHandoff: ctx => { state.value.lastHandoff = ctx; },
        onFallback: route => { state.value.lastFallback = route; }
      });
    }
  }).mount('#app');
  window.d5Probe = {
    state,
    cards: D5_TASK_CARDS,
    async loadBackend(intent) {
      const genRes = await fetch('/dev-api/ui-schema/generate', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ intent })
      });
      const gen = await genRes.json();
      if (!genRes.ok || gen.code !== 200) {
        state.value.aiAvailable = false;
        state.value.failureReason = 'AI 服务不可用';
        return { ok: false };
      }
      const valRes = await fetch('/dev-api/ui-schema/validate', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(gen.data.schema)
      });
      const val = await valRes.json();
      state.value.policySource = val.data?.actionPolicySource || '';
      state.value.aiAvailable = Boolean(val.data?.valid);
      state.value.failureReason = val.data?.valid ? '' : 'AI 服务不可用';
      const adapted = adaptBackendSchema(gen.data.schema, gen.data.fallbackRoute);
      const matched = resolveD5Intent(intent);
      return {
        ok: true,
        fallbackRoute: adapted.validation.fallbackRoute,
        backendDual: projectDualTrack(adapted.schema),
        cardDual: matched ? projectD5Capability(matched.card.taskId, state.value.policySource).dualTrack : null,
        cardRoute: matched?.classicRoute || null
      };
    }
  };
</script></body></html>`;

const ok = (data: unknown) => JSON.stringify({ code: 200, msg: 'ok', data });

test.use({
  video: 'off',
  trace: 'off',
  screenshot: 'off',
  launchOptions: process.env.PLAYWRIGHT_CHROME_EXECUTABLE
    ? { executablePath: process.env.PLAYWRIGHT_CHROME_EXECUTABLE }
    : {}
});

interface MockOptions {
  aiAvailable?: boolean;
}

function stubGenerate(req: Route) {
  let body: Record<string, unknown> = {};
  try {
    body = JSON.parse(req.request().postData() || '{}') as Record<string, unknown>;
  } catch {
    body = {};
  }
  const intent = typeof body.intent === 'string' ? body.intent : '';
  const matched = resolveD5Intent(intent);
  if (matched) {
    return ok({
      schema: buildD5RawSchema(matched.card),
      fallbackRoute: matched.card.fallback.classicRoute,
      renderMode: 'template',
      whitelistBound: true,
      actionBound: true
    });
  }
  return ok({
    schema: {
      component: 'page',
      title: 'AI 原生工作台',
      children: [
        { component: 'button', label: '交给智能体执行', action: 'agent.task.create', payload: { riskLevel: 3 } }
      ],
      fallbackRoute: '/workbench'
    },
    fallbackRoute: '/workbench',
    renderMode: 'template'
  });
}

async function mockApis(page: Page, options: MockOptions = {}) {
  const aiAvailable = options.aiAvailable !== false;
  await page.route(`**${HARNESS_URL}`, route =>
    route.fulfill({ contentType: 'text/html; charset=utf-8', body: HARNESS_HTML })
  );
  await page.route('**/dev-api/**', async route => {
    const url = route.request().url();
    const method = route.request().method();
    const reqPath = new URL(url).pathname.replace(/^\/dev-api/, '');

    if (url.includes('/auth/login') || url.includes('/auth/refresh')) {
      return route.fulfill({
        contentType: 'application/json',
        body: ok({ access_token: 'e2e-token', expire_in: 7200, client_id: 'e2e', openid: '1' })
      });
    }
    if (url.includes('/auth/code'))
      return route.fulfill({ contentType: 'application/json', body: ok({ captchaEnabled: false }) });
    if (url.includes('/auth/tenant/list'))
      return route.fulfill({ contentType: 'application/json', body: ok({ tenantEnabled: false, voList: [] }) });
    if (url.includes('/system/loginSettings')) return route.fulfill({ contentType: 'application/json', body: ok({}) });
    if (url.includes('/system/user/getInfo')) {
      return route.fulfill({
        contentType: 'application/json',
        body: ok({
          user: {
            userId: 1,
            userName: 'admin',
            nickName: '管理员',
            roles: [{ roleKey: 'superadmin', roleName: '超级管理员' }]
          },
          roles: ['superadmin'],
          permissions: ['*:*:*']
        })
      });
    }
    if (url.includes('/system/menu/getRouters') || url.includes('/system/menu/getRoutes')) {
      return route.fulfill({ contentType: 'application/json', body: ok([]) });
    }
    if (reqPath === '/ui-schema/generate') {
      if (!aiAvailable)
        return route.fulfill({
          status: 503,
          contentType: 'application/json',
          body: JSON.stringify({ code: 503, msg: 'AI 服务不可用', data: null })
        });
      return route.fulfill({ contentType: 'application/json', body: stubGenerate(route) });
    }
    if (reqPath === '/ui-schema/validate') {
      return route.fulfill({
        contentType: 'application/json',
        body: ok({
          valid: aiAvailable,
          errors: aiAvailable ? [] : ['AI 服务不可用'],
          componentWhitelist: [
            'page',
            'section',
            'card',
            'stat',
            'table',
            'form',
            'input',
            'select',
            'button',
            'text',
            'tabs',
            'chart'
          ],
          actionWhitelist: [...ACTION_WHITELIST],
          actionPolicySource: 'policy-kernel'
        })
      });
    }
    if (method !== 'GET') return route.fulfill({ contentType: 'application/json', body: ok(true) });
    return route.fulfill({ contentType: 'application/json', body: ok({ rows: [], total: 0, records: [], list: [] }) });
  });
}

function collectVueErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', e => {
    if (!e.message.includes('演示数据集')) errors.push(e.message);
  });
  page.on('console', m => {
    if (m.type() === 'error' && (m.text().includes('[Vue Error]') || m.text().includes('Uncaught')))
      errors.push(m.text());
  });
  return errors;
}

test.describe('D5 AI 原生双轨投影 E2E', () => {
  test.beforeEach(async ({ page }) => {
    await mockApis(page);
  });

  test('D5 八卡：AI 投影与八条真实经典路由同源双轨共存且零 Vue 运行时错误', async ({ page }) => {
    const runtimeErrors = collectVueErrors(page);
    const routerSource = readFileSync(path.resolve(process.cwd(), 'src/router/routes/index.ts'), 'utf8');
    await page.goto(HARNESS_URL);
    await page.waitForFunction(() => Boolean((window as any).d5Probe));
    await expect(page.locator('.d5-card')).toHaveCount(8);

    for (const card of D5_TASK_CARDS) {
      const segments = card.fallback.classicRoute.split('/').filter(Boolean);
      const leaf = segments[segments.length - 1];
      const parentPath = `/${segments[0]}`;
      const hasRealRoute =
        routerSource.includes(`path: '${card.fallback.classicRoute}'`) ||
        (routerSource.includes(`path: '${parentPath}'`) && routerSource.includes(`path: '${leaf}'`));
      expect(hasRealRoute, `${card.taskId} 经典路由 ${card.fallback.classicRoute} 未在真实路由表登记`).toBe(true);

      const backend = await page.evaluate(intent => (window as any).d5Probe.loadBackend(intent), card.intent);
      expect(backend.ok, card.taskId).toBe(true);
      expect(backend.fallbackRoute, card.taskId).toBe(card.fallback.classicRoute);
      expect(backend.cardRoute, card.taskId).toBe(card.fallback.classicRoute);
      expect(backend.backendDual.actions, card.taskId).toEqual(card.actions.map(a => a.action));
      expect(backend.cardDual, card.taskId).toEqual(backend.backendDual);

      await page.locator('.d5-card', { hasText: card.taskId }).click();
      await expect(page.locator('.d5-projection')).toHaveAttribute('data-d5-card', card.taskId);
      await expect(page.locator('.ans-tag')).toContainText('AI 可用');
      await expect(page.locator('.ans-sig')).toContainText(`${card.actions.length} 个动作`);
      await expect(page.locator('.d5-projection')).toHaveAttribute('data-classic-route', card.fallback.classicRoute);
      for (const action of card.actions) {
        await expect(page.locator(`.ans-action button[data-action="${action.action}"]`)).toBeVisible();
      }
    }
    expect(runtimeErrors).toEqual([]);
  });

  test('D5 L3 写操作：后端策略来源的二次确认组件阻止越权直写', async ({ page }) => {
    const runtimeErrors = collectVueErrors(page);
    await page.goto(HARNESS_URL);
    await page.waitForFunction(() => Boolean((window as any).d5Probe));
    const backend = await page.evaluate(intent => (window as any).d5Probe.loadBackend(intent), '查询项目');
    expect(backend.ok).toBe(true);

    const l3Button = page.locator('.ans-action button[data-action="d50101.project.status.transit"]');
    await expect(l3Button).toContainText('迁移项目状态');
    await l3Button.click();
    await expect(page.locator('.ans-confirm[role="alertdialog"]')).toBeVisible();
    await expect(page.locator('.ans-confirm')).toContainText('d50101.project.status.transit');
    await expect(page.locator('.ans-risk')).toContainText('需确认');
    await page.getByRole('button', { name: '取消' }).click();
    await expect(page.locator('.ans-confirm')).toHaveCount(0);
    expect(await page.evaluate(() => (window as any).d5Probe.state.value.lastAction)).toBe('');

    await l3Button.click();
    await page.getByRole('button', { name: '确认执行' }).click();
    await expect(page.locator('.ans-confirm')).toHaveCount(0);
    expect(await page.evaluate(() => (window as any).d5Probe.state.value.lastAction)).toBe(
      'd50101.project.status.transit'
    );
    expect(runtimeErrors).toEqual([]);
  });

  test('D5 AI 不可用：一键人工接手携带上下文回到任务卡经典页面', async ({ page }) => {
    await page.unroute('**/dev-api/**');
    await mockApis(page, { aiAvailable: false });
    const runtimeErrors = collectVueErrors(page);
    await page.goto(HARNESS_URL);
    await page.waitForFunction(() => Boolean((window as any).d5Probe));
    const backend = await page.evaluate(intent => (window as any).d5Probe.loadBackend(intent), '查询项目');
    expect(backend.ok).toBe(false);

    await expect(page.locator('.ans-alert[role="alert"]')).toBeVisible();
    await page.getByRole('button', { name: '人工接手' }).click();
    const state = await page.evaluate(() => (window as any).d5Probe.state.value);
    expect(state.lastHandoff).toMatchObject({ classicRoute: '/pm/projects', schemaId: 'd5-pm-core' });
    expect(state.lastFallback).toBe('/pm/projects');
    expect(runtimeErrors).toEqual([]);
  });

  test('D5 意图映射：命中已注册 Action 并可回到对应经典路由', async ({ page }) => {
    const runtimeErrors = collectVueErrors(page);
    await page.goto(HARNESS_URL);
    await page.waitForFunction(() => Boolean((window as any).d5Probe));
    await page.getByPlaceholder('输入意图，如：查询项目 / 指标归因').fill('指标归因');
    await page.getByRole('button', { name: '匹配意图' }).click();
    await expect(page.locator('.d5-entry-match')).toContainText('d50402.indicator.anomaly');
    await expect(page.locator('.d5-projection')).toHaveAttribute('data-d5-card', 'D5-04-02');
    await expect(page.locator('.ans-action button[data-action="d50402.indicator.anomaly"]')).toBeVisible();

    await page.getByRole('button', { name: '打开经典页面' }).click();
    const state = await page.evaluate(() => (window as any).d5Probe.state.value);
    expect(state.lastHandoff.classicRoute).toBe('/indicator/monitor');
    expect(state.lastFallback).toBe('/indicator/monitor');
    expect(runtimeErrors).toEqual([]);
  });
});
