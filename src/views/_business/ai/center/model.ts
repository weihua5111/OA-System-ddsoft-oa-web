/**
 * AI 治理中心视图模型推导。20261225-chenweihua：
 * 只把既有后端数据映射为治理视角的行列与占比，不新增业务口径；
 * 风险等级、能力归属与 Agent 可调用性均以 Action Manifest 声明为唯一来源。
 */
import type { AiAclRule, AiAgent, AiSkill, AiTool, AiUsage, AiUsageRow } from '@/types/api/ai';
import type { AiCenterActionManifest, AiCenterActionStats, AiCenterOntologyItem } from '@/types/api/ai-center';

export type RiskLevel = 'L0' | 'L1' | 'L2' | 'L3' | 'L4';
/**
 * 20261225-chenweihua：后端对数值字段统一以字符串下发（实测 usage.cost="0.000000"、calls="152"、
 * capability.agentCount="1"、/action/stats 同样如此），派生层所有算术前必须过一次数值归一；
 * 非数字/空值一律按 0 处理，避免字符串拼接后出现 NaN。
 */
function toNumber(value: unknown): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

const RISK_LEVELS: RiskLevel[] = ['L0', 'L1', 'L2', 'L3', 'L4'];
/** L3 起为高风险写入，需确认或人工审批（与 v5 写入分级一致） */
const HIGH_RISK_FLOOR = 3;

const DOMAIN_LABELS: Record<string, string> = {
  asset: '资产管理',
  'collab-task': '协作任务',
  crm: '客户关系',
  file: '文件',
  form: '表单',
  hr: '人力资源',
  info: '信息发布',
  meeting: '会议',
  notice: '通知公告',
  okr: 'OKR',
  org: '组织与权限',
  platform: '平台配置',
  project: '项目管理',
  studio: '低代码工场',
  workbench: '工作台',
  workflow: '流程引擎'
};

const KIND_LABELS: Record<string, string> = {
  OBJECT: '业务对象',
  ACTION: '能力动作',
  METRIC: '指标',
  GLOSSARY: '术语',
  RULE: '规则',
  STATE_MACHINE: '状态机',
  EVENT: '事件',
  POLICY: '策略',
  UI_SCHEMA: '界面契约'
};

export function domainOf(actionCode: string): string {
  const head = String(actionCode || '').split('.')[0];
  return head || '未分组';
}

export function domainLabel(domain: string): string {
  return DOMAIN_LABELS[domain] ?? domain;
}

export function kindLabel(kind: string): string {
  return KIND_LABELS[String(kind || '').toUpperCase()] ?? kind;
}

export function riskLevelOf(action: AiCenterActionManifest): RiskLevel {
  const raw = String(action.risk ?? '').toUpperCase();
  return (RISK_LEVELS as string[]).includes(raw) ? (raw as RiskLevel) : 'L0';
}

export function isControlledAction(action: AiCenterActionManifest): boolean {
  return Boolean(action.requires_confirmation || action.requires_human_approval);
}

export function isHighRisk(action: AiCenterActionManifest): boolean {
  return RISK_LEVELS.indexOf(riskLevelOf(action)) >= HIGH_RISK_FLOOR;
}

export interface GovernanceKpis {
  actionTotal: number;
  agentCallable: number;
  controlledWrites: number;
  highRisk: number;
  ontologyActive: number;
  ontologyTotal: number;
  domainTotal: number;
  gatewayCalls: number;
  gatewayDenied: number;
}

export function deriveGovernanceKpis(
  actions: AiCenterActionManifest[],
  ontology: AiCenterOntologyItem[],
  stats: AiCenterActionStats | null
): GovernanceKpis {
  const domains = new Set<string>();
  let agentCallable = 0;
  let controlledWrites = 0;
  let highRisk = 0;
  actions.forEach(action => {
    domains.add(domainOf(action.action));
    if (action.agent_allowed) agentCallable += 1;
    if (isControlledAction(action)) controlledWrites += 1;
    if (isHighRisk(action)) highRisk += 1;
  });
  return {
    actionTotal: actions.length,
    agentCallable,
    controlledWrites,
    highRisk,
    ontologyActive: ontology.filter(item => String(item.status).toUpperCase() === 'ACTIVE').length,
    ontologyTotal: ontology.length,
    domainTotal: domains.size,
    gatewayCalls: toNumber(stats?.calls),
    gatewayDenied: toNumber(stats?.denied)
  };
}

export interface RiskBucket {
  level: RiskLevel;
  count: number;
  share: number;
}

export function buildRiskBuckets(actions: AiCenterActionManifest[]): RiskBucket[] {
  const counts = new Map<RiskLevel, number>();
  actions.forEach(action => {
    const level = riskLevelOf(action);
    counts.set(level, (counts.get(level) ?? 0) + 1);
  });
  const total = actions.length;
  return RISK_LEVELS.map(level => {
    const count = counts.get(level) ?? 0;
    return { level, count, share: total === 0 ? 0 : Math.round((count / total) * 100) };
  });
}

export interface DomainRow {
  domain: string;
  label: string;
  total: number;
  agentCallable: number;
  highRisk: number;
  controlled: number;
}

export function groupActionsByDomain(actions: AiCenterActionManifest[]): DomainRow[] {
  const map = new Map<string, DomainRow>();
  actions.forEach(action => {
    const domain = domainOf(action.action);
    const row = map.get(domain) ?? {
      domain,
      label: domainLabel(domain),
      total: 0,
      agentCallable: 0,
      highRisk: 0,
      controlled: 0
    };
    row.total += 1;
    if (action.agent_allowed) row.agentCallable += 1;
    if (isHighRisk(action)) row.highRisk += 1;
    if (isControlledAction(action)) row.controlled += 1;
    map.set(domain, row);
  });
  return [...map.values()].sort((a, b) => b.total - a.total || a.domain.localeCompare(b.domain));
}

export interface OntologyKindRow {
  kind: string;
  label: string;
  total: number;
  active: number;
}

export function groupOntologyByKind(items: AiCenterOntologyItem[]): OntologyKindRow[] {
  const map = new Map<string, OntologyKindRow>();
  items.forEach(item => {
    const kind = String(item.kind || 'UNKNOWN').toUpperCase();
    const row = map.get(kind) ?? { kind, label: kindLabel(kind), total: 0, active: 0 };
    row.total += 1;
    if (String(item.status).toUpperCase() === 'ACTIVE') row.active += 1;
    map.set(kind, row);
  });
  return [...map.values()].sort((a, b) => b.total - a.total || a.kind.localeCompare(b.kind));
}

export interface DeptCostRow {
  name: string;
  calls: number;
  tokens: number;
  cost: number;
  share: number;
}

export function buildDeptCostRows(rows: AiUsageRow[], limit = 5): DeptCostRow[] {
  const totalCost = rows.reduce((sum, row) => sum + toNumber(row.cost), 0);
  return [...rows]
    .sort((a, b) => toNumber(b.cost) - toNumber(a.cost))
    .slice(0, limit)
    .map(row => {
      const cost = toNumber(row.cost);
      return {
        name: row.name || '未归属',
        calls: toNumber(row.calls),
        tokens: toNumber(row.tokens),
        cost,
        share: totalCost <= 0 ? 0 : Math.round((cost / totalCost) * 100)
      };
    });
}

export interface CapabilityHealth {
  total: number;
  enabled: number;
  approvalRequired: number;
  referenced: number;
  aclAllow: number;
  aclDeny: number;
}

export function summarizeCapabilityHealth(tools: AiTool[], rules: AiAclRule[]): CapabilityHealth {
  let enabled = 0;
  let approvalRequired = 0;
  let referenced = 0;
  tools.forEach(tool => {
    if (tool.enabled) enabled += 1;
    if (tool.requiresApproval) approvalRequired += 1;
    if (toNumber(tool.agentCount) > 0) referenced += 1;
  });
  const aclAllow = rules.filter(rule => String(rule.effect).toUpperCase() === 'ALLOW').length;
  const aclDeny = rules.filter(rule => String(rule.effect).toUpperCase() === 'DENY').length;
  return { total: tools.length, enabled, approvalRequired, referenced, aclAllow, aclDeny };
}

export interface FdeSceneRow {
  agentId: string;
  name: string;
  status: string;
  skills: number;
  tools: number;
  knowledge: number;
  calls: number;
  failed: number;
  successRate: number | null;
}

export function buildFdeSceneRows(agents: AiAgent[], usage: AiUsage | null): FdeSceneRow[] {
  const byAgent = new Map<string, AiUsageRow>();
  (usage?.byAgent ?? []).forEach(row => byAgent.set(row.name, row));
  return agents
    .map(agent => {
      const hit = byAgent.get(agent.name);
      const calls = toNumber(hit?.calls);
      const failed = toNumber(hit?.failed);
      return {
        agentId: agent.id,
        name: agent.name,
        status: agent.status,
        skills: agent.skillIds?.length ?? 0,
        tools: agent.toolCodes?.length ?? 0,
        knowledge: agent.knowledgeIds?.length ?? 0,
        calls,
        failed,
        successRate: calls <= 0 ? null : Math.round(((calls - failed) / calls) * 100)
      };
    })
    .sort((a, b) => b.calls - a.calls || a.name.localeCompare(b.name));
}

/** 资产复用率：至少引用一项技能、能力或知识的 Agent 占比 */
export function reuseRatio(agents: AiAgent[]): number {
  if (agents.length === 0) return 0;
  const reused = agents.filter(agent => {
    const assets = (agent.skillIds?.length ?? 0) + (agent.toolCodes?.length ?? 0) + (agent.knowledgeIds?.length ?? 0);
    return assets > 0;
  }).length;
  return Math.round((reused / agents.length) * 100);
}

export interface AssetReuseRow {
  key: string;
  name: string;
  kind: '技能' | '能力';
  refs: number;
}

/** 复用排行展示上限：面板只放前 8 行，超出部分不滚动 */
const REUSE_RANK_LIMIT = 8;

export function buildAssetReuseRanking(agents: AiAgent[], skills: AiSkill[], tools: AiTool[]): AssetReuseRow[] {
  const skillRefs = new Map<string, number>();
  agents.forEach(agent => {
    (agent.skillIds ?? []).forEach(id => skillRefs.set(id, (skillRefs.get(id) ?? 0) + 1));
  });
  const skillRows: AssetReuseRow[] = skills
    .map(skill => ({
      key: `skill:${skill.id}`,
      name: skill.name,
      kind: '技能' as const,
      refs: skillRefs.get(skill.id) ?? 0
    }))
    .filter(row => row.refs > 0);
  const toolRows: AssetReuseRow[] = tools
    .map(tool => ({ key: `tool:${tool.code}`, name: tool.name, kind: '能力' as const, refs: tool.agentCount ?? 0 }))
    .filter(row => row.refs > 0);
  return [...skillRows, ...toolRows]
    .sort((a, b) => b.refs - a.refs || a.name.localeCompare(b.name))
    .slice(0, REUSE_RANK_LIMIT);
}
