/**
 * 20261228 任务 A：/audit 全页面 AI 原生 —— 路由页面描述器（契约 §3.1 冻结接口）。
 *
 * 职责：
 *  - 对 335 条已注册子路由（含 21 条动态参数路由与 workspace / catch-all）+ 44 条旧链接
 *    提供统一的页面元数据（标题 / 分组 / 7 大类 / 业务域 / 主语义对象 / 专项 key / 真实指标 /
 *    真实能力 ID）与 4 个固定格式页面级快捷 AI 任务；
 *  - 动态路由按模式匹配并抽取 params，routePath/fullPath 保留实值；
 *  - 未知路径返回安全默认描述器（title=路径），任何输入均不抛异常。
 *
 * 边界（契约 §3.1）：纯 TS，仅 import ../semantic/* 与 ../capabilities/* 的只读常量及同目录
 * 静态数据表；禁止 Vue / router / DOM / store 依赖。
 *
 * 指标 key 运行期经 listMetrics() 白名单过滤（禁止编造）；能力 ID 经 registry 的
 * BUILTIN_CAPABILITY_IDS 白名单过滤，并追加契约冻结的 3 个新页面能力 audit.page.*。
 */
import type { AuditObjectType } from '../semantic/objects';
import { listMetrics } from '../semantic/metrics';
import { BUILTIN_CAPABILITY_IDS } from '../capabilities/registry';
import {
  GROUP_CATEGORY_TITLE,
  NAV_GROUP_BY_PATH,
  REDIRECT_PATTERN_TITLES,
  ROUTE_PATTERN_TITLES
} from './route-pages.data';

/* ============================================================================
 * 契约 §3.1 导出类型（签名/字段逐字对齐，禁止改字段名）
 * ========================================================================== */

export type RoutePageDomain =
  | 'risk'
  | 'control'
  | 'audit'
  | 'remediation'
  | 'special'
  | 'compliance'
  | 'oversight'
  | 'intelligence'
  | 'system'
  | 'report';

export interface RoutePageQuickPrompt {
  id: 'brief' | 'analyze' | 'draft' | 'write';
  /** 中文标签，如「AI 解读本页」「AI 分析本页」「AI 生成草稿」「发起整改任务」 */
  label: string;
  /** 固定格式 prompt，见 buildQuickPrompts（C 的 planner 依赖逐字一致） */
  prompt: string;
}

export interface RoutePageDescriptor {
  /** 匹配到的注册路由 path 模式（不含 /audit/），动态路由形如 'finding/detail/:id' */
  path: string;
  /** 实际请求路径（不含 /audit/，保留动态参数实值），如 'finding/detail/FND-2026-001' */
  routePath: string;
  /** 完整实际路径，以 /audit/ 开头（用于 prompts / 路由动作） */
  fullPath: string;
  /** 中文标题（来自 route meta.title 或 nav title） */
  title: string;
  /** 所属分组（nav group；无则按分类/前缀推导） */
  group: string;
  /** 7 大类中文标题 */
  category: string;
  domain: RoutePageDomain;
  /** 主语义对象类型（可选） */
  objectType?: AuditObjectType;
  /** special/* 专项 key（如 'eng','econ-resp','it','overseas','inv' 等，供专项指标使用） */
  specialKey?: string;
  /** 4~6 个统一指标 key（必须来自 semantic/metrics 的真实 key） */
  metrics: string[];
  /** 推荐能力 ID（现有 44 个 + 新 3 个 audit.page.*） */
  capabilities: string[];
  /** 4 个页面级快捷任务（brief/analyze/draft/write） */
  quickPrompts: RoutePageQuickPrompt[];
  /** 动态参数（:id / :projectId 等实值） */
  params: Record<string, string>;
  /** 透传的 query（字符串化） */
  query: Record<string, string>;
}

/* ============================================================================
 * 常量：契约冻结的 3 个页面级能力（B 任务注册，注册前也允许出现在推荐列表）
 * ========================================================================== */

const PAGE_CAPABILITY_IDS = [
  'audit.page.brief',
  'audit.page.analyze',
  'audit.page.draft'
] as const;

/** 现有 44 个内置能力 + 3 个页面能力的运行期白名单（registry 为唯一事实源）。 */
const KNOWN_CAPABILITY_IDS: ReadonlySet<string> = new Set<string>([
  ...BUILTIN_CAPABILITY_IDS,
  ...PAGE_CAPABILITY_IDS
]);

/* ============================================================================
 * 指标池：全部 key 均来自 semantic/metrics.ts（58 个真实指标），运行期再过滤一次。
 * 按业务域给默认池，按主语义对象给更贴页的池；每个池 5~6 个，过滤后补足 4 个。
 * ========================================================================== */

const DOMAIN_METRIC_POOLS: Record<RoutePageDomain, string[]> = {
  risk: ['risk.total', 'risk.high', 'risk.mid', 'risk.low', 'finding.open'],
  control: ['control.total', 'control.effective', 'control.exception', 'procedure.rate', 'evidence.ready'],
  audit: ['finding.total', 'finding.open', 'project.total', 'procedure.total', 'workpaper.total', 'evidence.ready'],
  remediation: ['remediation.total', 'remediation.open', 'finding.open', 'finding.high', 'task.open'],
  special: [
    'special.types',
    'special.projects.total',
    'special.findings.total',
    'special.findings.open',
    'special.projects.active',
    'special.rectRate'
  ],
  compliance: ['regulation.total', 'report.total', 'approval.pending', 'evidence.ready', 'remediation.open'],
  oversight: ['risk.total', 'finding.total', 'finding.open', 'remediation.open', 'approval.pending', 'org.total'],
  intelligence: ['special.projects.total', 'finding.total', 'risk.total', 'task.open', 'report.total', 'org.total'],
  system: ['org.total', 'task.open', 'approval.pending', 'report.total', 'workpaper.total', 'risk.total'],
  report: ['report.total', 'finding.total', 'finding.closed', 'remediation.total', 'special.findings.total']
};

const OBJECT_METRIC_POOLS: Partial<Record<AuditObjectType, string[]>> = {
  risk: ['risk.total', 'risk.high', 'risk.mid', 'risk.low', 'finding.open'],
  control: ['control.total', 'control.effective', 'control.exception', 'procedure.rate', 'evidence.ready'],
  project: ['project.total', 'project.active', 'project.ongoing', 'project.highRisk', 'finding.total', 'procedure.total'],
  procedure: ['procedure.total', 'procedure.done', 'procedure.rate', 'control.total', 'evidence.ready'],
  finding: ['finding.total', 'finding.open', 'finding.closed', 'finding.high', 'finding.amountWan'],
  evidence: ['evidence.ready', 'evidence.partial', 'evidence.missing', 'workpaper.total', 'finding.total'],
  workpaper: ['workpaper.total', 'workpaper.reviewed', 'evidence.ready', 'finding.total', 'procedure.total'],
  remediation: ['remediation.total', 'remediation.open', 'finding.open', 'finding.high', 'task.open'],
  regulation: ['regulation.total', 'report.total', 'approval.pending', 'evidence.ready', 'remediation.open'],
  org: ['org.total', 'risk.total', 'control.total', 'task.open', 'approval.pending'],
  special_type: [
    'special.types',
    'special.projects.total',
    'special.findings.total',
    'special.findings.open',
    'special.projects.active',
    'special.rectRate'
  ],
  report: ['report.total', 'finding.total', 'finding.closed', 'remediation.total', 'special.findings.total'],
  task: ['task.open', 'remediation.open', 'approval.pending', 'finding.open', 'workpaper.total'],
  approval: ['approval.pending', 'task.open', 'remediation.open', 'report.total', 'org.total']
};

/** 过滤后不足 4 个时的全局补底池（同样全部为真实 key）。 */
const METRIC_FALLBACK = [
  'risk.total',
  'control.total',
  'finding.total',
  'remediation.open',
  'task.open',
  'org.total',
  'report.total',
  'evidence.ready'
];

let realMetricKeyCache: Set<string> | null = null;

/** 运行期真实指标 key 白名单；semantic 层异常时使用内置真实 key 兜底，保证描述器不抛错。 */
function getRealMetricKeys(): Set<string> {
  if (realMetricKeyCache) return realMetricKeyCache;
  try {
    realMetricKeyCache = new Set(listMetrics().map(metric => metric.key));
  } catch {
    realMetricKeyCache = new Set(METRIC_FALLBACK);
  }
  return realMetricKeyCache;
}

function pickMetrics(domain: RoutePageDomain, objectType?: AuditObjectType): string[] {
  const preferred = (objectType && OBJECT_METRIC_POOLS[objectType]) || DOMAIN_METRIC_POOLS[domain];
  const real = getRealMetricKeys();
  const picked: string[] = [];
  const push = (key: string): void => {
    if (picked.length >= 6) return;
    if (real.has(key) && !picked.includes(key)) picked.push(key);
  };
  preferred.forEach(push);
  if (picked.length < 4) METRIC_FALLBACK.forEach(push);
  // 极端情况下白名单异常导致不足 4：直接取白名单前若干个真实 key。
  if (picked.length < 4) {
    Array.from(real).forEach(push);
  }
  return picked.slice(0, 6);
}

/* ============================================================================
 * 能力池：仅引用 registry 中真实存在的 44 个能力 ID + 契约冻结的 3 个页面能力。
 * ========================================================================== */

const DOMAIN_CAPABILITY_POOLS: Record<RoutePageDomain, string[]> = {
  risk: ['audit.risk.list', 'audit.risk.analyze', 'audit.risk.get'],
  control: ['audit.control.list', 'audit.control.get', 'audit.rcm.summary', 'audit.procedure.list'],
  audit: ['audit.project.list', 'audit.project.get', 'audit.finding.list', 'audit.finding.get', 'audit.workpaper.list', 'audit.evidence.checklist'],
  remediation: ['audit.remediation.list', 'audit.remediation.suggest', 'audit.remediation.create'],
  special: [
    'audit.special.catalog',
    'audit.special.overview',
    'audit.special.analyze',
    'audit.special.project.list',
    'audit.special.finding.list',
    'audit.special.draft'
  ],
  compliance: ['audit.compliance.obligation.list', 'audit.regulation.search', 'audit.report.draft'],
  oversight: ['audit.approval.list', 'audit.org.list', 'audit.object.search', 'audit.legacy.catalog'],
  intelligence: ['audit.metric.get', 'audit.object.search', 'audit.overview.get', 'audit.legacy.catalog'],
  system: ['audit.task.my', 'audit.approval.list', 'audit.org.list', 'audit.legacy.catalog', 'audit.overview.get'],
  report: ['audit.report.draft', 'audit.report.export', 'audit.finding.list', 'audit.metric.get']
};

const OBJECT_CAPABILITY_POOLS: Partial<Record<AuditObjectType, string[]>> = {
  risk: ['audit.risk.list', 'audit.risk.analyze', 'audit.risk.get'],
  control: ['audit.control.list', 'audit.control.get', 'audit.rcm.summary'],
  project: ['audit.project.list', 'audit.project.get', 'audit.project.overview', 'audit.procedure.list'],
  procedure: ['audit.procedure.list', 'audit.procedure.checklist'],
  finding: ['audit.finding.list', 'audit.finding.get', 'audit.finding.analyze'],
  evidence: ['audit.evidence.checklist', 'audit.evidence.gap'],
  workpaper: ['audit.workpaper.list', 'audit.workpaper.draft'],
  remediation: ['audit.remediation.list', 'audit.remediation.suggest', 'audit.remediation.create'],
  regulation: ['audit.regulation.search', 'audit.compliance.obligation.list'],
  org: ['audit.org.list', 'audit.object.search'],
  special_type: ['audit.special.catalog', 'audit.special.overview', 'audit.special.analyze', 'audit.special.draft'],
  report: ['audit.report.draft', 'audit.report.export'],
  task: ['audit.task.my', 'audit.approval.list'],
  approval: ['audit.approval.list']
};

function pickCapabilities(domain: RoutePageDomain, objectType?: AuditObjectType): string[] {
  const preferred = (objectType && OBJECT_CAPABILITY_POOLS[objectType]) || DOMAIN_CAPABILITY_POOLS[domain];
  const picked: string[] = [...PAGE_CAPABILITY_IDS];
  for (const id of preferred) {
    if (picked.length >= 7) break;
    if (KNOWN_CAPABILITY_IDS.has(id) && !picked.includes(id)) picked.push(id);
  }
  // 兜底：保证至少 4 个且全部真实（页面 3 个 + 全局只读能力）。
  for (const id of ['audit.overview.get', 'audit.object.search', 'audit.metric.get']) {
    if (picked.length >= 5) break;
    if (KNOWN_CAPABILITY_IDS.has(id) && !picked.includes(id)) picked.push(id);
  }
  return picked;
}

/* ============================================================================
 * 分类规则：路径前缀 → domain / objectType / 兜底 nav group。
 * 前缀匹配同时接受 '/' 与 '-' 兄弟段（如 risk 命中 risk-category）。
 * ========================================================================== */

interface DomainRule {
  prefix: string;
  domain: RoutePageDomain;
  objectType?: AuditObjectType;
}

const DOMAIN_RULES: DomainRule[] = [
  { prefix: 'special', domain: 'special', objectType: 'special_type' },
  { prefix: 'compliance', domain: 'compliance', objectType: 'regulation' },
  { prefix: 'cm2', domain: 'compliance', objectType: 'regulation' },
  { prefix: 'regtech', domain: 'compliance', objectType: 'regulation' },
  { prefix: 'remediation', domain: 'remediation', objectType: 'remediation' },
  { prefix: 'accountability', domain: 'remediation', objectType: 'remediation' },
  { prefix: 'clue', domain: 'remediation' },
  { prefix: 'risk', domain: 'risk', objectType: 'risk' },
  { prefix: 'erm', domain: 'risk', objectType: 'risk' },
  { prefix: 'quant', domain: 'risk' },
  { prefix: 'warn', domain: 'risk' },
  { prefix: 'profile', domain: 'risk' },
  { prefix: 'profile2', domain: 'risk' },
  { prefix: 'partner', domain: 'risk' },
  { prefix: 'partner2', domain: 'risk' },
  { prefix: 'linkage', domain: 'oversight' },
  { prefix: 'supervision', domain: 'oversight' },
  { prefix: 'penetration', domain: 'oversight' },
  { prefix: 'governance', domain: 'oversight' },
  { prefix: 'board', domain: 'oversight', objectType: 'report' },
  { prefix: 'fraud', domain: 'oversight' },
  { prefix: 'portal/report', domain: 'oversight' },
  { prefix: 'assurance', domain: 'oversight' },
  { prefix: 'external', domain: 'oversight' },
  { prefix: 'mre', domain: 'oversight' },
  { prefix: 'control', domain: 'control', objectType: 'control' },
  { prefix: 'rcm', domain: 'control', objectType: 'control' },
  { prefix: 'sod', domain: 'control', objectType: 'control' },
  { prefix: 'csa', domain: 'control' },
  { prefix: 'test', domain: 'control' },
  { prefix: 'deficiency', domain: 'control', objectType: 'finding' },
  { prefix: 'ics', domain: 'control' },
  { prefix: 'std', domain: 'control' },
  { prefix: 'rulebook', domain: 'control', objectType: 'regulation' },
  { prefix: 'framework', domain: 'control' },
  { prefix: 'evaluation', domain: 'control' },
  { prefix: 'plan', domain: 'audit', objectType: 'project' },
  { prefix: 'project', domain: 'audit', objectType: 'project' },
  { prefix: 'pbc', domain: 'audit', objectType: 'project' },
  { prefix: 'portal/pbc', domain: 'audit', objectType: 'project' },
  { prefix: 'universe', domain: 'audit', objectType: 'org' },
  { prefix: 'finding', domain: 'audit', objectType: 'finding' },
  { prefix: 'issue', domain: 'audit', objectType: 'finding' },
  { prefix: 'evidence', domain: 'audit', objectType: 'evidence' },
  { prefix: 'workpaper', domain: 'audit', objectType: 'workpaper' },
  { prefix: 'archive', domain: 'audit', objectType: 'workpaper' },
  { prefix: 'interview', domain: 'audit' },
  { prefix: 'report', domain: 'report', objectType: 'report' },
  { prefix: 'review', domain: 'report', objectType: 'report' },
  { prefix: 'report-center', domain: 'report', objectType: 'report' },
  { prefix: 'analytics', domain: 'intelligence' },
  { prefix: 'copilot', domain: 'intelligence' },
  { prefix: 'automation', domain: 'intelligence' },
  { prefix: 'processmining', domain: 'intelligence' },
  { prefix: 'docai', domain: 'intelligence' },
  { prefix: 'platform', domain: 'intelligence' },
  { prefix: 'mobile-preview', domain: 'intelligence' },
  { prefix: 'insight', domain: 'intelligence' },
  { prefix: 'strategy', domain: 'audit' },
  { prefix: 'knowledge/law', domain: 'compliance', objectType: 'regulation' },
  { prefix: 'knowledge', domain: 'system' },
  { prefix: 'resource', domain: 'system', objectType: 'org' },
  { prefix: 'timesheet', domain: 'system', objectType: 'task' },
  { prefix: 'talent', domain: 'system' },
  { prefix: 'quality', domain: 'system' },
  { prefix: 'config', domain: 'system' },
  { prefix: 'logs', domain: 'system' },
  { prefix: 'grc', domain: 'control' },
  { prefix: 'workspace', domain: 'system' },
  { prefix: 'dashboard', domain: 'system' },
  { prefix: 'approval', domain: 'system', objectType: 'approval' }
];

/** 兜底 nav group（仅当 NAV_GROUP_BY_PATH 无精确映射时使用，键为路径前缀，最长优先）。 */
const FALLBACK_GROUP_RULES: Array<[string, string]> = [
  ['dashboard', '工作台'],
  ['report-center', '工作台'],
  ['workspace', '工作台'],
  ['approval', '工作台'],
  ['insight', '领导洞察'],
  ['warn', '风险预警'],
  ['profile', '企业画像与信用'],
  ['profile2', '企业画像与信用'],
  ['partner', '企业画像与信用'],
  ['partner2', '企业画像与信用'],
  ['quant', '风险量化与监测'],
  ['erm', '全面风险管理'],
  ['risk', '全面风险管理'],
  ['linkage', '穿透式监督'],
  ['supervision', '穿透式监督'],
  ['penetration', '穿透式监督'],
  ['governance', '专项审计扩展'],
  ['board', '董事会审计'],
  ['fraud', '舞弊与廉洁'],
  ['portal/report', '舞弊与廉洁'],
  ['assurance', '保证协同与外审'],
  ['external', '保证协同与外审'],
  ['mre', '内控监督与评价'],
  ['compliance', '合规管理'],
  ['cm2', '合规管理'],
  ['regtech', '监管科技'],
  ['control', '内控与 RCM'],
  ['rcm', '内控与 RCM'],
  ['sod', '内控与 RCM'],
  ['ics', '内控与 RCM'],
  ['grc', 'GRC 体系与文化'],
  ['csa', 'CSA 与控制测试'],
  ['test', 'CSA 与控制测试'],
  ['deficiency', 'CSA 与控制测试'],
  ['std', '标准与手册'],
  ['rulebook', '标准与手册'],
  ['framework', '标准与手册'],
  ['evaluation', '内控监督与评价'],
  ['plan', '审计计划'],
  ['universe', '审计计划'],
  ['project', '审计项目与底稿'],
  ['pbc', '审计项目与底稿'],
  ['portal/pbc', '审计项目与底稿'],
  ['finding', '审计项目与底稿'],
  ['workpaper', '审计项目与底稿'],
  ['evidence', '审计项目与底稿'],
  ['interview', '审计项目与底稿'],
  ['archive', '审计项目与底稿'],
  ['report', '审计项目与底稿'],
  ['review', '审计项目与底稿'],
  ['issue', '整改与问责'],
  ['remediation', '整改与问责'],
  ['accountability', '整改与问责'],
  ['clue', '整改与问责'],
  ['special', '专项审计'],
  ['strategy', '专项审计'],
  ['analytics', '数据审计'],
  ['copilot', 'AI 与自动化'],
  ['automation', 'AI 与自动化'],
  ['processmining', 'AI 与自动化'],
  ['docai', 'AI 与自动化'],
  ['platform', 'AI 与自动化'],
  ['mobile-preview', 'AI 与自动化'],
  ['quality', '质量与保密'],
  ['resource', '审计资源与人才'],
  ['timesheet', '审计资源与人才'],
  ['talent', '审计资源与人才'],
  ['knowledge', '审计资源与人才'],
  ['config', '系统配置'],
  ['logs', '系统配置']
];

const DOMAIN_CATEGORY_FALLBACK: Record<RoutePageDomain, string> = {
  risk: '风险与内控',
  control: '风险与内控',
  audit: '审计作业',
  remediation: '审计作业',
  special: '审计作业',
  compliance: '合规与制度',
  oversight: '监督与治理',
  intelligence: '数据与智能',
  system: '体系与配置',
  report: '工作台'
};

function matchPrefixRule<T extends { prefix: string }>(rules: T[], pattern: string): T | undefined {
  let best: T | undefined;
  let bestLen = -1;
  for (const rule of rules) {
    const p = rule.prefix;
    const hit = pattern === p || pattern.startsWith(`${p}/`) || pattern.startsWith(`${p}-`);
    if (hit && p.length > bestLen) {
      best = rule;
      bestLen = p.length;
    }
  }
  return best;
}

function resolveGroup(pattern: string): string {
  const exact = NAV_GROUP_BY_PATH[pattern];
  if (exact) return exact;
  const fallback = matchPrefixRule(
    FALLBACK_GROUP_RULES.map(([prefix, group]) => ({ prefix, group })),
    pattern
  );
  if (fallback) return fallback.group;
  return '工作台';
}

function resolveCategory(group: string, domain: RoutePageDomain): string {
  return GROUP_CATEGORY_TITLE[group] || DOMAIN_CATEGORY_FALLBACK[domain];
}

function resolveSpecialKey(pattern: string): string | undefined {
  if (!pattern.startsWith('special/')) return undefined;
  const key = pattern.slice('special/'.length).split('/')[0];
  return key ? key : undefined;
}

/* ============================================================================
 * 路径规范化 / 动态模式匹配 / query 解析
 * ========================================================================== */

function parseQueryString(queryString: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!queryString) return result;
  for (const pair of queryString.split('&')) {
    if (!pair) continue;
    const eq = pair.indexOf('=');
    const rawKey = eq >= 0 ? pair.slice(0, eq) : pair;
    const rawValue = eq >= 0 ? pair.slice(eq + 1) : '';
    try {
      const key = decodeURIComponent(rawKey.replace(/\+/g, ' '));
      const value = decodeURIComponent(rawValue.replace(/\+/g, ' '));
      if (key) result[key] = value;
    } catch {
      // 非法百分号编码时保留原始串，不抛异常。
      if (rawKey) result[rawKey] = rawValue;
    }
  }
  return result;
}

interface NormalizedInput {
  routePath: string;
  embeddedQuery: Record<string, string>;
}

/** 去掉 origin、/audit 前缀、hash、query 与首尾斜杠；空路径回退 dashboard。 */
function normalizeInput(input: string): NormalizedInput {
  let raw = String(input ?? '').trim();
  if (!raw) return { routePath: 'dashboard', embeddedQuery: {} };
  raw = raw.replace(/^[a-z][a-z0-9+.-]*:\/\/[^/]+/i, '');
  if (raw.startsWith('/audit/')) raw = raw.slice('/audit/'.length);
  else if (raw === '/audit') raw = '';
  const hashIndex = raw.indexOf('#');
  if (hashIndex >= 0) raw = raw.slice(0, hashIndex);
  let queryString = '';
  const queryIndex = raw.indexOf('?');
  if (queryIndex >= 0) {
    queryString = raw.slice(queryIndex + 1);
    raw = raw.slice(0, queryIndex);
  }
  raw = raw.replace(/^\/+/, '').replace(/\/+$/, '');
  if (!raw) raw = 'dashboard';
  return { routePath: raw, embeddedQuery: parseQueryString(queryString) };
}

interface PatternMatch {
  pattern: string;
  params: Record<string, string>;
  score: number;
  catchAll: boolean;
}

function isCatchAllPattern(pattern: string): boolean {
  return pattern.split('/').some(seg => seg.startsWith(':pathMatch'));
}

function decodeSegment(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * 动态模式匹配：段数一致 + 静态段逐字相等；:param 段捕获任意非空值。
 * 静态段越多得分越高，确保 rcm/list 优先于 rcm/:id；catch-all 仅兜底。
 */
function matchRoutePattern(routePath: string, patterns: string[]): PatternMatch | null {
  const segments = routePath.split('/').filter(seg => seg.length > 0);
  let best: PatternMatch | null = null;
  for (const pattern of patterns) {
    const patternSegments = pattern.split('/');
    if (isCatchAllPattern(pattern)) {
      if (patternSegments.length === 1 && segments.length > 0) {
        const candidate: PatternMatch = {
          pattern,
          params: { pathMatch: segments.join('/') },
          score: 0,
          catchAll: true
        };
        if (!best || candidate.score > best.score) best = candidate;
      }
      continue;
    }
    if (patternSegments.length !== segments.length) continue;
    const params: Record<string, string> = {};
    let staticCount = 0;
    let ok = true;
    for (let i = 0; i < patternSegments.length; i += 1) {
      const patternSegment = patternSegments[i];
      const actualSegment = segments[i];
      if (patternSegment.startsWith(':')) {
        const name = patternSegment.slice(1).split(/[()?]/)[0];
        if (!actualSegment) {
          ok = false;
          break;
        }
        params[name] = decodeSegment(actualSegment);
      } else if (patternSegment === actualSegment) {
        staticCount += 1;
      } else {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    const candidate: PatternMatch = {
      pattern,
      params,
      score: staticCount * 100 + patternSegments.length,
      catchAll: false
    };
    if (!best || candidate.score > best.score) best = candidate;
  }
  return best;
}

/* ============================================================================
 * 固定格式快捷 prompt（契约 §3.1，C 的 planner 依赖逐字一致，禁止改格式）
 * ========================================================================== */

function buildQuickPrompts(fullPath: string): RoutePageQuickPrompt[] {
  return [
    { id: 'brief', label: 'AI 解读本页', prompt: `【本页解读】${fullPath}` },
    { id: 'analyze', label: 'AI 分析本页', prompt: `【本页分析】${fullPath}` },
    { id: 'draft', label: 'AI 生成草稿', prompt: `【本页草稿】${fullPath}` },
    { id: 'write', label: '发起整改任务', prompt: '给未闭环高风险问题生成整改建议并发起整改任务' }
  ];
}

/* ============================================================================
 * 主入口
 * ========================================================================== */

const REGISTERED_PATTERNS: string[] = Object.keys(ROUTE_PATTERN_TITLES);
const REDIRECT_PATTERNS: string[] = Object.keys(REDIRECT_PATTERN_TITLES);
const MATCH_PATTERNS: string[] = [...REGISTERED_PATTERNS, ...REDIRECT_PATTERNS];

/** 已覆盖的注册 path 模式（含动态模式与 workspace）；供验收脚本对齐 335 条路由。 */
export function listRoutePagePatterns(): string[] {
  return [...REGISTERED_PATTERNS];
}

function buildDefaultDescriptor(
  routePath: string,
  fullPath: string,
  query: Record<string, string>,
  params: Record<string, string>,
  matchedPattern?: string
): RoutePageDescriptor {
  const domain: RoutePageDomain = 'system';
  const group = resolveGroup(matchedPattern || routePath);
  const category = resolveCategory(group, domain);
  return {
    path: matchedPattern || routePath,
    routePath,
    fullPath,
    title: matchedPattern
      ? ROUTE_PATTERN_TITLES[matchedPattern] || REDIRECT_PATTERN_TITLES[matchedPattern] || routePath
      : routePath,
    group,
    category,
    domain,
    metrics: pickMetrics(domain),
    capabilities: pickCapabilities(domain),
    quickPrompts: buildQuickPrompts(fullPath),
    params,
    query
  };
}

/**
 * 解析任意 /audit 路径为页面描述器。
 * @param routePath 实际路径，可含 /audit/ 前缀、query、hash 与动态实值
 * @param query 额外透传 query（字符串化），优先级高于路径内嵌 query
 */
export function resolveRoutePage(
  routePath: string,
  query?: Record<string, string>
): RoutePageDescriptor {
  try {
    const normalized = normalizeInput(routePath);
    const finalQuery: Record<string, string> = {
      ...normalized.embeddedQuery,
      ...(query || {})
    };
    const actualPath = normalized.routePath;
    const fullPath = `/audit/${actualPath}`;
    const match = matchRoutePattern(actualPath, MATCH_PATTERNS);

    // 完全未知路径（仅命中 catch-all 或无任何匹配）：安全默认描述器，title=路径，不抛异常。
    if (!match || match.catchAll) {
      return buildDefaultDescriptor(actualPath, fullPath, finalQuery, match?.params || {});
    }

    const pattern = match.pattern;
    const title =
      ROUTE_PATTERN_TITLES[pattern] || REDIRECT_PATTERN_TITLES[pattern] || actualPath;
    const domainRule = matchPrefixRule(DOMAIN_RULES, pattern);
    const domain: RoutePageDomain = domainRule?.domain || 'system';
    const objectType = domainRule?.objectType;
    const specialKey = resolveSpecialKey(pattern);
    const group = resolveGroup(pattern);
    const category = resolveCategory(group, domain);

    return {
      path: pattern,
      routePath: actualPath,
      fullPath,
      title,
      group,
      category,
      domain,
      ...(objectType ? { objectType } : {}),
      ...(specialKey ? { specialKey } : {}),
      metrics: pickMetrics(domain, objectType),
      capabilities: pickCapabilities(domain, objectType),
      quickPrompts: buildQuickPrompts(fullPath),
      params: match.params,
      query: finalQuery
    };
  } catch {
    // 最后防线：任何意外输入都返回可渲染的安全描述器，绝不向调用方抛异常。
    const safePath = String(routePath || '').replace(/^\/audit\//, '').split('?')[0] || 'dashboard';
    const safeFull = `/audit/${safePath}`;
    return {
      path: safePath,
      routePath: safePath,
      fullPath: safeFull,
      title: safePath,
      group: '工作台',
      category: '体系与配置',
      domain: 'system',
      metrics: pickMetrics('system'),
      capabilities: pickCapabilities('system'),
      quickPrompts: buildQuickPrompts(safeFull),
      params: {},
      query: { ...(query || {}) }
    };
  }
}
