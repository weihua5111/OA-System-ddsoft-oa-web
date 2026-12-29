/**
 * 20261228 任务 B：页面级 AI 原生能力 —— audit.page.brief（READ）。
 *
 * 契约 §3.2：
 * - 仅读 ctx.repo / semantic/metrics / ai-native/route-pages，不写业务数据；
 * - 块 shape 严格对齐 blocks/types.ts，每个块具备 id/version/dataReady/sourceRefs；
 * - 数据全部来自当前仓储（含 S5 运行时新建的整改单），不造小种子；
 * - 本文件同时导出页面数据装配工具，供 analyze/page.ts、draft/page.ts 复用。
 *
 * 边界：纯 TS，禁止 Vue/DOM/网络依赖。
 */
import type { AuditCapability, CapabilityContext, CapabilityResult } from '../types';
import type { AuditObjectRef, AuditObjectType } from '../../semantic/objects';
import type {
  ChartBlock,
  ChartData,
  DataTableColumn,
  DataTableRow,
  EvidenceChecklistItem,
  KpiGridBlock,
  KpiGridItem,
  NextActionsBlock,
  RiskListItem
} from '../../blocks/types';
import { resolveRepo } from '../repository';
import type { AuditRepository } from '../repository-types';
import { getMetric, metricRef } from '../../semantic/metrics';
// 注意：route-pages.ts 顶层读取 registry 的 BUILTIN_CAPABILITY_IDS，而 registry 会静态
// 注册本能力模块；若在此静态 import 会形成 ESM 初始化环（TDZ）。因此仅保留类型导入，
// 运行期在 execute 内动态加载，确保 registry 先完成初始化。
import type { RoutePageDescriptor, RoutePageDomain } from '../../ai-native/route-pages';
import {
  chartBlock,
  kpiBlock,
  kpiItem,
  makeRef,
  makeResult,
  nextActionsBlock,
  riskBlock,
  tableBlock,
  toNumber
} from '../shared/blocks';
import { EMPTY_OUTPUT_SCHEMA, ROUTES, asObject, objectSchema, str } from '../shared/capability';

export const PAGE_DEFAULT_PATH = '/audit/dashboard';
/** 契约 §3.2：dataTable 分页固定 page=1/pageSize=8 */
export const PAGE_TABLE_SIZE = 8;
/** 描述器指标缺失/非法时的真实指标兜底（全部来自 semantic/metrics） */
const FALLBACK_METRIC_KEYS = [
  'risk.total',
  'control.total',
  'finding.total',
  'remediation.total',
  'evidence.ready',
  'org.total'
];

const STATIC_ROUTE_SEGMENTS = new Set([
  'dashboard',
  'list',
  'detail',
  'home',
  'edit',
  'view',
  'create',
  'new',
  'my',
  'center',
  'matrix',
  'library',
  'board',
  'report',
  'reports',
  'index',
  'config',
  'tasks',
  'objects',
  'governance',
  'workspace',
  'approval',
  'old',
  'legacy',
  'redirect',
  'profile',
  'intel'
]);

const STATUS_LABELS: Record<string, string> = {
  OPEN: '未关闭',
  ASSESSING: '评估中',
  MITIGATING: '缓解中',
  CLOSED: '已关闭',
  EFFECTIVE: '有效',
  PARTIAL: '部分有效',
  EXCEPTION: '例外/失效',
  NA: '不适用',
  PLANNED: '待启动',
  ONGOING: '在审',
  REPORTING: '报告审理中',
  RECTIFYING: '整改中',
  SUSPENDED: '已暂停',
  DONE: '已完成',
  NOT_STARTED: '未开始',
  IN_PROGRESS: '进行中',
  PENDING: '待处理',
  SUBMITTED: '已提交',
  VERIFIED: '已验证',
  REJECTED: '已驳回',
  READY: '已具备',
  MISSING: '缺失',
  DRAFT: '草稿',
  REVIEWING: '复核中',
  REVIEWED: '已复核',
  ARCHIVED: '已归档',
  ACTIVE: '生效中',
  PENDING_REVIEW: '待复核',
  EXPIRED: '已过期',
  DOING: '处理中',
  OVERDUE: '已逾期',
  HIGH: '高',
  MID: '中',
  LOW: '低',
  CRITICAL: '严重'
};

export function statusLabel(value: unknown): string {
  const key = String(value ?? '');
  if (!key) return '未填写';
  return STATUS_LABELS[key] || key;
}

export function dedupeRefs(refs: Array<AuditObjectRef | undefined | null>): AuditObjectRef[] {
  const seen = new Set<string>();
  const out: AuditObjectRef[] = [];
  refs.forEach(ref => {
    if (!ref) return;
    const key = `${ref.type}|${ref.id}|${ref.metricKey || ''}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push(ref);
  });
  return out;
}

/* ------------------------------------------------------------------ */
/* 路径规范化与描述器解析                                                */
/* ------------------------------------------------------------------ */

export interface NormalizedPageInput {
  /** 不含 /audit/ 前缀的实际路径 */
  routePath: string;
  query: Record<string, string>;
  /** 原始 path（可能含 /audit/ 前缀与 query） */
  rawPath: string;
}

export function normalizePageInput(input: unknown): NormalizedPageInput {
  const a = asObject(input);
  const raw = str(a.path, PAGE_DEFAULT_PATH) || PAGE_DEFAULT_PATH;
  const qIndex = raw.indexOf('?');
  const pathPart = qIndex >= 0 ? raw.slice(0, qIndex) : raw;
  const query: Record<string, string> = {};
  if (qIndex >= 0) {
    try {
      new URLSearchParams(raw.slice(qIndex + 1)).forEach((v, k) => {
        query[k] = v;
      });
    } catch {
      /* query 解析失败时忽略，不影响路径解析 */
    }
  }
  const extraQuery = asObject(a.query);
  Object.keys(extraQuery).forEach(k => {
    if (extraQuery[k] !== undefined && extraQuery[k] !== null) query[k] = String(extraQuery[k]);
  });

  let routePath = pathPart;
  if (routePath.startsWith('/audit/')) routePath = routePath.slice('/audit/'.length);
  else if (routePath === '/audit') routePath = 'dashboard';
  else if (routePath.startsWith('/')) routePath = routePath.slice(1);
  routePath = routePath.replace(/^\/+|\/+$/g, '');
  if (!routePath) routePath = 'dashboard';
  return { routePath, query, rawPath: pathPart };
}

function fallbackDescriptor(n: NormalizedPageInput): RoutePageDescriptor {
  const fullPath = `/audit/${n.routePath}`;
  return {
    path: n.routePath,
    routePath: n.routePath,
    fullPath,
    title: n.routePath,
    group: '',
    category: '',
    domain: 'system' as RoutePageDomain,
    metrics: ['risk.total', 'control.total', 'finding.total', 'remediation.total'],
    capabilities: ['audit.page.brief', 'audit.page.analyze', 'audit.page.draft'],
    quickPrompts: [],
    params: {},
    query: n.query
  };
}

export interface ResolvedPage {
  descriptor: RoutePageDescriptor;
  normalized: NormalizedPageInput;
}

type RoutePagesModule = typeof import('../../ai-native/route-pages');
let routePagesModulePromise: Promise<RoutePagesModule> | null = null;

function loadRoutePagesModule(): Promise<RoutePagesModule> {
  if (!routePagesModulePromise) {
    routePagesModulePromise = import('../../ai-native/route-pages');
  }
  return routePagesModulePromise;
}

/** 调用 A 交付的 resolveRoutePage；任何异常都回退安全描述器，保证不抛错。 */
export async function resolvePageDescriptor(input: unknown): Promise<ResolvedPage> {
  const normalized = normalizePageInput(input);
  let descriptor: RoutePageDescriptor;
  try {
    const routePages = await loadRoutePagesModule();
    descriptor = routePages.resolveRoutePage(normalized.routePath, normalized.query);
  } catch {
    descriptor = fallbackDescriptor(normalized);
  }
  if (!descriptor || typeof descriptor !== 'object') descriptor = fallbackDescriptor(normalized);
  const d: RoutePageDescriptor = {
    ...fallbackDescriptor(normalized),
    ...descriptor,
    metrics: Array.isArray(descriptor.metrics) ? descriptor.metrics.filter(k => typeof k === 'string') : [],
    capabilities: Array.isArray(descriptor.capabilities) ? descriptor.capabilities : [],
    quickPrompts: Array.isArray(descriptor.quickPrompts) ? descriptor.quickPrompts : [],
    params: descriptor.params && typeof descriptor.params === 'object' ? descriptor.params : {},
    query: descriptor.query && typeof descriptor.query === 'object' ? descriptor.query : normalized.query
  };
  if (!d.fullPath) d.fullPath = `/audit/${d.routePath || normalized.routePath}`;
  if (!d.routePath) d.routePath = normalized.routePath;
  if (!d.title) d.title = d.routePath || normalized.routePath;
  return { descriptor: d, normalized };
}

/** 从描述器 params / 路径末段提取动态详情 ID（如 FND-2026-001、REC-2026-001、PRJ-...）。 */
export function extractDetailId(d: RoutePageDescriptor): string | undefined {
  const paramValues = Object.values(d.params || {})
    .map(v => String(v ?? '').trim())
    .filter(Boolean);
  const idLike = (s: string): boolean =>
    s.length >= 3 && /[A-Za-z]/.test(s) && /\d/.test(s) && !STATIC_ROUTE_SEGMENTS.has(s.toLowerCase());
  let hit = paramValues.find(idLike);
  if (!hit) hit = paramValues.find(s => s.length >= 3 && !STATIC_ROUTE_SEGMENTS.has(s.toLowerCase()));
  if (!hit) {
    const segments = String(d.routePath || '')
      .split('/')
      .filter(Boolean);
    for (let i = segments.length - 1; i >= 0; i -= 1) {
      if (idLike(segments[i])) {
        hit = segments[i];
        break;
      }
    }
  }
  return hit;
}

/* ------------------------------------------------------------------ */
/* 域 → 台账类型映射                                                    */
/* ------------------------------------------------------------------ */

export type PageKind =
  | 'risk'
  | 'control'
  | 'project'
  | 'finding'
  | 'evidence'
  | 'workpaper'
  | 'remediation'
  | 'obligation'
  | 'org'
  | 'task'
  | 'procedure'
  | 'special'
  | 'approval'
  | 'generic';

const OBJECT_KIND_MAP: Partial<Record<AuditObjectType, PageKind>> = {
  risk: 'risk',
  control: 'control',
  project: 'project',
  procedure: 'procedure',
  finding: 'finding',
  evidence: 'evidence',
  workpaper: 'workpaper',
  remediation: 'remediation',
  regulation: 'obligation',
  org: 'org',
  task: 'task',
  approval: 'approval',
  special_type: 'special',
  report: 'generic'
};

const DOMAIN_KIND_MAP: Record<RoutePageDomain, PageKind> = {
  risk: 'risk',
  control: 'control',
  audit: 'finding',
  remediation: 'remediation',
  special: 'special',
  compliance: 'obligation',
  oversight: 'risk',
  intelligence: 'finding',
  report: 'workpaper',
  system: 'org'
};

function resolveKind(d: RoutePageDescriptor): PageKind {
  return (d.objectType && OBJECT_KIND_MAP[d.objectType]) || DOMAIN_KIND_MAP[d.domain] || 'finding';
}

/* ------------------------------------------------------------------ */
/* 指标 KPI 装配（每项 sourceRef 来自 metricRef）                        */
/* ------------------------------------------------------------------ */

function toneForMetric(key: string): KpiGridItem['tone'] {
  const k = key.toLowerCase();
  if (/(^|\.)(high|missing|exception|overdue)/.test(k)) return 'danger';
  if (/(open|partial|pending|amountwan)/.test(k)) return 'warning';
  if (/(effective|ready|closed|done|rate)/.test(k)) return 'success';
  if (/(total|count|types)/.test(k)) return 'primary';
  return undefined;
}

export interface MetricKpiResult {
  items: KpiGridItem[];
  refs: AuditObjectRef[];
  keys: string[];
}

export function collectMetricItems(d: RoutePageDescriptor, limit = 6): MetricKpiResult {
  const wanted: string[] = [];
  (d.metrics || []).forEach(key => {
    if (typeof key === 'string' && getMetric(key) && !wanted.includes(key)) wanted.push(key);
  });
  // 描述器指标不足 4 个时，用真实指标兜底（禁止编造 key）
  for (const key of FALLBACK_METRIC_KEYS) {
    if (wanted.length >= 4) break;
    if (getMetric(key) && !wanted.includes(key)) wanted.push(key);
  }
  const keys = wanted.slice(0, Math.max(4, Math.min(6, limit)));
  const items: KpiGridItem[] = [];
  const refs: AuditObjectRef[] = [];
  keys.forEach(key => {
    const metric = getMetric(key);
    if (!metric) return;
    const ref = metricRef(key) || makeRef('special_type', 'audit-metric', metric.label, ROUTES.dashboard, key);
    refs.push(ref);
    items.push(
      kpiItem(key, metric.label, metric.value, ref, metric.unit || undefined, toneForMetric(key), metric.note)
    );
  });
  return { items, refs, keys };
}

export function buildPageKpiBlock(
  d: RoutePageDescriptor,
  title?: string
): { block: KpiGridBlock; refs: AuditObjectRef[] } {
  const { items, refs } = collectMetricItems(d);
  const block = kpiBlock(title || `本页关键指标（${d.title}）`, items, {
    refs,
    fallbackRoute: d.fullPath || ROUTES.dashboard
  });
  return { block, refs };
}

/* ------------------------------------------------------------------ */
/* 台账表装配                                                           */
/* ------------------------------------------------------------------ */

export interface DistBucket {
  label: string;
  value: number;
}

export interface PageTableBundle {
  kind: PageKind;
  title: string;
  columns: DataTableColumn[];
  /** 排序+截断前的全部真实行（供风险列表/草稿复用） */
  allRows: DataTableRow[];
  /** 已按详情/新建优先排序并截断到 PAGE_TABLE_SIZE 的展示行 */
  rows: DataTableRow[];
  total: number;
  ref: AuditObjectRef;
  chart: ChartBlock | null;
  detailId?: string;
  notice?: string;
}

interface RawTableSpec {
  kind: PageKind;
  title: string;
  columns: DataTableColumn[];
  allRows: DataTableRow[];
  ref: AuditObjectRef;
  chartTitle?: string;
  chartField?: string;
  chartOrder?: string[];
  chartType?: 'pie' | 'bar';
  chartUnit?: string;
  detailId?: string;
  createdFirst?: boolean;
  notice?: string;
}

function countBy(rows: DataTableRow[], field: string, order?: string[]): DistBucket[] {
  const map = new Map<string, number>();
  rows.forEach(row => {
    const raw = row[field];
    const key = raw === null || raw === undefined || raw === '' ? '未填写' : String(raw);
    map.set(key, (map.get(key) || 0) + 1);
  });
  const keys = Array.from(map.keys());
  if (order && order.length) {
    const known = order.filter(k => map.has(k));
    const rest = keys.filter(k => !order.includes(k));
    keys.splice(0, keys.length, ...known, ...rest);
  }
  return keys.map(label => ({ label: statusLabel(label), value: map.get(label) || 0 }));
}

interface PrioritizeOptions {
  detailId?: string;
  idKeys: string[];
  createdFirst?: boolean;
}

function prioritizeRows(rows: DataTableRow[], opts: PrioritizeOptions): DataTableRow[] {
  const { detailId, idKeys, createdFirst } = opts;
  const arr = [...rows];
  const matched = (row: DataTableRow): boolean =>
    Boolean(detailId) &&
    idKeys.some(key => {
      const v = row[key];
      return v !== undefined && v !== null && (String(v) === detailId || String(v).includes(detailId as string));
    });
  arr.sort((a, b) => {
    const am = matched(a) ? 0 : 1;
    const bm = matched(b) ? 0 : 1;
    if (am !== bm) return am - bm;
    if (createdFirst) {
      const ac = a.created ? 0 : 1;
      const bc = b.created ? 0 : 1;
      if (ac !== bc) return ac - bc;
    }
    return 0;
  });
  return arr;
}

function finalizeSpec(raw: RawTableSpec, fallbackRoute: string): PageTableBundle {
  const ordered = prioritizeRows(raw.allRows, {
    detailId: raw.detailId,
    idKeys: ['id', 'findingId', 'projectId', 'objectId', 'code'],
    createdFirst: Boolean(raw.createdFirst)
  });
  const total = ordered.length;
  const rows = ordered.slice(0, PAGE_TABLE_SIZE);
  let chart: ChartBlock | null = null;
  if (raw.chartField) {
    const buckets = countBy(ordered, raw.chartField, raw.chartOrder);
    if (buckets.length) {
      const data: ChartData = {
        chartType: raw.chartType || 'pie',
        categories: buckets.map(b => b.label),
        series: [{ name: raw.chartTitle || '分布', data: buckets.map(b => b.value) }],
        unit: raw.chartUnit || '项'
      };
      chart = chartBlock(raw.chartTitle || '分布', data, { refs: [raw.ref], fallbackRoute });
    }
  }
  return {
    kind: raw.kind,
    title: raw.title,
    columns: raw.columns,
    allRows: ordered,
    rows,
    total,
    ref: raw.ref,
    chart,
    detailId: raw.detailId,
    notice: raw.notice
  };
}

const COL = {
  id: { key: 'id', label: '编号', width: '140px' },
  title: { key: 'title', label: '名称/标题' },
  status: { key: 'status', label: '状态', width: '100px', format: 'status' as const },
  owner: { key: 'owner', label: '责任人/单位', width: '180px' }
};

async function loadRiskTable({ repo, detailId, route }: LoaderArgs): Promise<PageTableBundle> {
  const rows = await repo.listRisks();
  const ref = makeRef('risk', 'risk-register', '风险登记册（GRC 演示库）', ROUTES.riskList, 'risk.total');
  return finalizeSpec(
    {
      kind: 'risk',
      title: `风险台账（${rows.length} 条，来自 ctx.repo）`,
      columns: [
        COL.id,
        COL.title,
        { key: 'dimension', label: '风险维度', width: '90px' },
        { key: 'level', label: '等级', width: '80px', format: 'status' },
        { key: 'inherentScore', label: '固有分', width: '80px', align: 'right', format: 'number' },
        { key: 'residualScore', label: '剩余分', width: '80px', align: 'right', format: 'number' },
        COL.owner,
        COL.status
      ],
      allRows: rows.map(r => ({
        id: r.id,
        title: r.title,
        dimension: r.dimension,
        level: r.level,
        inherentScore: r.inherentScore,
        residualScore: r.residualScore,
        owner: r.owner,
        status: r.status
      })),
      ref,
      chartTitle: '风险等级分布（真实风险台账）',
      chartField: 'level',
      chartOrder: ['HIGH', 'MID', 'LOW'],
      detailId
    },
    route || ROUTES.riskList
  );
}

async function loadControlTable({ repo, detailId, route }: LoaderArgs): Promise<PageTableBundle> {
  const rows = await repo.listControls();
  const ref = makeRef('control', 'control-register', '控制矩阵（GRC 演示库）', ROUTES.controlList, 'control.total');
  return finalizeSpec(
    {
      kind: 'control',
      title: `控制台账（${rows.length} 项，来自 ctx.repo）`,
      columns: [
        COL.id,
        COL.title,
        { key: 'domain', label: '控制域', width: '120px' },
        { key: 'executionMode', label: '执行方式', width: '90px' },
        { key: 'effectiveness', label: '有效性', width: '110px', format: 'status' },
        { key: 'owner', label: '责任人', width: '140px' },
        { key: 'process', label: '流程' }
      ],
      allRows: rows.map(r => ({
        id: r.id,
        title: r.title,
        domain: r.domain,
        executionMode: r.executionMode,
        effectiveness: r.effectiveness,
        owner: r.owner,
        process: r.process,
        status: r.effectiveness
      })),
      ref,
      chartTitle: '控制有效性分布',
      chartField: 'effectiveness',
      chartOrder: ['EFFECTIVE', 'PARTIAL', 'EXCEPTION', 'NA'],
      detailId
    },
    route || ROUTES.controlList
  );
}

async function loadProjectTable({ repo, detailId, route }: LoaderArgs): Promise<PageTableBundle> {
  const rows = await repo.listProjects();
  const ref = makeRef('project', 'project-list', '审计项目台账', ROUTES.projectList, 'project.total');
  return finalizeSpec(
    {
      kind: 'project',
      title: `审计项目台账（${rows.length} 个，来自 ctx.repo）`,
      columns: [
        { key: 'id', label: '项目编号', width: '140px' },
        { key: 'code', label: '项目编码', width: '130px' },
        { key: 'name', label: '项目名称' },
        { key: 'auditedOrg', label: '被审计单位', width: '160px' },
        { key: 'leader', label: '组长', width: '100px' },
        { key: 'period', label: '期间', width: '100px' },
        { key: 'status', label: '状态', width: '100px', format: 'status' },
        { key: 'progress', label: '进度', width: '80px', align: 'right', format: 'percent' },
        { key: 'amountWan', label: '金额(万元)', width: '110px', align: 'right', format: 'wan' },
        { key: 'riskLevel', label: '风险等级', width: '90px', format: 'status' }
      ],
      allRows: rows.map(r => ({ ...r })),
      ref,
      chartTitle: '项目状态分布',
      chartField: 'status',
      chartOrder: ['PLANNED', 'ONGOING', 'REPORTING', 'RECTIFYING', 'CLOSED', 'SUSPENDED'],
      detailId
    },
    route || ROUTES.projectList
  );
}

async function loadFindingTable({ repo, detailId, route }: LoaderArgs): Promise<PageTableBundle> {
  const rows = await repo.listFindings();
  const ref = makeRef('finding', 'finding-list', '审计问题台账（专项 3.0 口径）', ROUTES.findingList, 'finding.total');
  return finalizeSpec(
    {
      kind: 'finding',
      title: `审计问题台账（${rows.length} 条，来自 ctx.repo）`,
      columns: [
        { key: 'id', label: '问题编号', width: '140px' },
        { key: 'title', label: '问题标题' },
        { key: 'category', label: '定性', width: '110px' },
        { key: 'severity', label: '严重度', width: '90px', format: 'status' },
        { key: 'amountWan', label: '金额(万元)', width: '110px', align: 'right', format: 'wan' },
        { key: 'status', label: '状态', width: '100px', format: 'status' },
        { key: 'dueAt', label: '整改期限', width: '110px' },
        { key: 'owner', label: '责任人', width: '120px' },
        { key: 'projectName', label: '所属项目', width: '180px' }
      ],
      allRows: rows.map(r => ({ ...r })),
      ref,
      chartTitle: '问题严重度分布',
      chartField: 'severity',
      chartOrder: ['HIGH', 'MID', 'LOW'],
      detailId
    },
    route || ROUTES.findingList
  );
}

async function loadEvidenceTable({ repo, detailId, route }: LoaderArgs): Promise<PageTableBundle> {
  const data = await repo.evidenceChecklist({});
  const items = data.items || [];
  const ref = makeRef(
    'evidence',
    'evidence-checklist',
    '审计证据清单（13 份基线）',
    ROUTES.evidenceList,
    'evidence.ready'
  );
  return finalizeSpec(
    {
      kind: 'evidence',
      title: `审计证据核验清单（${items.length} 项，来自 ctx.repo）`,
      columns: [
        { key: 'item', label: '证据项' },
        { key: 'status', label: '状态', width: '110px', format: 'status' },
        { key: 'source', label: '来源', width: '260px' }
      ],
      allRows: items.map(i => ({ item: i.item, status: i.status, source: i.source })),
      ref,
      chartTitle: '证据状态分布（READY/PARTIAL/MISSING）',
      chartField: 'status',
      chartOrder: ['READY', 'PARTIAL', 'MISSING'],
      detailId
    },
    route || ROUTES.evidenceList
  );
}

async function loadWorkpaperTable({ repo, detailId, route }: LoaderArgs): Promise<PageTableBundle> {
  const rows = await repo.listWorkpapers();
  const ref = makeRef('workpaper', 'workpaper-library', '审计底稿库', ROUTES.workpaperLibrary, 'workpaper.total');
  return finalizeSpec(
    {
      kind: 'workpaper',
      title: `审计底稿台账（${rows.length} 份，来自 ctx.repo）`,
      columns: [
        { key: 'id', label: '底稿编号', width: '130px' },
        { key: 'index', label: '索引', width: '90px' },
        { key: 'title', label: '底稿标题' },
        { key: 'projectId', label: '项目', width: '140px' },
        { key: 'reviewStatus', label: '复核状态', width: '110px', format: 'status' },
        { key: 'version', label: '版本', width: '80px' },
        { key: 'author', label: '编制人', width: '100px' },
        { key: 'updatedAt', label: '更新时间', width: '170px' }
      ],
      allRows: rows.map(r => ({ ...r, status: r.reviewStatus })),
      ref,
      chartTitle: '底稿复核状态分布',
      chartField: 'reviewStatus',
      chartOrder: ['DRAFT', 'REVIEWING', 'REVIEWED', 'ARCHIVED'],
      detailId
    },
    route || ROUTES.workpaperLibrary
  );
}

async function loadRemediationTable({ repo, detailId, route }: LoaderArgs): Promise<PageTableBundle> {
  // 关键：直接读当前 ctx.repo 的整改单（含 S5 审批执行器运行时 unshift 的新建 REC）
  const rows = await repo.listRemediations();
  const ref = makeRef(
    'remediation',
    'remediation-dashboard',
    '整改看板（含运行时新建整改单）',
    ROUTES.remediationDashboard,
    'remediation.total'
  );
  return finalizeSpec(
    {
      kind: 'remediation',
      title: `整改任务台账（${rows.length} 单，含本次运行时新建）`,
      columns: [
        { key: 'id', label: '整改编号', width: '140px' },
        { key: 'findingId', label: '问题编号', width: '140px' },
        { key: 'findingTitle', label: '问题/整改事项' },
        { key: 'owner', label: '责任人/单位', width: '180px' },
        { key: 'dueAt', label: '期限', width: '110px' },
        { key: 'status', label: '状态', width: '110px', format: 'status' },
        { key: 'created', label: '运行时新建', width: '100px', format: 'status' },
        { key: 'createdAt', label: '创建时间', width: '170px' }
      ],
      allRows: rows.map(r => ({
        id: r.id,
        findingId: r.findingId,
        findingTitle: r.findingTitle,
        owner: r.owner,
        dueAt: r.dueAt,
        status: r.status,
        created: r.created ? '是' : '否',
        createdAt: r.createdAt
      })),
      ref,
      chartTitle: '整改单状态分布（当前仓储实时口径）',
      chartField: 'status',
      chartOrder: ['PENDING', 'IN_PROGRESS', 'SUBMITTED', 'VERIFIED', 'REJECTED', 'CLOSED'],
      detailId,
      createdFirst: true
    },
    route || ROUTES.remediationDashboard
  );
}

async function loadObligationTable({ repo, detailId, route }: LoaderArgs): Promise<PageTableBundle> {
  const rows = await repo.listObligations();
  const ref = makeRef('regulation', 'obligation-list', '合规义务库', ROUTES.complianceObligation, 'regulation.total');
  return finalizeSpec(
    {
      kind: 'obligation',
      title: `合规义务台账（${rows.length} 项，来自 ctx.repo）`,
      columns: [
        { key: 'id', label: '义务编号', width: '120px' },
        { key: 'title', label: '义务标题' },
        { key: 'regulation', label: '法规', width: '180px' },
        { key: 'clause', label: '条款', width: '120px' },
        { key: 'ownerOrg', label: '责任组织', width: '160px' },
        { key: 'dueDate', label: '到期日', width: '110px' },
        { key: 'status', label: '状态', width: '110px', format: 'status' }
      ],
      allRows: rows.map(r => ({ ...r })),
      ref,
      chartTitle: '合规义务状态分布',
      chartField: 'status',
      chartOrder: ['EFFECTIVE', 'PENDING_REVIEW', 'EXPIRED'],
      detailId
    },
    route || ROUTES.complianceObligation
  );
}

async function loadOrgTable({ repo, detailId, route }: LoaderArgs): Promise<PageTableBundle> {
  const rows = await repo.listOrgs();
  const ref = makeRef('org', 'org-list', '审计相关组织主数据', ROUTES.orgGrc, 'org.total');
  return finalizeSpec(
    {
      kind: 'org',
      title: `组织台账（${rows.length} 个，来自 ctx.repo）`,
      columns: [
        { key: 'id', label: '组织编码', width: '120px' },
        { key: 'name', label: '组织名称' },
        { key: 'sector', label: '板块', width: '140px' },
        { key: 'level', label: '层级', width: '120px' },
        { key: 'leader', label: '负责人', width: '120px' }
      ],
      allRows: rows.map(r => ({ ...r })),
      ref,
      chartTitle: '组织板块分布',
      chartField: 'sector',
      chartType: 'bar',
      detailId
    },
    route || ROUTES.orgGrc
  );
}

async function loadTaskTable({ repo, detailId, route }: LoaderArgs): Promise<PageTableBundle> {
  const rows = await repo.myTasks();
  const ref = makeRef('task', 'my-tasks', '我的审计任务', ROUTES.taskMy, 'task.open');
  return finalizeSpec(
    {
      kind: 'task',
      title: `审计任务台账（${rows.length} 项，来自 ctx.repo）`,
      columns: [
        { key: 'id', label: '任务编号', width: '130px' },
        { key: 'title', label: '任务' },
        { key: 'objectType', label: '对象类型', width: '110px' },
        { key: 'owner', label: '责任人', width: '120px' },
        { key: 'status', label: '状态', width: '100px', format: 'status' },
        { key: 'priority', label: '优先级', width: '90px', format: 'status' },
        { key: 'dueAt', label: '截止日期', width: '110px' }
      ],
      allRows: rows.map(r => ({ ...r })),
      ref,
      chartTitle: '任务状态分布',
      chartField: 'status',
      chartOrder: ['OPEN', 'DOING', 'DONE', 'OVERDUE'],
      detailId
    },
    route || ROUTES.taskMy
  );
}

async function loadProcedureTable({ repo, detailId, route }: LoaderArgs): Promise<PageTableBundle> {
  const rows = await repo.listProcedures();
  const ref = makeRef('procedure', 'procedure-list', '审计程序库', ROUTES.projectList, 'procedure.total');
  return finalizeSpec(
    {
      kind: 'procedure',
      title: `审计程序台账（${rows.length} 项，来自 ctx.repo）`,
      columns: [
        { key: 'id', label: '程序编号', width: '130px' },
        { key: 'projectId', label: '项目/专项', width: '140px' },
        { key: 'code', label: '程序编码', width: '120px' },
        { key: 'objective', label: '审计目标' },
        { key: 'status', label: '状态', width: '110px', format: 'status' },
        { key: 'executor', label: '执行人', width: '120px' }
      ],
      allRows: rows.map(r => ({ ...r })),
      ref,
      chartTitle: '审计程序执行状态分布',
      chartField: 'status',
      chartOrder: ['NOT_STARTED', 'IN_PROGRESS', 'DONE', 'EXCEPTION'],
      detailId
    },
    route || ROUTES.projectList
  );
}

async function loadSpecialTable({ repo, d, detailId, route }: LoaderArgs): Promise<PageTableBundle> {
  let raw: Array<Record<string, unknown>> = [];
  try {
    raw = await repo.specialFindings({ domain: d.specialKey });
  } catch {
    raw = [];
  }
  if (!raw.length) {
    try {
      raw = await repo.specialProjects({ domain: d.specialKey });
    } catch {
      raw = [];
    }
  }
  const ref = makeRef(
    'special_type',
    'special-center',
    '专项审计台账（special-metrics 口径）',
    ROUTES.specialCenter,
    'special.findings.total'
  );
  const allRows: DataTableRow[] = raw
    .map(r => ({
      id: str(r.id ?? r.code),
      title: str(r.title ?? r.name ?? r.objective),
      severity: str(r.severity ?? r.level),
      status: str(r.status),
      typeKey: str(r.typeKey ?? r.category ?? r.type),
      owner: str(r.owner ?? r.org ?? r.ownerName),
      amountWan: toNumber(r.amountWan ?? r.amount, 0)
    }))
    .filter(r => r.id || r.title);
  return finalizeSpec(
    {
      kind: 'special',
      title: `专项审计台账（${allRows.length} 条，来自 ctx.repo.special*）`,
      columns: [
        COL.id,
        { key: 'title', label: '名称/问题' },
        { key: 'severity', label: '严重度', width: '90px', format: 'status' },
        COL.status,
        { key: 'typeKey', label: '专项类型', width: '130px' },
        COL.owner,
        { key: 'amountWan', label: '金额(万元)', width: '120px', align: 'right', format: 'wan' }
      ],
      allRows,
      ref,
      chartTitle: '专项台账状态/严重度分布',
      chartField: 'severity',
      chartOrder: ['HIGH', 'MID', 'LOW'],
      detailId
    },
    route || ROUTES.specialCenter
  );
}

async function loadApprovalTable({ repo, detailId, route }: LoaderArgs): Promise<PageTableBundle> {
  const rows = await repo.listApprovals();
  const ref = makeRef(
    'approval',
    'approval-list',
    '审批轨迹（写链内存态）',
    ROUTES.remediationDashboard,
    'approval.pending'
  );
  return finalizeSpec(
    {
      kind: 'approval',
      title: `审批记录（${rows.length} 单，来自 ctx.repo）`,
      columns: [
        { key: 'id', label: '审批编号', width: '140px' },
        { key: 'action', label: '动作' },
        { key: 'objectId', label: '业务对象', width: '140px' },
        { key: 'applicant', label: '申请人', width: '120px' },
        { key: 'approver', label: '审批人', width: '120px' },
        { key: 'status', label: '状态', width: '100px', format: 'status' },
        { key: 'submittedAt', label: '提交时间', width: '170px' }
      ],
      allRows: rows.map(r => ({ ...r })),
      ref,
      chartTitle: '审批状态分布',
      chartField: 'status',
      chartOrder: ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'],
      detailId
    },
    route || ROUTES.remediationDashboard
  );
}

interface LoaderArgs {
  repo: AuditRepository;
  d: RoutePageDescriptor;
  detailId?: string;
  route?: string;
}
type TableLoader = (args: LoaderArgs) => Promise<PageTableBundle>;

const LOADERS: Record<PageKind, TableLoader> = {
  risk: loadRiskTable,
  control: loadControlTable,
  project: loadProjectTable,
  finding: loadFindingTable,
  evidence: loadEvidenceTable,
  workpaper: loadWorkpaperTable,
  remediation: loadRemediationTable,
  obligation: loadObligationTable,
  org: loadOrgTable,
  task: loadTaskTable,
  procedure: loadProcedureTable,
  special: loadSpecialTable,
  approval: loadApprovalTable,
  generic: loadWorkpaperTable
};

/**
 * 加载页面主台账；当域台账不足 5 行（如审批基线为 0）时，回退到真实问题台账，
 * 并在块 notice 中明确说明，绝不造小种子。
 */
export async function loadPageTable(repo: AuditRepository, d: RoutePageDescriptor): Promise<PageTableBundle> {
  const detailId = extractDetailId(d);
  const route = d.fullPath && d.fullPath.startsWith('/audit/') ? d.fullPath : ROUTES.dashboard;
  const kind = resolveKind(d);
  let spec: PageTableBundle;
  try {
    spec = await LOADERS[kind]({ repo, d, detailId, route });
  } catch (error) {
    spec = await loadFindingTable({ repo, d, detailId, route });
    spec.notice = `本页域台账读取异常（${(error as Error)?.message || '未知错误'}），已回退展示核心审计问题台账。`;
    return spec;
  }
  if (!spec || spec.rows.length < 5 || spec.total < 5) {
    const fallback = await loadFindingTable({ repo, d, detailId, route });
    fallback.notice =
      spec?.total === 0
        ? `当前页面（${d.title}）对应台账在演示仓储中无记录，已展示核心审计问题台账（ctx.repo 真实数据，未生成占位种子）。`
        : `当前页面（${d.title}）对应台账仅 ${spec?.total ?? 0} 行，已补充展示核心审计问题台账（真实仓储数据）。`;
    return fallback;
  }
  return spec;
}

/* ------------------------------------------------------------------ */
/* 风险列表 / 证据清单 / 下一步动作                                      */
/* ------------------------------------------------------------------ */

function levelRank(level: string): number {
  if (level === 'HIGH') return 0;
  if (level === 'MID') return 1;
  return 2;
}

export async function loadPageRiskItems(
  repo: AuditRepository,
  bundle: PageTableBundle,
  limit = 5
): Promise<RiskListItem[]> {
  const items: RiskListItem[] = [];
  const detailId = bundle.detailId;

  if (bundle.kind === 'risk') {
    const risks = await repo.listRisks();
    risks.sort((a, b) => levelRank(a.level) - levelRank(b.level));
    risks.slice(0, limit).forEach(r => {
      items.push({
        level: r.level,
        title: r.title,
        evidence:
          `${r.dimension} 维度｜责任人 ${r.owner}｜固有分 ${r.inherentScore}/剩余分 ${r.residualScore}｜状态 ${statusLabel(r.status)}；${r.description || ''}`.trim(),
        suggestion: `按${r.dimension}风险应对策略落实控制措施，明确责任人与复核节点，持续跟踪剩余风险分值变化。`,
        sourceRef: makeRef('risk', r.id, r.title, ROUTES.riskList, 'risk.total')
      });
    });
  } else if (bundle.kind === 'remediation') {
    const rems = await repo.listRemediations();
    rems
      .filter(r => r.status !== 'CLOSED' && r.status !== 'VERIFIED')
      .slice(0, limit)
      .forEach(r => {
        items.push({
          level: 'MID',
          title: `${r.id} ${r.findingTitle}`,
          evidence: `责任人 ${r.owner}｜期限 ${r.dueAt}｜状态 ${statusLabel(r.status)}｜整改措施：${r.measure || '—'}`,
          suggestion: '跟踪整改措施落地与佐证材料完整性，到期前提交整改证据并申请验收销号。',
          sourceRef: makeRef('remediation', r.id, r.findingTitle, ROUTES.remediationDashboard, 'remediation.total')
        });
      });
  } else if (bundle.kind === 'finding' || bundle.kind === 'special') {
    const findings = await repo.listFindings({ unclosedOnly: true });
    findings.sort((a, b) => levelRank(a.severity) - levelRank(b.severity));
    findings.slice(0, limit).forEach(f => {
      items.push({
        level: f.severity,
        title: f.title,
        evidence: `${f.category}｜${f.projectName}｜金额 ${f.amountWan} 万元｜期限 ${f.dueAt}｜状态 ${statusLabel(f.status)}；${f.description || ''}`,
        suggestion: `依据${f.basis || '审计准则与内控要求'}，限期落实整改并补充佐证材料，重大问题跟踪至销号。`,
        sourceRef: makeRef('finding', f.id, f.title, ROUTES.findingList, 'finding.total')
      });
    });
  } else {
    const [findings, risks] = await Promise.all([repo.listFindings({ highRiskOnly: true }), repo.listRisks()]);
    findings.slice(0, Math.ceil(limit / 2)).forEach(f => {
      items.push({
        level: f.severity,
        title: f.title,
        evidence: `${f.category}｜${f.projectName}｜金额 ${f.amountWan} 万元｜状态 ${statusLabel(f.status)}`,
        suggestion: '优先核查高严重度问题的整改与证据链，必要时发起整改任务。',
        sourceRef: makeRef('finding', f.id, f.title, ROUTES.findingList, 'finding.total')
      });
    });
    risks
      .filter(r => r.level === 'HIGH')
      .slice(0, limit - items.length)
      .forEach(r => {
        items.push({
          level: 'HIGH',
          title: r.title,
          evidence: `${r.dimension} 维度｜责任人 ${r.owner}｜剩余分 ${r.residualScore}｜状态 ${statusLabel(r.status)}`,
          suggestion: '复核高风险控制设计与运行有效性，补充应对措施并指定责任人。',
          sourceRef: makeRef('risk', r.id, r.title, ROUTES.riskList, 'risk.total')
        });
      });
  }

  // 动态详情页：把当前对象对应风险/问题置顶
  if (detailId) {
    const existing = items.findIndex(i => i.sourceRef.id === detailId);
    if (existing < 0) {
      const finding = await Promise.resolve(repo.getFinding(detailId)).catch(() => null);
      if (finding) {
        items.unshift({
          level: finding.severity,
          title: finding.title,
          evidence: `${finding.category}｜${finding.projectName}｜金额 ${finding.amountWan} 万元｜状态 ${statusLabel(finding.status)}`,
          suggestion: '当前页面详情对象：结合问题描述与依据核查整改与证据。',
          sourceRef: makeRef('finding', finding.id, finding.title, ROUTES.findingList, 'finding.total')
        });
      } else {
        const risk = await Promise.resolve(repo.getRisk(detailId)).catch(() => null);
        if (risk) {
          items.unshift({
            level: risk.level,
            title: risk.title,
            evidence: `${risk.dimension}｜${risk.owner}｜剩余分 ${risk.residualScore}｜状态 ${statusLabel(risk.status)}`,
            suggestion: '当前页面详情对象：复核风险应对与控制有效性。',
            sourceRef: makeRef('risk', risk.id, risk.title, ROUTES.riskList, 'risk.total')
          });
        }
      }
    }
  }
  return items.slice(0, limit);
}

export async function loadPageEvidenceItems(repo: AuditRepository, limit = 8): Promise<EvidenceChecklistItem[]> {
  const data = await repo.evidenceChecklist({});
  let items = (data.items || []).map(i => ({ ...i }));
  if (!items.length) {
    const gap = await repo.evidenceGap({});
    items = [
      ...gap.missing.map(e => ({
        item: e.item,
        status: 'MISSING' as const,
        source: `${e.source}（${e.id}）${e.note ? `；${e.note}` : ''}`,
        objectRef: makeRef('evidence', e.id, e.item, ROUTES.evidenceList)
      })),
      ...gap.partial.map(e => ({
        item: e.item,
        status: 'PARTIAL' as const,
        source: `${e.source}（${e.id}）${e.note ? `；${e.note}` : ''}`,
        objectRef: makeRef('evidence', e.id, e.item, ROUTES.evidenceList)
      }))
    ];
  }
  return items.slice(0, limit);
}

export function buildPageNextActions(d: RoutePageDescriptor, variant: 'brief' | 'analyze' | 'draft'): NextActionsBlock {
  const pageRef = makeRef(
    'special_type',
    `page-${d.path || d.routePath}`,
    d.title,
    d.fullPath || ROUTES.dashboard,
    d.metrics[0]
  );
  const path = d.fullPath || `/audit/${d.routePath}`;
  const items: NextActionsBlock['data']['items'] = [];
  if (variant === 'brief' || variant === 'analyze') {
    items.push({
      label: 'AI 分析本页风险',
      kind: 'CAPABILITY',
      capabilityId: 'audit.page.analyze',
      params: { path }
    });
  }
  if (variant === 'brief' || variant === 'analyze' || variant === 'draft') {
    items.push({
      label: 'AI 生成本页报告草稿',
      kind: 'CAPABILITY',
      capabilityId: 'audit.page.draft',
      params: { path }
    });
  }
  if (variant === 'brief' || variant === 'analyze') {
    // 走既有 S5 写链（planner 固定 prompt 命中），不新增写能力
    items.push({
      label: '给未闭环高风险问题生成整改建议并发起整改任务',
      kind: 'ASK',
      prompt: '给未闭环高风险问题生成整改建议并发起整改任务'
    });
  }
  items.push({ label: '返回 AI 原生工作台', kind: 'ROUTE', route: '/audit/workspace' });
  if (variant === 'brief') {
    items.push({ label: '查看本页台账（AI 页面）', kind: 'ROUTE', route: path });
  }
  return nextActionsBlock('建议下一步（AI 编排）', items, { refs: [pageRef], fallbackRoute: '/audit/workspace' });
}

/** 页面级统一来源引用（块级兜底，保证 sourceRefs 非空）。 */
export function pageSourceRef(d: RoutePageDescriptor): AuditObjectRef {
  return makeRef(
    'special_type',
    `page-${d.path || d.routePath}`,
    `AI 原生页面：${d.title}`,
    d.fullPath || ROUTES.dashboard,
    d.metrics[0]
  );
}

/* ------------------------------------------------------------------ */
/* 能力注册项：audit.page.brief                                         */
/* ------------------------------------------------------------------ */

export const pageBriefCapabilities: AuditCapability[] = [
  {
    id: 'audit.page.brief',
    title: 'AI 原生页面解读',
    description:
      '按当前 /audit 页面路径解析 AI 原生页面描述器，聚合统一指标、本域真实台账（含运行时新建整改单）、分布图、风险关注与下一步动作；只读不写业务数据。',
    kind: 'READ',
    domain: 'page',
    requiresApproval: false,
    inputSchema: objectSchema({
      path: { type: 'string', description: '页面路径，支持 /audit/... 或缺省 /audit/dashboard' },
      focus: { type: 'string', description: '可选关注重点（保留给后续聚焦解读）' }
    }),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(input: unknown, ctx: CapabilityContext): Promise<CapabilityResult> {
      const { descriptor: d } = await resolvePageDescriptor(input);
      const repo = resolveRepo(ctx);
      const refs: AuditObjectRef[] = [pageSourceRef(d)];
      const blocks = [];

      const kpi = buildPageKpiBlock(d);
      blocks.push(kpi.block);
      refs.push(...kpi.refs);

      const spec = await loadPageTable(repo, d);
      const table = tableBlock(spec.title, spec.columns, spec.rows, {
        refs: [spec.ref],
        fallbackRoute: d.fullPath || ROUTES.dashboard,
        page: 1,
        pageSize: PAGE_TABLE_SIZE,
        total: spec.total,
        emptyText: '当前页面暂无台账数据（未编造占位记录）',
        ...(spec.notice ? { notice: spec.notice } : {})
      });
      blocks.push(table);
      refs.push(spec.ref);

      if (spec.chart) {
        blocks.push(spec.chart);
        refs.push(...spec.chart.sourceRefs);
      }

      const riskItems = await loadPageRiskItems(repo, spec, 5);
      if (riskItems.length) {
        const riskRefs = riskItems.map(i => i.sourceRef);
        blocks.push(
          riskBlock('本页风险与关注事项（来自真实风险/问题/整改台账）', riskItems, {
            refs: riskRefs,
            fallbackRoute: d.fullPath || ROUTES.dashboard
          })
        );
        refs.push(...riskRefs);
      }

      const next = buildPageNextActions(d, 'brief');
      blocks.push(next);
      refs.push(...next.sourceRefs);

      const finalRefs = dedupeRefs(refs);
      return makeResult(blocks, finalRefs, true, spec.notice);
    }
  }
];
