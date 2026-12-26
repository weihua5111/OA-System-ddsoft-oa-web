/**
 * 治理台账（接入域登记 / FDE 场景台账）组件单测。20261226-chenweihua：
 * 覆盖「只读态不出现写入口」「有权限时抽屉表单校验与提交」「未登记域提示与加载失败降级」，
 * 数据层全部 mock，只断言页面上用户可见的文案与提交的载荷。
 */
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  AiGovernanceDomain,
  AiGovernanceDomainDraft,
  AiGovernanceScene,
  AiGovernanceSceneDraft
} from '@/types/api/ai-center';
import DomainLedgerPanel from '../DomainLedgerPanel.vue';
import SceneLedgerPanel from '../SceneLedgerPanel.vue';
import type { DomainRow } from '../model';
import { centerStubs } from './stubs';

interface LedgerState {
  allowed: Set<string>;
  domains: AiGovernanceDomain[];
  scenes: AiGovernanceScene[];
  domainLoadRejects: boolean;
  createdDomains: AiGovernanceDomainDraft[];
  updatedDomains: { code: string; payload: Partial<AiGovernanceDomainDraft> }[];
  createdScenes: AiGovernanceSceneDraft[];
  updatedScenes: { code: string; payload: Partial<AiGovernanceSceneDraft> }[];
}

const state = vi.hoisted<LedgerState>(() => ({
  allowed: new Set<string>(),
  domains: [],
  scenes: [],
  domainLoadRejects: false,
  createdDomains: [],
  updatedDomains: [],
  createdScenes: [],
  updatedScenes: []
}));

vi.mock('@/hooks/business/auth', () => ({
  useAuth: () => ({ hasAuth: (code: string) => state.allowed.has(code) })
}));

vi.mock('@/service/api/ai-center', () => ({
  fetchGovernanceDomains: vi.fn(async () => {
    if (state.domainLoadRejects) throw new Error('台账服务 500');
    return state.domains;
  }),
  createGovernanceDomain: vi.fn(async (payload: AiGovernanceDomainDraft) => {
    state.createdDomains.push(payload);
    return domain(payload.domainCode);
  }),
  updateGovernanceDomain: vi.fn(async (code: string, payload: Partial<AiGovernanceDomainDraft>) => {
    state.updatedDomains.push({ code, payload });
    return domain(code);
  }),
  fetchGovernanceScenes: vi.fn(async () => state.scenes),
  createGovernanceScene: vi.fn(async (payload: AiGovernanceSceneDraft) => {
    state.createdScenes.push(payload);
    return scene(payload.sceneCode);
  }),
  updateGovernanceScene: vi.fn(async (code: string, payload: Partial<AiGovernanceSceneDraft>) => {
    state.updatedScenes.push({ code, payload });
    return scene(code);
  })
}));

function domain(code: string, patch: Partial<AiGovernanceDomain> = {}): AiGovernanceDomain {
  return {
    registryId: 1,
    domainCode: code,
    systemName: `系统-${code}`,
    deptName: '法务部',
    bizOwner: '张三',
    techOwner: '李四',
    stage: 'ONLINE',
    maxRisk: 'L2',
    accessModes: ['ACTION_MANIFEST', 'MCP'],
    dataScope: 'DEPT',
    sensitiveLevel: 'CONFIDENTIAL',
    allowExternal: false,
    qpsLimit: 50,
    dailyQuota: 5000,
    effectiveFrom: '2026-12-01',
    effectiveTo: '2027-12-01',
    remark: '',
    createdAt: '2026-12-26 11:00:00',
    updatedAt: '2026-12-26 11:00:00',
    ...patch
  };
}

function scene(code: string, patch: Partial<AiGovernanceScene> = {}): AiGovernanceScene {
  return {
    sceneId: 1,
    sceneCode: code,
    sceneName: `场景-${code}`,
    description: '',
    domainCode: 'crm',
    stage: 'PILOT',
    agentCode: 'contract-review',
    agentVersion: '1.2.0',
    assetRefs: ['skill.contract-compare'],
    fdeOwner: '王五',
    bizOwner: '张三',
    pilotScope: '法务部',
    requiresApproval: true,
    targetCalls: 300,
    targetSuccessRate: 95,
    publishedAt: '',
    remark: '',
    createdAt: '2026-12-26 11:00:00',
    updatedAt: '2026-12-26 11:00:00',
    ...patch
  };
}

function derivedDomain(domainCode: string, label: string): DomainRow {
  return { domain: domainCode, label, total: 1, agentCallable: 0, controlled: 0, highRisk: 0 };
}

function mountPanel(
  component: Parameters<typeof mount>[0],
  options: { props?: Record<string, unknown>; perms?: string[] } = {}
) {
  state.allowed = new Set(options.perms ?? []);
  return mount(component, { props: options.props, global: { components: centerStubs } });
}

function buttonByText(wrapper: ReturnType<typeof mount>, text: string) {
  return wrapper.findAll('button').find(button => button.text() === text);
}

const OVERVIEW = 'ai:overview:list';
const REGISTRY_EDIT = 'ai:registry:edit';
const FDE_EDIT = 'ai:fde:edit';

beforeEach(() => {
  state.allowed = new Set<string>();
  state.domains = [];
  state.scenes = [];
  state.domainLoadRejects = false;
  state.createdDomains = [];
  state.updatedDomains = [];
  state.createdScenes = [];
  state.updatedScenes = [];
});

describe('DomainLedgerPanel · 接入域登记', () => {
  it('无 ai:registry:edit 时只读：渲染登记行与中文标签，不出现写入口', async () => {
    state.domains = [domain('crm'), domain('okr', { stage: 'PLANNING', accessModes: ['RPA'], maxRisk: 'L3' })];
    const wrapper = mountPanel(DomainLedgerPanel, { perms: [OVERVIEW] });
    await flushPromises();
    const text = wrapper.text();

    expect(text).toContain('crm');
    expect(text).toContain('已上线');
    expect(text).toContain('规划中');
    expect(text).toContain('Action 契约、MCP');
    expect(text).toContain('RPA');
    expect(text).toContain('L3');
    expect(buttonByText(wrapper, '登记接入域')).toBeUndefined();
    expect(buttonByText(wrapper, '编辑')).toBeUndefined();
  });

  it('有权限时登记新域：必填校验生效，提交载荷与抽屉关闭正确', async () => {
    const wrapper = mountPanel(DomainLedgerPanel, { perms: [OVERVIEW, REGISTRY_EDIT] });
    await flushPromises();

    const openBtn = buttonByText(wrapper, '登记接入域');
    expect(openBtn).toBeDefined();
    await openBtn!.trigger('click');
    await flushPromises();
    expect(wrapper.find('.stub-drawer').exists()).toBe(true);

    // 空表单提交：前端拦截在必填项，不发请求
    await buttonByText(wrapper, '确认登记')!.trigger('click');
    await flushPromises();
    expect(wrapper.find('.ledger-form-error').text()).toContain('请填写域标识');
    expect(state.createdDomains).toHaveLength(0);

    await wrapper.find('#ledger-domain-code').setValue('CRM');
    await wrapper.find('#ledger-system-name').setValue('客户关系管理系统');
    await wrapper.find('#ledger-qps').setValue('20');
    await buttonByText(wrapper, '确认登记')!.trigger('click');
    await flushPromises();

    expect(state.createdDomains).toHaveLength(1);
    const payload = state.createdDomains[0];
    expect(payload.domainCode).toBe('crm');
    expect(payload.systemName).toBe('客户关系管理系统');
    expect(payload.qpsLimit).toBe(20);
    expect(payload.stage).toBe('PLANNING');
    expect(payload.maxRisk).toBe('L1');
    expect(wrapper.find('.stub-drawer').exists()).toBe(false);
  });

  it('编辑已有接入域：域标识不可改、表单预填已有值，保存走更新接口', async () => {
    state.domains = [domain('crm', { systemName: '旧系统名', stage: 'ONBOARDING' })];
    const wrapper = mountPanel(DomainLedgerPanel, { perms: [OVERVIEW, REGISTRY_EDIT] });
    await flushPromises();

    await buttonByText(wrapper, '编辑')!.trigger('click');
    await flushPromises();
    expect(wrapper.find('#ledger-domain-code').attributes('disabled')).toBeDefined();
    expect((wrapper.find('#ledger-system-name').element as HTMLInputElement).value).toBe('旧系统名');

    await wrapper.find('#ledger-system-name').setValue('客户关系管理系统');
    await buttonByText(wrapper, '保存修改')!.trigger('click');
    await flushPromises();

    expect(state.updatedDomains).toHaveLength(1);
    expect(state.updatedDomains[0].code).toBe('crm');
    expect(state.updatedDomains[0].payload.systemName).toBe('客户关系管理系统');
    expect(state.updatedDomains[0].payload.stage).toBe('ONBOARDING');
  });

  it('未登记域提示与加载失败降级：只影响本页台账，不阻断其他区域', async () => {
    state.domains = [domain('crm')];
    const wrapper = mountPanel(DomainLedgerPanel, {
      perms: [OVERVIEW],
      props: { derived: [derivedDomain('crm', '客户关系'), derivedDomain('okr', 'OKR')] }
    });
    await flushPromises();
    expect(wrapper.text()).toContain('契约中已出现 1 个业务域尚未登记：OKR');

    state.domainLoadRejects = true;
    const failed = mountPanel(DomainLedgerPanel, { perms: [OVERVIEW] });
    await flushPromises();
    expect(failed.text()).toContain('台账加载失败：台账服务 500');
    expect(failed.text()).toContain('尚未登记接入域');
  });
});

describe('SceneLedgerPanel · FDE 场景台账', () => {
  it('无已登记接入域时提示先建域，新建按钮禁用', async () => {
    const wrapper = mountPanel(SceneLedgerPanel, { perms: [OVERVIEW, FDE_EDIT] });
    await flushPromises();

    expect(wrapper.text()).toContain('尚未登记任何接入域');
    const createBtn = buttonByText(wrapper, '新建场景');
    expect(createBtn).toBeDefined();
    expect(createBtn!.attributes('disabled')).toBeDefined();
  });

  it('有权限时新建场景：默认归属首个已登记域，资产引用按逗号解析为数组', async () => {
    state.domains = [domain('crm', { systemName: '客户关系管理系统' })];
    state.scenes = [scene('fde.contract')];
    const wrapper = mountPanel(SceneLedgerPanel, { perms: [OVERVIEW, FDE_EDIT] });
    await flushPromises();

    const text = wrapper.text();
    expect(text).toContain('fde.contract');
    expect(text).toContain('试点中');
    expect(text).toContain('contract-review · 1.2.0');
    expect(text).toContain('1 项');

    await buttonByText(wrapper, '新建场景')!.trigger('click');
    await flushPromises();
    await wrapper.find('#ledger-scene-code').setValue('fde.kyc');
    await wrapper.find('#ledger-scene-name').setValue('KYC 尽调');
    await wrapper.find('#ledger-scene-assets').setValue('skill.a, asset.create');
    await wrapper.find('#ledger-scene-rate').setValue('120');
    await buttonByText(wrapper, '确认新建')!.trigger('click');
    await flushPromises();
    expect(wrapper.find('.ledger-form-error').text()).toContain('目标成功率');
    expect(state.createdScenes).toHaveLength(0);

    await wrapper.find('#ledger-scene-rate').setValue('95');
    await buttonByText(wrapper, '确认新建')!.trigger('click');
    await flushPromises();

    expect(state.createdScenes).toHaveLength(1);
    const draft = state.createdScenes[0];
    expect(draft.sceneCode).toBe('fde.kyc');
    expect(draft.domainCode).toBe('crm');
    expect(draft.assetRefs).toEqual(['skill.a', 'asset.create']);
    expect(draft.targetSuccessRate).toBe(95);
    expect(wrapper.find('.stub-drawer').exists()).toBe(false);
  });

  it('编辑场景回填已有绑定并走更新接口；无 ai:fde:edit 时只读', async () => {
    state.domains = [domain('crm')];
    state.scenes = [scene('fde.contract', { assetRefs: ['skill.a', 'asset.b'] })];
    const editable = mountPanel(SceneLedgerPanel, { perms: [OVERVIEW, FDE_EDIT] });
    await flushPromises();

    await buttonByText(editable, '编辑')!.trigger('click');
    await flushPromises();
    expect(editable.find('#ledger-scene-code').attributes('disabled')).toBeDefined();
    expect((editable.find('#ledger-scene-assets').element as HTMLInputElement).value).toBe('skill.a, asset.b');

    await editable.find('#ledger-scene-assets').setValue('skill.a');
    await buttonByText(editable, '保存修改')!.trigger('click');
    await flushPromises();
    expect(state.updatedScenes).toHaveLength(1);
    expect(state.updatedScenes[0].code).toBe('fde.contract');
    expect(state.updatedScenes[0].payload.assetRefs).toEqual(['skill.a']);

    const readonly = mountPanel(SceneLedgerPanel, { perms: [OVERVIEW] });
    await flushPromises();
    expect(readonly.text()).toContain('fde.contract');
    expect(buttonByText(readonly, '新建场景')).toBeUndefined();
    expect(buttonByText(readonly, '编辑')).toBeUndefined();
  });
});
