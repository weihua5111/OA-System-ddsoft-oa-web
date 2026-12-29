import { describe, expect, it, vi } from 'vitest';
import { AI_PERMS } from '../../perms';
import { buildDashboardActions } from '../assistantBridge';
import { buildDashboardAssistantContext } from '../assistantContext';
import type { DashboardHomeSnapshot, GovernancePanelSnapshot, UsagePanelSnapshot } from '../assistantContext';

function makeHandlers() {
  return {
    switchTab: vi.fn(() => '已切换页签'),
    openPath: vi.fn(() => '已打开页面'),
    refresh: vi.fn(async () => '已刷新'),
    draftWorkflow: vi.fn(async () => '已生成草稿'),
    crystallizeWorkflow: vi.fn(async () => '已固化'),
    usageQuery: vi.fn(async () => '已查询'),
    usageTab: vi.fn(async () => '已切换维度'),
    usageExport: vi.fn(async () => '已导出'),
    governanceRefresh: vi.fn(async () => '已刷新治理')
  };
}

const ADMIN_HOME = {
  isAdminView: true,
  loaded: true,
  loading: false,
  summary: null,
  trendSeries: [],
  trendRuns: 0,
  trendFailed: 0,
  modelDist: [],
  agentDist: [],
  hotTop: [],
  pendingApprovals: [
    { id: 'a1', toolCode: 't', toolName: '工具', summary: '待审批', status: 'PENDING', createTime: '' }
  ],
  failedRuns: [
    {
      id: 'r1',
      status: 'FAILED',
      inputText: '失败',
      totalTokens: 1,
      durationMs: 1,
      triggerType: 'CHAT',
      createTime: ''
    }
  ],
  recentRuns: [],
  personalUsage: null,
  personalPending: [],
  personalPendingCount: 0,
  personalRecent: [],
  agents: [],
  personalQuickLinks: []
} as unknown as DashboardHomeSnapshot;

const USAGE_SNAPSHOT = {
  data: null,
  range: null,
  activeTab: 'date',
  loading: false
} as UsagePanelSnapshot;

const GOV_SNAPSHOT = {
  loading: false,
  kpiCells: [],
  riskBuckets: [],
  domainRows: [],
  deptRows: [],
  warnings: []
} as GovernancePanelSnapshot;

describe('dashboard assistant bridge · 权限过滤', () => {
  it('无权限时不注册热门问题与用量动作，且页面上下文不暴露治理数据', () => {
    const actions = buildDashboardActions(() => false, makeHandlers());
    expect(actions.map(item => item.code)).toEqual([
      'dashboard.open_assistant',
      'dashboard.switch_tab',
      'dashboard.open_page',
      'dashboard.refresh'
    ]);
    const ctx = buildDashboardAssistantContext({
      perms: {
        overview: false,
        assistant: false,
        personal: false,
        agent: false,
        knowledge: false,
        workflowList: false,
        workflowAdd: false,
        workflowPublish: false,
        capability: false,
        approval: false,
        run: false,
        automation: false
      },
      activeTab: 'overview',
      home: ADMIN_HOME,
      usage: USAGE_SNAPSHOT,
      governance: GOV_SNAPSHOT
    });
    expect(ctx.usageStatistics).toBeUndefined();
    expect(ctx.governance).toBeUndefined();
  });

  it('无审批/运行权限时上下文不包含对应数据域', () => {
    const perms = {
      overview: true,
      assistant: false,
      personal: false,
      agent: true,
      knowledge: false,
      workflowList: false,
      workflowAdd: false,
      workflowPublish: false,
      capability: false,
      approval: false,
      run: false,
      automation: false
    };
    const ctx = buildDashboardAssistantContext({
      perms,
      activeTab: 'overview',
      home: ADMIN_HOME,
      usage: USAGE_SNAPSHOT,
      governance: GOV_SNAPSHOT
    });
    const dashboard = ctx.dashboard as Record<string, unknown>;
    expect(dashboard.pendingApprovals).toBeUndefined();
    expect(dashboard.failedRuns).toBeUndefined();
    expect(dashboard.recentRuns).toBeUndefined();
    expect(ctx.usageStatistics).toBeDefined();
    expect(ctx.governance).toBeDefined();
  });

  it('仅有概览权限时 open_page 拒绝未授权页面，且不注册草稿/固化动作', async () => {
    const handlers = makeHandlers();
    const hasAuth = (code: string) => code === AI_PERMS.overviewList.code;
    const actions = buildDashboardActions(hasAuth, handlers);
    const codes = actions.map(item => item.code);
    expect(codes).toContain('dashboard.usage_export');
    expect(codes).not.toContain('dashboard.draft_workflow');
    expect(codes).not.toContain('dashboard.crystallize_workflow');
    const openPage = actions.find(item => item.code === 'dashboard.open_page');
    expect(() => openPage?.run({ page: 'agent' })).toThrow(/无权打开/);
    expect(handlers.openPath).not.toHaveBeenCalled();
  });

  it('具备工作流新增/发布权限时才注册草稿与固化动作，执行前二次校验权限', async () => {
    const handlers = makeHandlers();
    let allowed = true;
    const hasAuth = (code: string) =>
      allowed && (code === AI_PERMS.workflowAdd.code || code === AI_PERMS.workflowPublish.code);
    const actions = buildDashboardActions(hasAuth, handlers);
    const draft = actions.find(item => item.code === 'dashboard.draft_workflow');
    const crystallize = actions.find(item => item.code === 'dashboard.crystallize_workflow');
    expect(draft).toBeDefined();
    expect(crystallize).toBeDefined();
    allowed = false;
    await expect(draft!.run({ question: '报销怎么走' })).rejects.toThrow(/无工作流新增权限/);
    await expect(crystallize!.run({ question: '报销怎么走' })).rejects.toThrow(/无工作流新增权限/);
    expect(handlers.draftWorkflow).not.toHaveBeenCalled();
  });
});
