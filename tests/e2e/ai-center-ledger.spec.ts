import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { type Page, expect as baseExpect, test } from '@playwright/test';

/**
 * 治理台账（接入域登记 / FDE 场景台账）常驻真机用例。20261226-chenweihua：
 * 1) 确定性用例用 page.route 注入与 /ai/governance 契约同构的内存状态机，覆盖「空态 → 登记 → 编辑」「新建场景」；
 * 2) E2E_LEDGER_LIVE=1 时追加真后端冒烟：台账加载无报错、写入口对超管可见；
 *    若被测后端不在 8083，可用 E2E_LEDGER_BACKEND=http://localhost:8089 把 /dev-api/ai/governance/** 转发过去。
 * 依赖本地开发服务（9527）与 .env.dev.local 开发自动登录；未配置时自动跳过，不产生假红灯。
 */
const AUTO_LOGIN_FILE = path.resolve(process.cwd(), '.env.dev.local');
const HAS_DEV_AUTO_LOGIN =
  existsSync(AUTO_LOGIN_FILE) && /^VITE_AUTO_LOGIN=Y\s*$/m.test(readFileSync(AUTO_LOGIN_FILE, 'utf8'));
const LEDGER_LIVE = process.env.E2E_LEDGER_BACKEND || '';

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
  test.skip(!HAS_DEV_AUTO_LOGIN, '未配置 .env.dev.local 的开发自动登录，跳过治理台账真机用例');
});

interface DomainRow {
  registryId: string;
  domainCode: string;
  systemName: string;
  deptName: string;
  bizOwner: string;
  techOwner: string;
  stage: string;
  maxRisk: string;
  accessModes: string[];
  dataScope: string;
  sensitiveLevel: string;
  allowExternal: boolean;
  qpsLimit: string;
  dailyQuota: string;
  effectiveFrom: string;
  effectiveTo: string;
  remark: string;
  createdAt: string;
  updatedAt: string;
}

interface SceneRow {
  sceneId: string;
  sceneCode: string;
  sceneName: string;
  description: string;
  domainCode: string;
  stage: string;
  agentCode: string;
  agentVersion: string;
  assetRefs: string[];
  fdeOwner: string;
  bizOwner: string;
  pilotScope: string;
  requiresApproval: boolean;
  targetCalls: string;
  targetSuccessRate: string;
  publishedAt: string;
  remark: string;
  createdAt: string;
  updatedAt: string;
}

interface LedgerRequest {
  method: string;
  path: string;
  body: Record<string, unknown> | null;
}

interface LedgerMockState {
  domains: DomainRow[];
  scenes: SceneRow[];
  requests: LedgerRequest[];
}

const NOW = '2026-12-26 11:30:00';

function domainRow(code: string, patch: Partial<DomainRow> = {}): DomainRow {
  return {
    registryId: '1',
    domainCode: code,
    systemName: `系统-${code}`,
    deptName: '法务部',
    bizOwner: '张三',
    techOwner: '李四',
    stage: 'PLANNING',
    maxRisk: 'L1',
    accessModes: ['ACTION_MANIFEST'],
    dataScope: 'TENANT',
    sensitiveLevel: 'INTERNAL',
    allowExternal: false,
    qpsLimit: '30',
    dailyQuota: '',
    effectiveFrom: '',
    effectiveTo: '',
    remark: '',
    createdAt: NOW,
    updatedAt: NOW,
    ...patch
  };
}

function sceneRow(code: string, patch: Partial<SceneRow> = {}): SceneRow {
  return {
    sceneId: '1',
    sceneCode: code,
    sceneName: `场景-${code}`,
    description: '',
    domainCode: 'crm',
    stage: 'REQUIREMENT',
    agentCode: 'contract-review',
    agentVersion: '1.2.0',
    assetRefs: ['skill.contract-compare', 'asset.create'],
    fdeOwner: '王五',
    bizOwner: '张三',
    pilotScope: '法务部',
    requiresApproval: false,
    targetCalls: '300',
    targetSuccessRate: '95',
    publishedAt: '',
    remark: '',
    createdAt: NOW,
    updatedAt: NOW,
    ...patch
  };
}

function okEnvelope(data: unknown) {
  return {
    status: 200,
    contentType: 'application/json; charset=utf-8',
    body: JSON.stringify({ code: 200, msg: '操作成功', data })
  };
}

function errorEnvelope(code: number, msg: string) {
  return {
    status: 200,
    contentType: 'application/json; charset=utf-8',
    body: JSON.stringify({ code, msg, data: null })
  };
}

function str(value: unknown, fallback = ''): string {
  return value === null || value === undefined ? fallback : String(value);
}

function intText(value: unknown): string {
  return value === null || value === undefined ? '' : String(value);
}

function listOf(value: unknown): string[] {
  return Array.isArray(value) ? (value as string[]) : [];
}

function createDomainRow(state: LedgerMockState, body: Record<string, unknown>): DomainRow {
  const created = domainRow(str(body.domainCode), {
    registryId: String(state.domains.length + 1),
    systemName: str(body.systemName),
    deptName: str(body.deptName),
    bizOwner: str(body.bizOwner),
    techOwner: str(body.techOwner),
    stage: str(body.stage, 'PLANNING'),
    maxRisk: str(body.maxRisk, 'L1'),
    accessModes: listOf(body.accessModes),
    dataScope: str(body.dataScope, 'TENANT'),
    sensitiveLevel: str(body.sensitiveLevel, 'INTERNAL'),
    qpsLimit: intText(body.qpsLimit),
    dailyQuota: intText(body.dailyQuota),
    effectiveFrom: str(body.effectiveFrom),
    effectiveTo: str(body.effectiveTo),
    remark: str(body.remark)
  });
  state.domains.push(created);
  return created;
}

function updateDomainRow(state: LedgerMockState, code: string, body: Record<string, unknown>) {
  const target = state.domains.find(item => item.domainCode === code);
  if (!target) return errorEnvelope(500, '[AI_LEDGER_004] 接入域未登记');
  Object.assign(target, {
    systemName: str(body.systemName, target.systemName),
    stage: str(body.stage, target.stage),
    accessModes: Array.isArray(body.accessModes) ? (body.accessModes as string[]) : target.accessModes,
    updatedAt: NOW
  });
  return okEnvelope(target);
}

function createSceneRow(state: LedgerMockState, body: Record<string, unknown>): SceneRow {
  const created = sceneRow(str(body.sceneCode), {
    sceneId: String(state.scenes.length + 1),
    sceneName: str(body.sceneName),
    domainCode: str(body.domainCode),
    stage: str(body.stage, 'REQUIREMENT'),
    agentCode: str(body.agentCode),
    agentVersion: str(body.agentVersion),
    assetRefs: listOf(body.assetRefs),
    fdeOwner: str(body.fdeOwner),
    bizOwner: str(body.bizOwner),
    pilotScope: str(body.pilotScope),
    requiresApproval: Boolean(body.requiresApproval),
    targetCalls: intText(body.targetCalls),
    targetSuccessRate: intText(body.targetSuccessRate),
    remark: str(body.remark)
  });
  state.scenes.push(created);
  return created;
}

function updateSceneRow(state: LedgerMockState, code: string, body: Record<string, unknown>) {
  const target = state.scenes.find(item => item.sceneCode === code);
  if (!target) return errorEnvelope(500, '[AI_LEDGER_013] FDE 场景不存在');
  Object.assign(target, {
    sceneName: str(body.sceneName, target.sceneName),
    stage: str(body.stage, target.stage),
    assetRefs: Array.isArray(body.assetRefs) ? (body.assetRefs as string[]) : target.assetRefs,
    updatedAt: NOW
  });
  return okEnvelope(target);
}

function codeOfPath(pathname: string, marker: string): string {
  return decodeURIComponent(pathname.split(marker)[1]);
}

/** 路由分发：与后端 /ai/governance 契约同构的增改查，供确定性用例复用 */
function dispatchLedger(state: LedgerMockState, method: string, request: LedgerRequest) {
  const pathname = request.path;
  const payload = request.body ?? {};
  if (pathname.endsWith('/domains')) {
    return method === 'GET' ? okEnvelope(state.domains) : okEnvelope(createDomainRow(state, payload));
  }
  if (pathname.startsWith('/ai/governance/domains/')) {
    return updateDomainRow(state, codeOfPath(pathname, '/domains/'), payload);
  }
  if (pathname.endsWith('/scenes')) {
    return method === 'GET' ? okEnvelope(state.scenes) : okEnvelope(createSceneRow(state, payload));
  }
  if (pathname.startsWith('/ai/governance/scenes/')) {
    return updateSceneRow(state, codeOfPath(pathname, '/scenes/'), payload);
  }
  return errorEnvelope(404, '接口不存在');
}

/** 内存台账后端：把 /dev-api/ai/governance/** 的请求收进闭包，同时记录请求体供断言 */
async function installLedgerMock(page: Page, seed?: { domains?: DomainRow[]; scenes?: SceneRow[] }) {
  const state: LedgerMockState = { domains: seed?.domains ?? [], scenes: seed?.scenes ?? [], requests: [] };
  await page.route('**/dev-api/ai/governance/**', async route => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    const body = request.method() === 'GET' ? null : (request.postDataJSON() as Record<string, unknown>);
    const entry: LedgerRequest = { method: request.method(), path: pathname.replace('/dev-api', ''), body };
    state.requests.push(entry);
    await route.fulfill(dispatchLedger(state, entry.method, entry));
  });
  return state;
}

const input = (page: Page, id: string) => page.locator(`#${id} input`);

test.describe('AI 治理台账 · 接入域登记', () => {
  test('空态 → 登记接入域 → 编辑：抽屉表单与行数据联动', async ({ page }) => {
    const mock = await installLedgerMock(page);
    await page.goto('/ai/system-registry', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.reg-kpis');
    await page.locator('.n-tabs-tab', { hasText: '接入域登记' }).click();

    await expect(page.locator('.ledger-title')).toContainText('接入域登记');
    await expect(page.locator('.ledger .n-empty')).toContainText('尚未登记接入域');

    await page.locator('.ledger-action').click();
    await expect(page.locator('.n-drawer')).toBeVisible();
    await input(page, 'ledger-domain-code').fill('crm');
    await input(page, 'ledger-system-name').fill('客户关系管理系统');
    await input(page, 'ledger-dept').fill('法务部');
    await input(page, 'ledger-biz-owner').fill('张三');
    await input(page, 'ledger-qps').fill('30');
    await page.locator('.n-drawer .n-checkbox', { hasText: 'Action 契约' }).click();
    await page.locator('.n-drawer .n-checkbox', { hasText: 'MCP' }).click();
    await page.getByRole('button', { name: '确认登记' }).click();

    await expect(page.locator('.n-drawer')).toBeHidden();
    const row = page.locator('.ledger .n-data-table-tr').nth(1);
    await expect(row).toContainText('crm');
    await expect(row).toContainText('客户关系管理系统');
    await expect(row).toContainText('规划中');
    await expect(row).toContainText('Action 契约、MCP');

    const createRequest = mock.requests.find(item => item.method === 'POST' && item.path === '/ai/governance/domains');
    expect(createRequest?.body?.domainCode).toBe('crm');
    expect(createRequest?.body?.accessModes).toEqual(['ACTION_MANIFEST', 'MCP']);
    expect(createRequest?.body?.qpsLimit).toBe(30);

    await row.getByRole('button', { name: '编辑' }).click();
    await expect(page.locator('.n-drawer')).toBeVisible();
    await input(page, 'ledger-system-name').fill('客户关系管理系统（二期）');
    await page.getByRole('button', { name: '保存修改' }).click();

    await expect(page.locator('.n-drawer')).toBeHidden();
    await expect(page.locator('.ledger .n-data-table-tr').nth(1)).toContainText('客户关系管理系统（二期）');
    expect(mock.requests.some(item => item.method === 'PUT' && item.path === '/ai/governance/domains/crm')).toBe(true);
  });

  test('必填校验：未填域标识与系统名称时不发请求', async ({ page }) => {
    const mock = await installLedgerMock(page);
    await page.goto('/ai/system-registry', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.reg-kpis');
    await page.locator('.n-tabs-tab', { hasText: '接入域登记' }).click();
    await page.locator('.ledger-action').click();
    await page.getByRole('button', { name: '确认登记' }).click();

    await expect(page.locator('.ledger-form-error')).toContainText('请填写域标识');
    expect(mock.requests.filter(item => item.method === 'POST')).toHaveLength(0);
  });
});

test.describe('AI 治理台账 · FDE 场景台账', () => {
  test('新建场景：归属域默认首个已登记域，资产引用按逗号解析为数组', async ({ page }) => {
    const mock = await installLedgerMock(page, { domains: [domainRow('crm', { systemName: '客户关系管理系统' })] });
    await page.goto('/ai/fde-delivery', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.fde-kpis');
    await expect(page.locator('.fde-ledger-wrap .ledger-title')).toContainText('FDE 场景台账');

    await page.getByRole('button', { name: '新建场景' }).click();
    await expect(page.locator('.n-drawer')).toBeVisible();
    await expect(page.locator('#ledger-scene-domain')).toContainText('客户关系管理系统（crm）');
    await input(page, 'ledger-scene-code').fill('fde.contract-review');
    await input(page, 'ledger-scene-name').fill('合同审查助手');
    await input(page, 'ledger-scene-assets').fill('skill.contract-compare, asset.create');
    await page.getByRole('button', { name: '确认新建' }).click();

    await expect(page.locator('.n-drawer')).toBeHidden();
    const row = page.locator('.fde-ledger-wrap .n-data-table-tr').nth(1);
    await expect(row).toContainText('fde.contract-review');
    await expect(row).toContainText('需求中');
    await expect(row).toContainText('2 项');

    const createRequest = mock.requests.find(item => item.method === 'POST' && item.path === '/ai/governance/scenes');
    expect(createRequest?.body?.domainCode).toBe('crm');
    expect(createRequest?.body?.assetRefs).toEqual(['skill.contract-compare', 'asset.create']);
  });
});

test.describe('AI 治理台账 · 真实后端冒烟', () => {
  test('台账从真实后端加载且超管可见写入口', async ({ page }) => {
    test.skip(!process.env.E2E_LEDGER_LIVE, '需设置 E2E_LEDGER_LIVE=1 且后端已包含治理台账接口');
    if (LEDGER_LIVE) {
      await page.route('**/dev-api/ai/governance/**', async route => {
        const url = route
          .request()
          .url()
          .replace(/^https?:\/\/[^/]+\/dev-api/, LEDGER_LIVE.replace(/\/$/, ''));
        await route.fulfill({ response: await route.fetch({ url }) });
      });
    }
    await page.goto('/ai/system-registry', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.reg-kpis');
    await page.locator('.n-tabs-tab', { hasText: '接入域登记' }).click();
    await expect(page.locator('.ledger-title')).toContainText('接入域登记');
    await expect(page.locator('.ledger-error')).toHaveCount(0);
    await expect(page.locator('.ledger-action')).toBeVisible();

    await page.goto('/ai/fde-delivery', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.fde-kpis');
    await expect(page.locator('.fde-ledger-wrap .ledger-error')).toHaveCount(0);
    await expect(page.locator('.fde-ledger-wrap .ledger-action')).toBeVisible();
    // 页面离开时仍可能有台账请求在途，忽略其回调错误避免误报
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  });
});
