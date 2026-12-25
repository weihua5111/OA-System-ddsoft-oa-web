import process from 'node:process';
import { type APIRequestContext, type Page, type Route, expect, test } from '@playwright/test';

/**
 * WEB-AI-01-03 双轨 Parity 与恶意 Schema 门禁（真机浏览器）。
 * 通过 Vite dev server 直接加载契约模块，不依赖并行线路由与真实租户数据；
 * 在真实 DOM 中按渲染计划重建文本节点，验证脚本/外链不会进入页面。
 */
const HARNESS_URL = '/ai-native-shell-harness.html';
const HARNESS_HTML = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>AI Native Shell Harness</title></head>
<body><div id="result"></div><script type="module">
  const c = await import('/src/views/_business/ai-native-shell/contract.ts');
  const a = await import('/src/views/_business/ai-native-shell/adapter.ts');
  window.aiNativeProbe = {
    validate: c.validateShellSchema,
    plan: c.buildRenderPlan,
    dual: c.projectDualTrack,
    handoff: c.resolveHandoff,
    adapt: a.adaptBackendSchema,
    decisions: a.derivePolicyDecisions,
    render(schema) {
      const host = document.getElementById('result');
      host.replaceChildren();
      const p = c.buildRenderPlan(schema);
      for (const node of p.nodes) {
        const el = document.createElement('div');
        el.className = 'ans-node';
        el.textContent = [node.title, node.label, node.text, node.value].filter(v => v !== undefined).join(' ');
        host.append(el);
      }
      return { count: p.nodes.length, errors: p.errors, html: host.innerHTML };
    }
  };
</script></body></html>`;

const VALID_SCHEMA = {
  uiSchemaId: 'ai-native-workbench',
  fallback: { classicRoute: '/workbench' },
  component: 'page',
  children: [
    { component: 'section', title: '待办概览', children: [{ component: 'stat', label: '任务数', value: 12 }] },
    {
      component: 'form',
      title: '发起任务',
      children: [
        { component: 'input', name: 'goal', label: '目标' },
        { component: 'button', label: '交给智能体执行', action: 'agent.task.create', payload: { riskLevel: 3 } }
      ]
    }
  ]
};

// 允许在预装 Chrome 的环境指定可执行文件，避免强依赖 Playwright 自带浏览器与 ffmpeg 版本
test.use({
  video: 'off',
  trace: 'off',
  screenshot: 'off',
  launchOptions: process.env.PLAYWRIGHT_CHROME_EXECUTABLE
    ? { executablePath: process.env.PLAYWRIGHT_CHROME_EXECUTABLE }
    : {}
});

test.beforeEach(async ({ page }) => {
  await page.route(`**${HARNESS_URL}`, route =>
    route.fulfill({ contentType: 'text/html; charset=utf-8', body: HARNESS_HTML })
  );
});

test('真机浏览器：白名单渲染计划产出确定性文本节点', async ({ page }: { page: Page }) => {
  await page.goto(HARNESS_URL);
  await page.waitForFunction(() => Boolean((window as any).aiNativeProbe));
  const result = await page.evaluate(schema => (window as any).aiNativeProbe.render(schema), VALID_SCHEMA);
  expect(result.errors).toEqual([]);
  expect(result.count).toBeGreaterThan(3);
  expect(result.html).toContain('待办概览');
  expect(result.html).toContain('交给智能体执行');
  expect(result.html).not.toContain('<script');
});

test('E-SEC：恶意 Schema 在真机浏览器不产生 DOM 注入', async ({ page }: { page: Page }) => {
  await page.goto(HARNESS_URL);
  await page.waitForFunction(() => Boolean((window as any).aiNativeProbe));
  const injected: string[] = [];
  await page.exposeFunction('__ansInjected', (v: string) => injected.push(v));

  const payloads = [
    { component: 'text', text: '<script>window.__ansInjected("xss")</script>' },
    { component: 'text', text: '<img src=x onerror="window.__ansInjected(\'err\')">' },
    // eslint-disable-next-line no-script-url -- 恶意载荷样本，用于验证白名单拒绝脚本协议而非执行
    { component: 'text', text: 'javascript:window.__ansInjected("proto")' },
    { component: 'text', html: '<iframe src="https://evil.example"></iframe>' },
    { component: 'button', label: '越权', action: 'system.user.delete' }
  ];
  for (const child of payloads) {
    const result = await page.evaluate(schema => (window as any).aiNativeProbe.render(schema), {
      ...VALID_SCHEMA,
      children: [child]
    });
    expect(result.errors.length, JSON.stringify(child)).toBeGreaterThan(0);
    expect(result.count, JSON.stringify(child)).toBe(0);
    expect(result.html, JSON.stringify(child)).toBe('');
  }
  expect(injected).toEqual([]);
  expect(await page.locator('iframe, script[src]').count()).toBe(0);
});

test('E-PARITY：同源双轨投影与人工接手上下文一致', async ({ page }: { page: Page }) => {
  await page.goto(HARNESS_URL);
  await page.waitForFunction(() => Boolean((window as any).aiNativeProbe));
  const left = await page.evaluate(schema => (window as any).aiNativeProbe.dual(schema), VALID_SCHEMA);
  const right = await page.evaluate(
    schema => (window as any).aiNativeProbe.dual(JSON.parse(JSON.stringify(schema))),
    VALID_SCHEMA
  );
  expect(left).toEqual(right);
  expect(left.actions).toEqual(['agent.task.create']);

  const handoff = await page.evaluate(
    schema => (window as any).aiNativeProbe.handoff(schema, 'AI 超时', { goal: '整理周报' }),
    VALID_SCHEMA
  );
  expect(handoff.classicRoute).toBe('/workbench');
  expect(handoff.schemaId).toBe('ai-native-workbench');
  expect(handoff.formValues).toEqual({ goal: '整理周报' });
});

test('E-SEC：渲染器模板无 v-html 与 innerHTML 注入面', async ({ page }: { page: Page }) => {
  await page.goto(HARNESS_URL);
  const source = await (await page.request.get('/src/views/_business/ai-native-shell/AiNativeShell.vue')).text();
  expect(source).toContain('AiNativeShell');
  expect(source).not.toMatch(/v-html|innerHTML|dangerouslySetInnerHTML/);
});

/**
 * 双模式联调：
 *   · 默认 contract-stub：按 8083 真实端点契约（R{code,data,msg,success}、/auth/login 的
 *     grantType+clientId、/ui-schema/generate、/ui-schema/validate）本地桩取证，不伪称真后端；
 *   · AI_NATIVE_LIVE_BACKEND=1 且 8083 在线时走真实后端；测试账号与 clientId 只来自环境变量。
 */
const LIVE_BACKEND = process.env.AI_NATIVE_LIVE_BACKEND === '1';
const API_BASE = process.env.E2E_OA_BASE_URL || 'http://127.0.0.1:8083';
const SHELL_ROUTE = '/ai-native-shell';

interface BackendCredentials {
  username: string;
  password: string;
  clientId: string;
  tenantId: string;
}

function readCredentials(): BackendCredentials | null {
  const username = process.env.E2E_OA_USERNAME;
  const password = process.env.E2E_OA_PASSWORD;
  const clientId = process.env.E2E_OA_CLIENT_ID;
  if (!username || !password || !clientId) return null;
  return { username, password, clientId, tenantId: process.env.E2E_OA_TENANT_ID || '000000' };
}

function credentialsForMode(): BackendCredentials | null {
  if (LIVE_BACKEND) return readCredentials();
  // 契约桩专用占位值，非真实凭据
  return {
    username: process.env.E2E_OA_USERNAME || 'contract-stub-user',
    password: process.env.E2E_OA_PASSWORD || 'contract-stub',
    clientId: process.env.E2E_OA_CLIENT_ID || 'contract-stub-client',
    tenantId: process.env.E2E_OA_TENANT_ID || '000000'
  };
}

/** 与 8083 /ui-schema/generate 实际响应结构逐字段一致的契约桩数据 */
function stubGenerateData(intent: string) {
  return {
    schema: {
      component: 'page',
      title: 'AI 原生工作台',
      children: [
        {
          component: 'section',
          title: 'AI 工作台',
          children: [
            { component: 'stat', label: '任务类型', value: 'procurement' },
            { component: 'stat', label: '意图', value: intent },
            {
              component: 'button',
              label: '交给智能体执行',
              action: 'agent.task.create',
              payload: { taskType: 'procurement', goal: intent }
            }
          ]
        },
        {
          component: 'card',
          title: '引用来源',
          citationSource: 'knowledge',
          citationBinding: 'knowledge.search',
          references: []
        },
        {
          component: 'section',
          title: '传统页面回退',
          children: [{ component: 'button', action: 'none', fallbackRoute: '/workai/legacy', label: '打开经典页面' }]
        }
      ],
      fallbackRoute: '/workai/legacy'
    },
    renderMode: 'template',
    streaming: false,
    streamingNote: '非真实流式：一次性返回固定模板 Schema，chunks 仅为阶段标签占位，未接入 SSE/token 流',
    chunks: ['page', 'sections', 'actions', 'done'],
    citationSlot: { source: 'knowledge', binding: 'knowledge.search', populated: false },
    whitelistBound: true,
    actionBound: true,
    fallbackRoute: '/workai/legacy'
  };
}

const STUB_VALIDATE_DATA = {
  valid: true,
  errors: [],
  componentWhitelist: [
    'text',
    'table',
    'page',
    'input',
    'form',
    'tabs',
    'card',
    'button',
    'stat',
    'section',
    'select',
    'chart'
  ],
  actionWhitelist: [
    'digitalEmployee.list',
    'model.invoke',
    'memory.search',
    'agent.task.create',
    'none',
    'knowledge.search',
    'task.query',
    'workflow.run',
    'knowledge.ask'
  ],
  actionPolicySource: 'policy-kernel'
};

function jsonResponse(status: number, body: unknown) {
  return { status, contentType: 'application/json', body: JSON.stringify(body) };
}

async function fulfillContractStub(route: Route) {
  const req = route.request();
  const path = new URL(req.url()).pathname.replace(/^\/dev-api/, '');
  const auth = req.headers().authorization || '';
  const rawBody = req.postData();
  let body: Record<string, unknown> = {};
  if (rawBody) {
    try {
      body = JSON.parse(rawBody) as Record<string, unknown>;
    } catch {
      body = {};
    }
  }

  if (path === '/auth/login') {
    if (body.grantType !== 'password' || !body.clientId) {
      return route.fulfill(
        jsonResponse(400, { code: 400, data: null, msg: '认证权限类型不能为空, 认证客户端id不能为空', success: false })
      );
    }
    return route.fulfill(
      jsonResponse(200, {
        code: 200,
        data: { access_token: 'contract-stub-access-token', expires_in: 7200 },
        msg: '操作成功',
        success: true
      })
    );
  }
  if (path === '/auth/refresh') {
    return route.fulfill(
      jsonResponse(401, { code: 401, data: null, msg: '认证失败，无法访问系统资源', success: false })
    );
  }
  if (path === '/system/user/getInfo') {
    return route.fulfill(
      jsonResponse(200, {
        code: 200,
        data: {
          user: { userId: '1', username: 'contract-stub-user', name: '契约桩用户' },
          roles: ['admin'],
          permissions: ['system:config:list']
        },
        msg: '操作成功',
        success: true
      })
    );
  }
  if (path === '/system/menu/getRoutes') {
    return route.fulfill(jsonResponse(200, { code: 200, data: [], msg: '操作成功', success: true }));
  }
  if (path === '/ui-schema/generate') {
    if (!auth.startsWith('Bearer ')) {
      return route.fulfill(
        jsonResponse(401, { code: 401, data: null, msg: '认证失败，无法访问系统资源', success: false })
      );
    }
    const intent = typeof body.intent === 'string' ? body.intent : '';
    if (!intent.trim()) {
      return route.fulfill(
        jsonResponse(400, { code: 400, data: null, msg: 'UI_INTENT_REQUIRED: 意图不能为空', success: false })
      );
    }
    if (/javascript:|https?:\/\//i.test(intent)) {
      return route.fulfill(
        jsonResponse(400, { code: 400, data: null, msg: 'UI_MALICIOUS_INPUT: 意图包含危险内容', success: false })
      );
    }
    return route.fulfill(
      jsonResponse(200, { code: 200, data: stubGenerateData(intent), msg: '操作成功', success: true })
    );
  }
  if (path === '/ui-schema/validate') {
    if (!auth.startsWith('Bearer ')) {
      return route.fulfill(
        jsonResponse(401, { code: 401, data: null, msg: '认证失败，无法访问系统资源', success: false })
      );
    }
    return route.fulfill(jsonResponse(200, { code: 200, data: STUB_VALIDATE_DATA, msg: '操作成功', success: true }));
  }
  return route.fulfill(jsonResponse(200, { code: 200, data: {}, msg: '操作成功', success: true }));
}

interface BackendCallContext {
  page: Page;
  request: APIRequestContext;
}

interface BackendCallOptions {
  method: 'GET' | 'POST';
  path: string;
  data?: unknown;
  token?: string;
}

async function callBackend(
  ctx: BackendCallContext,
  options: BackendCallOptions
): Promise<{ status: number; body: Record<string, any> }> {
  const { page, request } = ctx;
  const { method, path, data, token } = options;
  if (LIVE_BACKEND) {
    const res = await request.fetch(`${API_BASE}${path}`, {
      method,
      data,
      headers: token ? { Authorization: token } : undefined
    });
    return { status: res.status(), body: (await res.json()) as Record<string, any> };
  }
  // 契约桩走页面同源 fetch，确保 page.route 同时覆盖浏览器与 API 取证请求
  return page.evaluate(
    async ({ method: m, path: p, data: d, token: t }) => {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (t) headers.Authorization = t;
      const res = await fetch(`http://localhost:9527/dev-api${p}`, {
        method: m,
        headers,
        body: d === undefined ? undefined : JSON.stringify(d)
      });
      return { status: res.status, body: (await res.json()) as Record<string, any> };
    },
    { method, path, data, token }
  );
}

test.beforeEach(async ({ page }) => {
  await page.route(`**${HARNESS_URL}`, route =>
    route.fulfill({ contentType: 'text/html; charset=utf-8', body: HARNESS_HTML })
  );
  if (!LIVE_BACKEND) {
    await page.route('**/dev-api/**', route => fulfillContractStub(route));
  }
});

async function loginBackend(ctx: BackendCallContext): Promise<string> {
  const creds = credentialsForMode();
  if (!creds) throw new Error('真实后端模式的测试账号凭证未通过环境变量提供');
  const res = await callBackend(ctx, {
    method: 'POST',
    path: '/auth/login',
    data: { ...creds, grantType: 'password' }
  });
  expect(res.status).toBe(200);
  expect(res.body.code).toBe(200);
  const token = res.body.data?.access_token;
  expect(typeof token).toBe('string');
  return `Bearer ${token}`;
}

test('E-API：登录 → generate → validate → 送入白名单渲染器', async ({ page, request }) => {
  test.skip(!credentialsForMode(), '真实后端模式未通过环境变量提供测试账号凭证，跳过联调');

  const ctx: BackendCallContext = { page, request };
  const auth = await loginBackend(ctx);
  const gen = await callBackend(ctx, {
    method: 'POST',
    path: '/ui-schema/generate',
    data: {
      intent: '为采购审批生成工作台',
      taskType: 'procurement'
    },
    token: auth
  });
  expect(gen.status).toBe(200);
  expect(gen.body.code).toBe(200);
  expect(gen.body.data?.schema?.component).toBe('page');
  expect(gen.body.data?.actionBound).toBe(true);
  expect(gen.body.data?.fallbackRoute).toBe('/workai/legacy');

  const val = await callBackend(ctx, {
    method: 'POST',
    path: '/ui-schema/validate',
    data: gen.body.data.schema,
    token: auth
  });
  expect(val.status).toBe(200);
  expect(val.body.data?.valid).toBe(true);
  expect(val.body.data?.actionPolicySource).toBe('policy-kernel');

  // 响应经与页面同一份适配层归一后送入渲染器，校验白名单、回退路由与高风险确认门禁
  await page.goto(HARNESS_URL);
  await page.waitForFunction(() => Boolean((window as any).aiNativeProbe));
  const rendered = await page.evaluate(
    ({ schema, fallbackRoute, policySource }) => {
      const ans = (window as any).aiNativeProbe;
      const adapted = ans.adapt(schema, fallbackRoute);
      const view = ans.render(adapted.schema);
      const decisions = ans.decisions(policySource);
      const plan = ans.plan(adapted.schema, decisions);
      return {
        valid: adapted.validation.valid,
        errors: adapted.validation.errors,
        fallbackRoute: adapted.validation.fallbackRoute,
        nodeCount: view.count,
        html: view.html,
        dual: ans.dual(adapted.schema),
        highRiskButton: plan.nodes.find(
          (n: { component: string; action?: string }) => n.component === 'button' && n.action === 'agent.task.create'
        )
      };
    },
    {
      schema: gen.body.data.schema,
      fallbackRoute: gen.body.data.fallbackRoute,
      policySource: val.body.data.actionPolicySource
    }
  );
  expect(rendered.valid).toBe(true);
  expect(rendered.errors).toEqual([]);
  expect(rendered.nodeCount).toBeGreaterThan(3);
  expect(rendered.html).toContain('交给智能体执行');
  expect(rendered.fallbackRoute).toBe('/workai/legacy');
  expect(rendered.dual.actions).toContain('agent.task.create');
  expect(rendered.highRiskButton?.confirmRequired).toBe(true);

  // 恶意意图必须被拒绝，前端不接收该响应
  const malicious = await callBackend(ctx, {
    method: 'POST',
    path: '/ui-schema/generate',
    data: {
      // eslint-disable-next-line no-script-url -- 恶意意图样本，用于验证后端 UI_MALICIOUS_INPUT 拒绝规则
      intent: 'javascript:alert(1)',
      taskType: 'x'
    },
    token: auth
  });
  expect(malicious.status).toBeGreaterThanOrEqual(400);
  expect(String(malicious.body.msg || '')).toContain('UI_MALICIOUS_INPUT');
});

test('E-ROUTE：打开 /ai-native-shell 渲染 AiNativeShell 并保留确认门禁', async ({ page }) => {
  test.skip(!credentialsForMode(), '真实后端模式未通过环境变量提供测试账号凭证，跳过联调');
  // 冷启动整屏页需经 Vite 转译完整路由与视图依赖图，放宽本用例总超时
  test.setTimeout(90000);

  await page.goto('/login', { waitUntil: 'domcontentloaded' });
  // 登录按钮文案为「登 录」（含排版空格），用正则兼容
  await page.getByRole('button', { name: /^登\s*录$/ }).click();
  await page.waitForURL(url => !url.pathname.startsWith('/login'), { timeout: 20000 });

  await page.goto(SHELL_ROUTE, { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.ans-page-title')).toBeVisible({ timeout: 60000 });
  await expect(page.locator('.ans-root')).toBeVisible();
  await expect(page.locator('.ans-bar-title')).toContainText('AI 原生工作台');
  await expect(page.locator('.ans-page-status')).toHaveCount(0);
  await expect(page.locator('.ans-alert')).toHaveCount(0);
  await expect(page.locator('.ans-tag')).toContainText('AI 可用');

  const actionButton = page.getByRole('button', { name: '交给智能体执行' });
  await expect(actionButton).toBeVisible();
  await actionButton.click();
  await expect(page.locator('.ans-confirm[role="alertdialog"]')).toBeVisible();
  await page.getByRole('button', { name: '取消' }).click();
  await expect(page.locator('.ans-confirm')).toHaveCount(0);
  await expect(page.locator('.ans-page-receipt')).toHaveCount(0);

  await actionButton.click();
  await page.getByRole('button', { name: '确认执行' }).click();
  await expect(page.locator('.ans-confirm')).toHaveCount(0);
  await expect(page.locator('.ans-page-receipt')).toContainText('已通过门禁：agent.task.create');
});
