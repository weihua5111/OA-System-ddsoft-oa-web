/**
 * AI 工作台页面上下文组装。20261230-chenweihua：
 * 只把当前页面实际展示且当前用户有权限查看的数据摘要为 JSON 供 AI 理解，
 * 未授权数据域直接不输出，避免模型看到或泄露无权限内容。
 */
import type {
  AiApproval,
  AiChatAgent,
  AiDashboardSummary,
  AiHotQuestion,
  AiMyUsage,
  AiRun,
  AiUsage,
  AiUsageDateRow,
  AiUsageFailure,
  AiUsageRow
} from '@/types/api/ai';
import type { AiCenterSourceWarning } from '@/types/api/ai-center';
import { timestampToDateStr } from '../shared';
import type { RiskBucket } from '../center/model';
import type { DashboardPerms } from './assistantBridge';
import { allowedPageTargets } from './assistantBridge';
import type { ChartDatum } from './format';
import type { QuickLink } from './types';

/** 首页组件暴露给上下文的只读快照 */
export interface DashboardHomeSnapshot {
  isAdminView: boolean;
  loaded: boolean;
  loading: boolean;
  summary: AiDashboardSummary | null;
  trendSeries: ChartDatum[];
  trendRuns: number;
  trendFailed: number;
  modelDist: ChartDatum[];
  agentDist: ChartDatum[];
  hotTop: AiHotQuestion[];
  pendingApprovals: AiApproval[];
  failedRuns: AiRun[];
  recentRuns: AiRun[];
  personalUsage: AiMyUsage | null;
  personalPending: AiApproval[];
  personalPendingCount: number;
  personalRecent: AiRun[];
  agents: AiChatAgent[];
  personalQuickLinks: QuickLink[];
}

/** 用量统计面板快照 */
export interface UsagePanelSnapshot {
  data: AiUsage | null;
  range: [number, number] | null;
  activeTab: string;
  loading: boolean;
}

/** 治理总览面板快照 */
export interface GovernancePanelSnapshot {
  loading: boolean;
  kpiCells: Array<{
    key: string;
    label: string;
    value: string;
    hint?: string;
    note?: string;
    path?: string;
    allowed?: boolean;
  }>;
  riskBuckets: RiskBucket[];
  domainRows: Array<{ domain: string; label: string; total: number; agentCallable: number; highRisk: number }>;
  deptRows: Array<{ name: string; calls: number; tokens: number; cost: number; share: number }>;
  warnings: AiCenterSourceWarning[];
}

const MAX_ROWS = 10;
const MAX_DATE_ROWS = 14;
const MAX_RUNS = 6;

function clip(value: unknown, max: number): string {
  const text = value === null || value === undefined ? '' : String(value);
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

function mapRun(run: AiRun): Record<string, unknown> {
  return {
    id: run.id,
    input: clip(run.inputText, 80),
    status: run.status,
    error: clip(run.errorMessage, 120),
    tokens: run.totalTokens,
    durationMs: run.durationMs,
    triggerType: run.triggerType,
    createTime: run.createTime
  };
}

function mapApproval(item: AiApproval): Record<string, unknown> {
  return {
    id: item.id,
    toolName: item.toolName || item.toolCode,
    summary: clip(item.summary, 120),
    status: item.status,
    createTime: item.createTime
  };
}

function mapHot(item: AiHotQuestion): Record<string, unknown> {
  return {
    question: item.question,
    count: item.count,
    successRate: item.successRate,
    avgDurationMs: item.avgDurationMs,
    samples: (item.samples ?? []).slice(0, 3),
    errorSummary: clip(item.errorSummary, 120)
  };
}

function compactUsageRows(rows: AiUsageRow[] | undefined): Record<string, unknown> {
  const list = rows ?? [];
  return {
    total: list.length,
    items: list.slice(0, MAX_ROWS).map(row => ({
      name: row.name,
      calls: row.calls,
      failed: row.failed ?? 0,
      tokens: row.tokens,
      cost: row.cost
    }))
  };
}

function compactDateRows(rows: AiUsageDateRow[] | undefined): Record<string, unknown> {
  const list = rows ?? [];
  return {
    total: list.length,
    items: list.slice(0, MAX_DATE_ROWS).map(row => ({
      date: row.date,
      calls: row.calls,
      failed: row.failed,
      tokens: row.tokens,
      cost: row.cost,
      avgDurationMs: row.avgDurationMs
    }))
  };
}

function compactFailures(rows: AiUsageFailure[] | undefined): Array<Record<string, unknown>> {
  return (rows ?? []).slice(0, 10).map(row => ({
    category: row.category,
    calls: row.calls,
    sampleError: clip(row.sampleError, 120)
  }));
}

function permissionFlags(perms: DashboardPerms): Record<string, boolean> {
  return {
    canViewOverview: perms.overview,
    canUseAssistant: perms.assistant,
    canOpenPersonal: perms.personal,
    canOpenAgent: perms.agent,
    canOpenKnowledge: perms.knowledge,
    canOpenWorkflow: perms.workflowList,
    canDraftWorkflow: perms.workflowAdd,
    canCrystallizeWorkflow: perms.workflowAdd && perms.workflowPublish,
    canOpenCapability: perms.capability,
    canOpenApproval: perms.approval,
    canOpenRun: perms.run,
    canOpenAutomation: perms.automation
  };
}

function buildAdminHomeContext(home: DashboardHomeSnapshot, perms: DashboardPerms): Record<string, unknown> {
  const ctx: Record<string, unknown> = {
    dataLoaded: home.loaded,
    loading: home.loading,
    summary: home.summary,
    trend: {
      totalRuns: home.trendRuns,
      totalFailed: home.trendFailed,
      points: home.trendSeries
    },
    modelDistribution: home.modelDist,
    agentDistribution: home.agentDist,
    hotQuestions: home.hotTop.map(mapHot),
    quickLinks: allowedPageTargets(perms).map(item => ({ key: item.key, label: item.label, path: item.path }))
  };
  // 未授权数据域不输出，与页面「当前账号无权限查看」的展示一致
  if (perms.approval) ctx.pendingApprovals = home.pendingApprovals.map(mapApproval);
  if (perms.run) {
    ctx.failedRuns = home.failedRuns.map(mapRun);
    ctx.recentRuns = home.recentRuns.map(mapRun);
  }
  return ctx;
}

function buildPersonalHomeContext(home: DashboardHomeSnapshot): Record<string, unknown> {
  const u = home.personalUsage;
  return {
    dataLoaded: home.loaded,
    loading: home.loading,
    personalUsage: u
      ? {
          days: u.days,
          totalRuns: u.totalRuns,
          totalTokens: u.totalTokens,
          failedRuns: u.failedRuns,
          pendingApprovals: u.pendingApprovals
        }
      : null,
    recentRuns: home.personalRecent.slice(0, MAX_RUNS).map(mapRun),
    pendingApprovals: home.personalPending.map(mapApproval),
    pendingCount: home.personalPendingCount,
    availableAgents: home.agents.map(agent => ({
      id: agent.id,
      name: agent.name,
      category: agent.category,
      description: clip(agent.description, 100),
      mode: agent.mode
    })),
    quickLinks: home.personalQuickLinks.map(link => link.label)
  };
}

function buildUsageContext(usage: UsagePanelSnapshot): Record<string, unknown> {
  const data = usage.data;
  return {
    loading: usage.loading,
    activeTab: usage.activeTab,
    dateRange: usage.range
      ? {
          from: (timestampToDateStr(usage.range[0]) ?? '').slice(0, 10),
          to: (timestampToDateStr(usage.range[1]) ?? '').slice(0, 10)
        }
      : null,
    summary: data?.summary ?? null,
    byDate: compactDateRows(data?.byDate),
    byModel: compactUsageRows(data?.byModel),
    byAgent: compactUsageRows(data?.byAgent),
    byDept: compactUsageRows(data?.byDept),
    byUser: compactUsageRows(data?.byUser),
    failures: compactFailures(data?.failures),
    note: `各明细维度最多展示前 ${MAX_ROWS} 条（按日期最多 ${MAX_DATE_ROWS} 条），total 为总数`
  };
}

function buildGovernanceContext(gov: GovernancePanelSnapshot): Record<string, unknown> {
  return {
    loading: gov.loading,
    kpis: gov.kpiCells.map(cell => ({
      key: cell.key,
      label: cell.label,
      value: cell.value,
      hint: cell.hint,
      note: cell.note,
      clickablePath: cell.allowed ? cell.path : undefined
    })),
    riskDistribution: gov.riskBuckets.map(bucket => ({
      level: bucket.level,
      count: bucket.count,
      share: bucket.share
    })),
    topDomains: gov.domainRows.map(row => ({
      label: row.label,
      domain: row.domain,
      total: row.total,
      agentCallable: row.agentCallable,
      highRisk: row.highRisk
    })),
    deptCost: gov.deptRows.map(row => ({
      name: row.name,
      calls: row.calls,
      tokens: row.tokens,
      cost: row.cost,
      share: row.share
    })),
    dataSourceWarnings: gov.warnings.map(item => `${item.source}：${item.message}`)
  };
}

/** 组装完整页面上下文；数据均来自当前页面真实状态与当前账号权限 */
export function buildDashboardAssistantContext(input: {
  perms: DashboardPerms;
  activeTab: 'overview' | 'chat';
  home: DashboardHomeSnapshot | null;
  usage: UsagePanelSnapshot | null;
  governance: GovernancePanelSnapshot | null;
}): Record<string, unknown> {
  const { perms, activeTab, home, usage, governance } = input;
  const ctx: Record<string, unknown> = {
    page: 'AI 工作台',
    routePath: '/ai/dashboard',
    activeTab,
    viewMode: perms.overview ? 'admin' : 'personal',
    permissions: permissionFlags(perms),
    availablePages: allowedPageTargets(perms).map(item => ({ key: item.key, label: item.label, path: item.path })),
    note: '以上内容为当前页面展示内容且已按当前账号权限过滤；未出现的页面、数据或动作表示当前账号无权查看/操作，请如实告知用户无权限，不要猜测或编造。'
  };
  if (home) {
    ctx.dashboard = home.isAdminView ? buildAdminHomeContext(home, perms) : buildPersonalHomeContext(home);
  }
  if (perms.overview && activeTab === 'overview' && usage) {
    ctx.usageStatistics = buildUsageContext(usage);
  }
  if (perms.overview && activeTab === 'overview' && governance) {
    ctx.governance = buildGovernanceContext(governance);
  }
  return ctx;
}
