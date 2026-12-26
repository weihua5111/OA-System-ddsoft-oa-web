/**
 * AI 治理中心三个页面级组件的渲染冒烟。20261225-chenweihua：
 * 单测环境未挂 unplugin-vue-components，N* 组件通过全局替身注册（见 ./stubs.ts）；
 * 数据层 mock 全部服务函数，覆盖「有权限 / 无权限」「数据齐全 / 部分数据源失败」两条主路径，
 * 只断言用户在页面上真正看到的文案与跳转，不测样式。
 */
import { flushPromises, mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { GovernanceSourceResult } from '@/service/api/ai-center';
import type { AiAclRule, AiAgent, AiDashboardData, AiSkill, AiTool, AiUsage } from '@/types/api/ai';
import type {
  AiCenterActionManifest,
  AiCenterActionStats,
  AiCenterMeshAgent,
  AiCenterOntologyItem,
  AiGovernanceDomain,
  AiGovernanceScene
} from '@/types/api/ai-center';
import FdeDeliveryPage from '../FdeDeliveryPage.vue';
import GovernancePanel from '../GovernancePanel.vue';
import SystemRegistryPage from '../SystemRegistryPage.vue';
import { centerStubs } from './stubs';

interface CenterState {
  allowed: Set<string>;
  usageRejects: boolean;
  dashboard: AiDashboardData | null;
  usage: AiUsage | null;
  capabilities: AiTool[];
  aclRules: AiAclRule[];
  agents: AiAgent[];
  skills: AiSkill[];
  governance: GovernanceSourceResult;
  ledgerDomains: AiGovernanceDomain[];
  ledgerScenes: AiGovernanceScene[];
}

const state = vi.hoisted<CenterState>(() => ({
  allowed: new Set<string>(),
  usageRejects: false,
  dashboard: null,
  usage: null,
  capabilities: [],
  aclRules: [],
  agents: [],
  skills: [],
  governance: { manifests: [], stats: null, ontology: [], meshAgents: [], errors: [] },
  ledgerDomains: [],
  ledgerScenes: []
}));

vi.mock('@/hooks/business/auth', () => ({
  useAuth: () => ({ hasAuth: (code: string) => state.allowed.has(code) })
}));

vi.mock('@/service/api/ai', () => ({
  fetchDashboard: vi.fn(async () => state.dashboard),
  fetchUsage: vi.fn(async () => {
    if (state.usageRejects) throw new Error('用量接口 403');
    return state.usage;
  }),
  fetchCapabilities: vi.fn(async () => state.capabilities),
  fetchAclRules: vi.fn(async () => state.aclRules),
  fetchAgents: vi.fn(async () => state.agents),
  fetchSkills: vi.fn(async () => state.skills)
}));

vi.mock('@/service/api/ai-center', () => ({
  fetchGovernanceSources: vi.fn(async () => state.governance),
  fetchGovernanceDomains: vi.fn(async () => state.ledgerDomains),
  createGovernanceDomain: vi.fn(async () => null),
  updateGovernanceDomain: vi.fn(async () => null),
  fetchGovernanceScenes: vi.fn(async () => state.ledgerScenes),
  createGovernanceScene: vi.fn(async () => null),
  updateGovernanceScene: vi.fn(async () => null)
}));

function manifest(code: string, patch: Partial<AiCenterActionManifest> = {}): AiCenterActionManifest {
  return { action: code, version: '1.0.0', display_name: code, risk: 'L0', agent_allowed: false, ...patch };
}

function agent(id: string, patch: Partial<AiAgent> = {}): AiAgent {
  return {
    id,
    code: `agent-${id}`,
    name: `场景${id}`,
    avatar: '',
    description: '',
    category: '',
    welcome: '',
    suggestions: [],
    systemPrompt: '',
    modelId: null,
    temperature: 0,
    maxTokens: 0,
    toolCodes: [],
    knowledgeIds: [],
    workflowId: null,
    skillIds: [],
    scopeType: '',
    scopeIds: [],
    outputSafety: true,
    status: 'PUBLISHED',
    publishedVersionId: null,
    publishedVersion: 1,
    sort: 0,
    ...patch
  };
}

function tool(code: string, patch: Partial<AiTool> = {}): AiTool {
  return {
    code,
    name: `能力${code}`,
    description: '',
    category: '',
    sideEffect: '',
    schema: '',
    enabled: true,
    approvalMode: '',
    requiresApproval: false,
    agentCount: 0,
    ...patch
  };
}

function meshAgent(agentId: string, patch: Partial<AiCenterMeshAgent> = {}): AiCenterMeshAgent {
  return {
    agentId,
    code: `mesh-${agentId}`,
    name: `Mesh 智能体${agentId}`,
    capabilities: [],
    permissions: [],
    status: 'ACTIVE',
    ...patch
  };
}

function ontology(defId: string, kind: string, status: string): AiCenterOntologyItem {
  return {
    definitionId: defId,
    kind,
    code: `${kind}.${defId}`,
    version: '1.0.0',
    displayName: `${kind} ${defId}`,
    status
  };
}

const STATS: AiCenterActionStats = {
  calls: 128,
  replays: 0,
  denied: 3,
  avgGatewayOverheadMs: 2,
  budgetOverheadRatio: 0.01,
  specManifestCount: 3
};

/** 基准夹具：3 个 Action / 3 个语义资产 / 3 个 Agent / 2 个技能 / 3 个能力 / 2 个部门 */
function resetState(): void {
  state.allowed = new Set<string>();
  state.usageRejects = false;
  state.ledgerDomains = [];
  state.ledgerScenes = [];
  state.dashboard = {
    summary: {
      agentTotal: 3,
      agentPublished: 2,
      todayRuns: 5,
      todayUsers: 2,
      todayFailed: 0,
      todayTokens: 100,
      todayCost: 1,
      todayTools: 4,
      pendingApprovals: 2,
      knowledgeTotal: 1
    },
    trend: []
  };
  state.usage = {
    summary: {
      calls: 200,
      failedRuns: 4,
      tokens: 2000,
      cost: 12.5,
      avgDurationMs: 900,
      activeUsers: 3,
      activeAgents: 3
    },
    byModel: [],
    byAgent: [
      { name: '合同审查助手', calls: 100, tokens: 1000, cost: 5, failed: 10 },
      { name: '资产巡检', calls: 0, tokens: 0, cost: 0, failed: 0 }
    ],
    byUser: [],
    byDept: [
      { name: '法务部', calls: 120, tokens: 1200, cost: 8, failed: 2 },
      { name: '市场部', calls: 80, tokens: 600, cost: 4.5, failed: 2 }
    ],
    byDate: [],
    failures: []
  };
  state.capabilities = [
    tool('asset.create', { name: '资产新增', requiresApproval: true, agentCount: 1 }),
    tool('asset.list', { name: '资产查询' }),
    tool('crm.update', { name: '客户更新' })
  ];
  state.aclRules = [
    { id: 'r1', subjectType: 'ROLE', subjectId: '1', toolCode: 'asset.create', effect: 'ALLOW', remark: '' },
    { id: 'r2', subjectType: 'ROLE', subjectId: '2', toolCode: 'crm.update', effect: 'DENY', remark: '' }
  ];
  state.agents = [
    agent('a1', {
      name: '合同审查助手',
      status: 'PUBLISHED',
      skillIds: ['s1', 's2'],
      toolCodes: ['asset.create'],
      knowledgeIds: ['k1']
    }),
    agent('a2', { name: '客户日报', status: 'DRAFT' }),
    agent('a3', { name: '资产巡检', status: 'PUBLISHED', skillIds: ['s1'], toolCodes: ['asset.list'] })
  ];
  state.skills = [
    {
      id: 's1',
      name: '合同比对',
      description: '',
      content: '',
      version: '1.0',
      status: 'ACTIVE',
      sourceFile: '',
      reviewNote: '',
      updateTime: ''
    },
    {
      id: 's2',
      name: '条款提取',
      description: '',
      content: '',
      version: '1.0',
      status: 'ACTIVE',
      sourceFile: '',
      reviewNote: '',
      updateTime: ''
    }
  ];
  state.governance = {
    manifests: [
      manifest('asset.create', {
        display_name: '资产新增',
        risk: 'L3',
        agent_allowed: true,
        requires_confirmation: true
      }),
      manifest('asset.list', { display_name: '资产查询', risk: 'L0', agent_allowed: true }),
      manifest('crm.update', { display_name: '客户更新', risk: 'L2', requires_human_approval: true })
    ],
    stats: STATS,
    ontology: [
      ontology('1', 'OBJECT', 'ACTIVE'),
      ontology('2', 'METRIC', 'ACTIVE'),
      ontology('3', 'OBJECT', 'DISABLED')
    ],
    meshAgents: [
      meshAgent('m1', {
        code: 'fin-agent',
        name: '财务助手',
        capabilities: ['asset.list'],
        permissions: ['ai:agent:list'],
        owner: '财务部',
        status: 'ACTIVE',
        version: '1.2'
      }),
      meshAgent('m2', { code: 'old-agent', name: '旧版助手', status: 'OFFLINE' })
    ],
    errors: []
  };
}

async function buildRouter() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div />' } },
      { path: '/:pathMatch(.*)*', component: { template: '<div />' } }
    ]
  });
  await router.push('/');
  await router.isReady();
  return router;
}

async function mountPage(component: Parameters<typeof mount>[0], perms: string[]) {
  state.allowed = new Set(perms);
  const router = await buildRouter();
  const wrapper = mount(component, {
    global: { plugins: [router], components: centerStubs }
  });
  await flushPromises();
  await flushPromises();
  return { wrapper, router };
}

const OVERVIEW = 'ai:overview:list';
const CAPABILITY = 'ai:capability:list';
const AGENT = 'ai:agent:list';
const RUN = 'ai:run:list';
const APPROVAL = 'ai:approval:list';

beforeEach(() => resetState());

describe('GovernancePanel · 治理总览', () => {
  it('管理员视图：六格 KPI、风险分布、域 Top 6 与部门成本均按后端数据渲染', async () => {
    const { wrapper } = await mountPage(GovernancePanel, [OVERVIEW, CAPABILITY, AGENT]);
    const text = wrapper.text();

    expect(text).toContain('已注册能力');
    expect(text).toContain('受控写入');
    expect(text).toContain('需确认/审批');
    expect(text).toContain('高风险 L3+');
    expect(text).toContain('语义资产（已激活）');
    expect(text).toContain('/ 3');
    expect(text).toContain('接入域');

    // 风险分布 L0–L4 五行齐全，L3 桶计数为 1
    const riskRows = wrapper.findAll('.risk-row');
    expect(riskRows).toHaveLength(5);
    expect(riskRows[3].find('.risk-count').text()).toBe('1');
    expect(riskRows[0].find('.risk-count').text()).toBe('1');

    // 域 Top 6：资产管理 2 项、客户关系 1 项
    const domainTexts = wrapper.findAll('.domain-row').map(row => row.text());
    expect(domainTexts[0]).toContain('资产管理');
    expect(domainTexts[0]).toContain('2');
    expect(domainTexts[1]).toContain('客户关系');

    // 部门成本：按 cost 降序，占比 64% / 36%，合计 ¥12.5
    const deptTexts = wrapper.findAll('.dept-row').map(row => row.text());
    expect(deptTexts[0]).toContain('法务部');
    expect(deptTexts[0]).toContain('¥8');
    expect(deptTexts[0]).toContain('64%');
    expect(deptTexts[1]).toContain('市场部');
    expect(deptTexts[1]).toContain('¥4.5');
    expect(wrapper.find('.dept-total').text()).toContain('¥12.5');
  });

  it('KPI 跳转按目标页权限门控：有权限可跳，无权限按钮禁用', async () => {
    const allowed = await mountPage(GovernancePanel, [OVERVIEW, CAPABILITY]);
    const capCell = allowed.wrapper.findAll('button.kpi')[0];
    expect(capCell.attributes('disabled')).toBeUndefined();
    await capCell.trigger('click');
    await flushPromises();
    expect(allowed.router.currentRoute.value.path).toBe('/ai/capability');

    // Agent 格无 ai:agent:list：按钮禁用，点击不产生导航
    const agentCell = allowed.wrapper.findAll('button.kpi')[1];
    expect(agentCell.attributes('disabled')).toBeDefined();
    await agentCell.trigger('click');
    await flushPromises();
    expect(allowed.router.currentRoute.value.path).toBe('/ai/capability');
  });

  it('Action 契约目录为空且有数据源告警时给出排查方向；用量失败只降级为提示', async () => {
    state.usageRejects = true;
    state.governance = {
      manifests: [],
      stats: null,
      ontology: [],
      meshAgents: [],
      errors: ['Action 契约目录不可用：无 system:config:list 权限']
    };
    const { wrapper } = await mountPage(GovernancePanel, [OVERVIEW]);
    const text = wrapper.text();

    expect(text).toContain('Action 契约目录不可用，请检查 system:config:list 权限');
    expect(text).toContain('数据源提示');
    expect(text).toContain('用量接口 403');
    // 告警不阻断其余区块渲染：用量源失败时部门成本降级为空态，不补假数据
    expect(text).toContain('部门成本归属');
    expect(text).toContain('暂无部门用量数据');
    expect(wrapper.find('.dept-total').exists()).toBe(false);
  });
});

describe('SystemRegistryPage · 系统接入台账', () => {
  it('缺少 ai:overview:list 时渲染 403 说明，不展示台账内容', async () => {
    const { wrapper } = await mountPage(SystemRegistryPage, []);
    expect(wrapper.text()).toContain('无访问权限');
    expect(wrapper.text()).toContain('系统接入台账需要 AI 运营概览权限（ai:overview:list）');
    expect(wrapper.find('.reg-kpis').exists()).toBe(false);
  });

  it('四张 KPI 与四个页签表格均由既有契约数据汇总得出', async () => {
    const { wrapper } = await mountPage(SystemRegistryPage, [OVERVIEW]);
    const text = wrapper.text();

    expect(wrapper.findAll('.reg-kpi')).toHaveLength(4);
    expect(text).toContain('接入业务域');
    expect(text).toContain('已注册能力 3 项');
    expect(text).toContain('占比 67%');
    expect(text).toContain('需确认或人工审批');

    // 业务域汇总：资产管理 2 项在前，客户关系 1 项在后
    const tables = wrapper.findAll('.stub-table');
    expect(tables.length).toBeGreaterThanOrEqual(4);
    expect(tables[0].text()).toContain('资产管理');
    expect(tables[0].text()).toContain('客户关系');
    // 能力明细：中文名称与风险等级徽章
    expect(tables[1].text()).toContain('资产新增');
    expect(tables[1].text()).toContain('L3');
    expect(tables[1].text()).toContain('是');
    // 语义资产：业务对象 2 项、已激活 1 项
    expect(tables[2].text()).toContain('业务对象');
    expect(tables[2].text()).toContain('指标');
    // Agent Mesh：启用/停用由状态映射
    expect(tables[3].text()).toContain('财务助手');
    expect(tables[3].text()).toContain('启用');
    expect(tables[3].text()).toContain('停用');
  });

  it('筛选区联动：关键字、风险等级与「仅 Agent 可调用」共同收窄能力明细', async () => {
    const { wrapper } = await mountPage(SystemRegistryPage, [OVERVIEW]);
    const tables = () => wrapper.findAll('.stub-table');
    const actionTable = () => tables()[1];

    await wrapper.find('input.stub-input').setValue('客户');
    await flushPromises();
    expect(actionTable().text()).toContain('客户更新');
    expect(actionTable().text()).not.toContain('资产新增');

    // 清空关键字后按风险 L3 过滤：只剩 asset.create
    await wrapper.find('input.stub-input').setValue('');
    const selects = wrapper.findAll('select.stub-select');
    await selects[1].setValue('L3');
    await flushPromises();
    expect(actionTable().text()).toContain('资产新增');
    expect(actionTable().text()).not.toContain('客户更新');

    // 重置筛选后恢复三条
    const resetBtn = wrapper.findAll('button').find(btn => btn.text().includes('重置筛选'));
    expect(resetBtn).toBeDefined();
    await resetBtn!.trigger('click');
    await flushPromises();
    expect(actionTable().text()).toContain('客户更新');
    expect(actionTable().text()).toContain('资产查询');
  });

  it('治理数据源部分失败时展示告警文案，不阻断台账', async () => {
    state.governance = {
      manifests: [manifest('asset.list', { display_name: '资产查询', agent_allowed: true })],
      stats: null,
      ontology: [],
      meshAgents: [],
      errors: ['语义资产注册表不可用：无权限']
    };
    const { wrapper } = await mountPage(SystemRegistryPage, [OVERVIEW]);
    const text = wrapper.text();
    expect(text).toContain('部分治理数据源不可用');
    expect(text).toContain('语义资产注册表不可用：无权限');
    expect(text).toContain('资产查询');
  });
});

describe('FdeDeliveryPage · 场景与资产回流', () => {
  it('缺少 ai:overview:list 时渲染 403 说明', async () => {
    const { wrapper } = await mountPage(FdeDeliveryPage, []);
    expect(wrapper.text()).toContain('无访问权限');
    expect(wrapper.text()).toContain('场景与资产回流需要 AI 运营概览权限（ai:overview:list）');
    expect(wrapper.find('.fde-kpis').exists()).toBe(false);
  });

  it('场景台账、资产复用排行与能力健康按既有数据渲染', async () => {
    const { wrapper } = await mountPage(FdeDeliveryPage, [OVERVIEW, RUN]);
    const text = wrapper.text();

    const kpis = wrapper.findAll('.fde-kpi').map(cell => cell.text());
    expect(kpis[0]).toContain('场景总数');
    expect(kpis[0]).toContain('3');
    expect(kpis[0]).toContain('已发布 2 个');
    expect(kpis[1]).toContain('资产复用率');
    expect(kpis[1]).toContain('67%');
    expect(kpis[2]).toContain('近 30 天场景调用');
    expect(kpis[2]).toContain('200');
    expect(kpis[2]).toContain('失败 4 次');
    expect(kpis[3]).toContain('待我审批');
    expect(kpis[3]).toContain('2');

    // 场景台账：名称/状态中文映射/成功率；无调用场景成功率显示 '-'
    const table = wrapper.find('.stub-table');
    expect(table.text()).toContain('合同审查助手');
    expect(table.text()).toContain('已发布');
    expect(table.text()).toContain('草稿');
    expect(table.text()).toContain('90%');
    expect(table.text()).toContain('-');

    // 资产复用排行：合同比对被 2 个场景引用
    const rankRows = wrapper.findAll('.fde-rank-row').map(row => row.text());
    expect(rankRows[0]).toContain('合同比对');
    expect(rankRows[0]).toContain('被 2 个场景引用');
    expect(text).toContain('资产新增');

    // 能力健康：能力总数 3 / 已启用 3 / 需审批 1 / 被引用 1 / ACL 允许 1 / ACL 拒绝 1
    const health = wrapper.findAll('.fde-health-cell').map(cell => cell.text());
    expect(health[0]).toContain('能力总数');
    expect(health[0]).toContain('3');
    expect(health[2]).toContain('需审批');
    expect(health[3]).toContain('被引用');
    expect(health[4]).toContain('ACL 允许');
    expect(health[5]).toContain('ACL 拒绝');
  });

  it('运行记录入口与审批 KPI 受权限门控', async () => {
    const withoutRun = await mountPage(FdeDeliveryPage, [OVERVIEW]);
    expect(withoutRun.wrapper.text()).not.toContain('查看运行记录');
    expect(withoutRun.wrapper.findAll('.fde-kpi')[3].attributes('class')).not.toContain('is-link');

    const withRun = await mountPage(FdeDeliveryPage, [OVERVIEW, RUN, APPROVAL]);
    const runButtons = withRun.wrapper.findAll('button').filter(btn => btn.text().includes('查看运行记录'));
    expect(runButtons.length).toBeGreaterThanOrEqual(3);
    await runButtons[0].trigger('click');
    await flushPromises();
    expect(withRun.router.currentRoute.value.path).toBe('/ai/run');

    const approvalCell = withRun.wrapper.findAll('.fde-kpi')[3];
    expect(approvalCell.classes()).toContain('is-link');
    await approvalCell.trigger('click');
    await flushPromises();
    expect(withRun.router.currentRoute.value.path).toBe('/ai/approval');
  });
});
