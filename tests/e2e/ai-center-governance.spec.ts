import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { type Page, expect as baseExpect, test } from '@playwright/test';

/**
 * AI 治理中心（/ai/dashboard 治理总览 · /ai/system-registry · /ai/fde-delivery）常驻真机用例。
 * 20261226-chenweihua：
 * 1) 确定性用例用 page.route 注入与后端契约同构的响应，验证指标、筛选、页签与空态；
 * 2) 403 用例改写真实 getInfo 响应（去掉 ai:* 权限、清空角色），验证非管理员降级而不落盘任何账号资料；
 * 3) 真实数据用例不拦截接口，仅验证页面在真实后端下可渲染、无组件解析错误、无横向溢出。
 * 依赖本地开发服务（webServer 或已运行的 9527）与 .env.dev.local 的开发自动登录；
 * 未配置自动登录的环境（如 CI）自动跳过，不产生假红灯。
 */
const AUTO_LOGIN_FILE = path.resolve(process.cwd(), '.env.dev.local');
const HAS_DEV_AUTO_LOGIN =
  existsSync(AUTO_LOGIN_FILE) && /^VITE_AUTO_LOGIN=Y\s*$/m.test(readFileSync(AUTO_LOGIN_FILE, 'utf8'));

// 首次访问会触发 Vite 按需编译 + 开发自动登录（login → refresh/establish → getInfo），冷启动可达十余秒
test.describe.configure({ timeout: 120_000 });
const expect = baseExpect.configure({ timeout: 20_000 });

test.use({
  video: 'off',
  trace: 'off',
  screenshot: 'off',
  launchOptions: process.env.PLAYWRIGHT_CHROME_EXECUTABLE
    ? { executablePath: process.env.PLAYWRIGHT_CHROME_EXECUTABLE }
    : {}
});

test.beforeEach(() => {
  test.skip(!HAS_DEV_AUTO_LOGIN, '未配置 .env.dev.local 的开发自动登录，跳过 AI 治理中心真机用例');
});

const ok = (data: unknown) => ({
  status: 200,
  contentType: 'application/json; charset=utf-8',
  body: JSON.stringify({ code: 200, msg: 'ok', data })
});

const ACTIONS = [
  {
    action: 'crm.customer.query',
    version: '1.0.0',
    display_name: '客户查询',
    risk: 'L1',
    agent_allowed: true,
    capability_type: 'QUERY'
  },
  {
    action: 'crm.customer.update',
    version: '1.0.0',
    display_name: '客户更新',
    risk: 'L2',
    agent_allowed: true,
    requires_confirmation: false,
    capability_type: 'COMMAND'
  },
  {
    action: 'form.submit',
    version: '1.0.0',
    display_name: '表单提交',
    risk: 'L3',
    agent_allowed: true,
    requires_confirmation: true,
    capability_type: 'COMMAND'
  },
  {
    action: 'file.delete',
    version: '1.0.0',
    display_name: '文件删除',
    risk: 'L4',
    agent_allowed: false,
    requires_human_approval: true,
    capability_type: 'COMMAND'
  }
];

const ONTOLOGY = [
  { definitionId: 'o1', kind: 'OBJECT', code: 'crm.customer', version: '1.0.0', displayName: '客户', status: 'ACTIVE' },
  { definitionId: 'o2', kind: 'OBJECT', code: 'crm.contract', version: '1.0.0', displayName: '合同', status: 'DRAFT' },
  { definitionId: 'o3', kind: 'GLOSSARY', code: 'crm.lead', version: '1.0.0', displayName: '线索', status: 'ACTIVE' }
];

const MESH_AGENTS = [
  {
    agentId: 'm1',
    code: 'mesh-a1',
    name: 'Mesh 智能体 A1',
    capabilities: ['crm.customer.query', 'form.submit'],
    permissions: ['crm.customer.query'],
    owner: '交付组',
    status: 'ACTIVE',
    version: '1.0.0'
  }
];

const AGENTS = [
  {
    id: 'a1',
    code: 'agent-a1',
    name: '客户跟进助手',
    status: 'PUBLISHED',
    skillIds: ['s1'],
    toolCodes: ['crm.customer.query', 'form.submit'],
    knowledgeIds: ['k1']
  },
  {
    id: 'a2',
    code: 'agent-a2',
    name: '财务助手',
    status: 'DRAFT',
    skillIds: [],
    toolCodes: [],
    knowledgeIds: []
  }
];

const SKILLS = [{ id: 's1', name: '合同比对', version: '1.0', status: 'ACTIVE' }];

const TOOLS = [
  {
    code: 'crm.customer.query',
    name: '客户查询',
    enabled: true,
    requiresApproval: false,
    agentCount: '1'
  },
  {
    code: 'form.submit',
    name: '表单提交',
    enabled: true,
    requiresApproval: true,
    agentCount: '1'
  },
  {
    code: 'file.delete',
    name: '文件删除',
    enabled: false,
    requiresApproval: true,
    agentCount: '0'
  }
];

const ACL_RULES = [
  { id: 'r1', subjectType: 'ROLE', subjectId: '1', toolCode: 'crm.customer.query', effect: 'ALLOW', remark: '' },
  { id: 'r2', subjectType: 'ROLE', subjectId: '2', toolCode: 'file.delete', effect: 'DENY', remark: '' }
];

const USAGE = {
  summary: {
    calls: '100',
    failedRuns: '4',
    tokens: '2000',
    cost: '12.5',
    avgDurationMs: '900',
    activeUsers: '2',
    activeAgents: '2'
  },
  byModel: [],
  byAgent: [{ name: '客户跟进助手', calls: '100', tokens: '1000', cost: '5', failed: '10' }],
  byUser: [],
  byDept: [
    { name: '法务部', calls: '60', tokens: '1200', cost: '8.0', failed: '2' },
    { name: '市场部', calls: '40', tokens: '600', cost: '4.5', failed: '2' }
  ],
  byDate: [],
  failures: []
};

const DASHBOARD = {
  summary: {
    agentTotal: 2,
    agentPublished: 1,
    todayRuns: 5,
    todayUsers: 2,
    todayFailed: 0,
    todayTokens: 100,
    todayCost: 1,
    todayTools: 3,
    pendingApprovals: 2,
    knowledgeTotal: 1
  },
  trend: []
};

const STATS = {
  calls: '100',
  replays: '2',
  denied: '1',
  avgGatewayOverheadMs: '1.5',
  budgetOverheadRatio: '0.01',
  specManifestCount: '4'
};

/** 治理中心依赖的全部接口注入确定性夹具；返回后任意数据源均为受控数据 */
async function mockCenterData(page: Page): Promise<void> {
  await page.route('**/dev-api/action/manifest**', route =>
    route.fulfill(ok({ total: ACTIONS.length, sourceOfTruth: 'e2e-fixture', actions: ACTIONS }))
  );
  await page.route('**/dev-api/action/stats**', route => route.fulfill(ok(STATS)));
  await page.route('**/dev-api/ontology/registry**', route => route.fulfill(ok(ONTOLOGY)));
  await page.route('**/dev-api/agent-mesh/agents**', route => route.fulfill(ok(MESH_AGENTS)));
  await page.route('**/dev-api/workai/admin/agent**', route => route.fulfill(ok(AGENTS)));
  await page.route('**/dev-api/workai/admin/skill**', route => route.fulfill(ok(SKILLS)));
  await page.route('**/dev-api/workai/admin/capability**', route => route.fulfill(ok(TOOLS)));
  await page.route('**/dev-api/workai/admin/acl**', route => route.fulfill(ok(ACL_RULES)));
  await page.route('**/dev-api/workai/admin/usage**', route => route.fulfill(ok(USAGE)));
  await page.route('**/dev-api/workai/admin/dashboard**', route => route.fulfill(ok(DASHBOARD)));
}

test('系统接入台账：确定性数据渲染 KPI、页签与筛选联动', async ({ page }) => {
  await mockCenterData(page);
  await page.goto('/ai/system-registry');

  await expect(page.locator('h1.reg-title')).toHaveText('系统接入台账');
  const kpi = (label: string) => page.locator('.reg-kpi', { hasText: label });
  await expect(kpi('接入业务域').locator('.reg-kpi-value')).toHaveText('3');
  await expect(kpi('接入业务域').locator('.reg-kpi-sub')).toContainText('已注册能力 4 项');
  await expect(kpi('Agent 可调用').locator('.reg-kpi-value')).toHaveText('3');
  await expect(kpi('Agent 可调用').locator('.reg-kpi-sub')).toContainText('占比 75%');
  await expect(kpi('受控写入').locator('.reg-kpi-value')).toHaveText('2');
  await expect(kpi('高风险 L3+').locator('.reg-kpi-value')).toHaveText('2');

  // 默认页签「业务域汇总」：crm 2 项、form/file 各 1 项
  const domainPane = page.locator('.n-tab-pane').filter({ hasText: '客户关系' });
  await expect(domainPane).toContainText('客户关系');
  await expect(domainPane).toContainText('表单');
  await expect(domainPane).toContainText('文件');

  // 能力明细 + 风险徽章中文/原始映射
  await page.locator('.n-tabs-tab', { hasText: '能力明细' }).click();
  await expect(page.getByText('crm.customer.query')).toBeVisible();
  await expect(page.getByText('file.delete')).toBeVisible();

  // 关键字筛选：仅筛选能力明细
  await page.getByPlaceholder('搜索动作编码或名称（仅筛选能力明细）').fill('删除');
  await expect(page.getByText('file.delete')).toBeVisible();
  await expect(page.getByText('crm.customer.query')).toBeHidden();
  await page.locator('.reg-filter-reset').click();
  await expect(page.getByText('crm.customer.query')).toBeVisible();

  // 语义资产页签：按 kind 汇总，激活数来自 status=ACTIVE
  await page.locator('.n-tabs-tab', { hasText: '语义资产' }).click();
  const ontologyPane = page.locator('.n-tab-pane').filter({ hasText: '业务对象' });
  await expect(ontologyPane).toContainText('术语');

  // Agent Mesh 页签：状态映射为中文「启用」
  await page.locator('.n-tabs-tab', { hasText: 'Agent Mesh' }).click();
  const meshPane = page.locator('.n-tab-pane').filter({ hasText: 'mesh-a1' });
  await expect(meshPane).toContainText('Mesh 智能体 A1');
  await expect(meshPane).toContainText('启用');
});

test('FDE 交付：场景台账、复用排行与能力健康按确定性数据渲染', async ({ page }) => {
  await mockCenterData(page);
  await page.goto('/ai/fde-delivery');

  await expect(page.locator('h1.fde-title')).toHaveText('FDE 场景与资产回流');
  const kpi = (label: string) => page.locator('.fde-kpi', { hasText: label });
  await expect(kpi('场景总数').locator('.fde-kpi-value')).toHaveText('2');
  await expect(kpi('场景总数').locator('.fde-kpi-sub')).toContainText('已发布 1 个');
  await expect(kpi('资产复用率').locator('.fde-kpi-value')).toHaveText('50%');
  await expect(kpi('近 30 天场景调用').locator('.fde-kpi-value')).toHaveText('100');
  await expect(kpi('近 30 天场景调用').locator('.fde-kpi-sub')).toContainText('失败 4 次');
  await expect(kpi('待我审批').locator('.fde-kpi-value')).toHaveText('2');

  // 场景台账：按调用量降序，成功率由 calls/failed 派生（100 与 10 → 90%），无调用显示 -
  const scenePane = page.locator('.fde-table-wrap');
  await expect(scenePane).toContainText('客户跟进助手');
  await expect(scenePane).toContainText('90%');
  await expect(scenePane).toContainText('财务助手');

  // 资产复用排行：技能按 agent.skillIds 引用计数，能力按 capability.agentCount
  const rank = page.locator('.fde-rank');
  await expect(rank).toContainText('合同比对');
  await expect(rank).toContainText('客户查询');
  await expect(rank).toContainText('表单提交');
  await expect(rank).not.toContainText('文件删除');

  // 能力健康：3 能力 / 2 启用 / 2 需审批 / 2 被引用 / 1 ACL 允许 / 1 ACL 拒绝
  const health = page.locator('.fde-health');
  const cell = (label: string) => health.locator('.fde-health-cell', { hasText: label });
  await expect(cell('能力总数').locator('.fde-health-num')).toHaveText('3');
  await expect(cell('已启用').locator('.fde-health-num')).toHaveText('2');
  await expect(cell('需审批').locator('.fde-health-num')).toHaveText('2');
  await expect(cell('被引用').locator('.fde-health-num')).toHaveText('2');
  await expect(cell('ACL 允许').locator('.fde-health-num')).toHaveText('1');
  await expect(cell('ACL 拒绝').locator('.fde-health-num')).toHaveText('1');
});

test('治理总览：仪表盘概览页签渲染治理 KPI、风险分布与部门成本', async ({ page }) => {
  await mockCenterData(page);
  await page.goto('/ai/dashboard');

  await expect(page.locator('.gov-title')).toHaveText('AI 治理总览');
  const gov = page.locator('section.gov');
  const kpi = (label: string) => gov.locator('.kpi', { hasText: label });
  await expect(kpi('已注册能力').locator('.kpi-value')).toContainText('4');
  await expect(kpi('Agent 可调用').locator('.kpi-value')).toContainText('3');
  await expect(kpi('受控写入').locator('.kpi-value')).toContainText('2');
  await expect(kpi('高风险 L3+').locator('.kpi-value')).toContainText('2');
  await expect(kpi('语义资产（已激活）').locator('.kpi-value')).toContainText('2');
  await expect(kpi('接入域').locator('.kpi-value')).toContainText('3');

  // 风险分布 L0–L4 五档；L3 与 L4 各 1 项
  await expect(gov.locator('.risk-row')).toHaveCount(5);
  await expect(gov.locator('.risk-row', { hasText: 'L3' })).toContainText('1');
  await expect(gov.locator('.risk-row', { hasText: 'L4' })).toContainText('1');
  // 域接入 Top：客户关系 2 项
  await expect(gov.locator('.domain-row', { hasText: '客户关系' })).toContainText('2');

  // 部门成本：字符串数值归一后占比 64% / 36%，合计 ¥12.5
  await expect(gov.locator('.dept-row').first()).toContainText('法务部');
  await expect(gov.locator('.dept-row').first()).toContainText('64%');
  await expect(gov.locator('.dept-row').nth(1)).toContainText('36%');
  await expect(gov.locator('.dept-total')).toContainText('¥12.5');
  await expect(gov).not.toContainText('NaN');
});

test('非管理员：三个页面按权限降级为 403，不暴露治理数据与导航', async ({ page }) => {
  // 复用真实登录态，仅改写权限：去掉全部 ai:* 权限与超管通配符 *:*:*，并清空角色（超管分支不再命中）
  await page.route('**/dev-api/system/user/getInfo', async route => {
    const response = await route.fetch();
    const json = (await response.json()) as {
      code?: number;
      data?: { roles?: string[]; permissions?: string[]; user?: unknown };
    };
    const data = json.data ?? {};
    json.data = {
      ...data,
      roles: [],
      permissions: (data.permissions ?? []).filter(code => !String(code).startsWith('ai:') && String(code) !== '*:*:*')
    };
    await route.fulfill({ response, json });
  });

  await page.goto('/ai/system-registry');
  await expect(page.getByText('无访问权限')).toBeVisible();
  await expect(page.getByText('系统接入台账需要 AI 运营概览权限（ai:overview:list）')).toBeVisible();
  await expect(page.locator('nav').getByText('系统接入台账', { exact: true })).toHaveCount(0);

  await page.goto('/ai/fde-delivery');
  await expect(page.getByText('场景与资产回流需要 AI 运营概览权限（ai:overview:list）')).toBeVisible();

  // 仪表盘：治理总览与用量面板仅运营概览权限可见，外壳导航也不显示治理两项
  await page.goto('/ai/dashboard');
  await expect(page.locator('h2.home-title')).toHaveText('AI 工作台');
  await expect(page.locator('.gov')).toHaveCount(0);
  await expect(page.locator('.gov-title')).toHaveCount(0);
  await expect(page.locator('nav').getByText('场景与资产回流', { exact: true })).toHaveCount(0);
});

test('真实后端冒烟：三页无组件解析错误、无横向溢出', async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on('console', msg => {
    if (msg.type() === 'error' && /Failed to resolve component|Failed to resolve directive/.test(msg.text())) {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', error => {
    if (/Failed to resolve component|Failed to resolve directive/.test(String(error))) {
      consoleErrors.push(String(error));
    }
  });

  const overflowOf = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

  await page.goto('/ai/system-registry');
  await expect(page.locator('h1.reg-title')).toHaveText('系统接入台账');
  expect(await overflowOf()).toBeLessThanOrEqual(1);

  await page.goto('/ai/fde-delivery');
  await expect(page.locator('h1.fde-title')).toHaveText('FDE 场景与资产回流');
  expect(await overflowOf()).toBeLessThanOrEqual(1);

  await page.goto('/ai/dashboard');
  await expect(page.locator('.gov-title')).toHaveText('AI 治理总览');
  expect(await overflowOf()).toBeLessThanOrEqual(1);

  expect(consoleErrors).toEqual([]);
});
