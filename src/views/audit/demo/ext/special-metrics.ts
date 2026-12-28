/**
 * 20261227：AUDIT-TOP-TIER 3.0 L4 —— 专项审计跨模块数据口径唯一聚合源。
 *
 * 设计约束（见 docs/ai-native/specs/AUDIT-TOP-TIER-3.0.md §6）：
 * 1. 中心页、深度工作台、校验脚本、证据 JSON 只允许引用本模块的口径定义与聚合结果，
 *    禁止各页面自行 reduce 出「在办 / 金额 / 问题」等同名指标，避免两套口径分叉；
 * 2. 项目口径与问题口径严格分离：
 *    - projectsActive ＝ ONGOING + REPORTING + RECTIFYING（展示名「在办项目（在审+报告+整改中）」）；
 *    - projectsOngoing 仅 ONGOING（展示名「现场在审」）；
 *    - projectAmountWan ＝ 项目台账 project.amountWan 合计（「项目涉及金额」）；
 *    - findingAmountWan ＝ 问题台账 finding.amountWan 合计（「问题金额」），两者禁止混用；
 * 3. 运行态数据源由 special-expansion-store 注册（registerSpecialMetricsSource），
 *    页面写操作后经 store 内存态实时反映；未注册时回退 special-catalog 种子（含确定性程序种子），
 *    供 Node/esbuild 校验脚本与无 store 场景使用；
 * 4. 本模块只做只读聚合与纯函数种子，不修改任何业务状态。
 */
import { SPECIAL_CATEGORIES, SPECIAL_CATEGORY_MAP, SPECIAL_TYPES } from './special-catalog';
import {
  type RiskLevelLite,
  type SpecialFinding,
  type SpecialFindingStatus,
  type SpecialIndicatorDef,
  type SpecialProgramState,
  type SpecialProgramStatus,
  type SpecialProject,
  type SpecialProjectStatus,
  type SpecialTypeDef,
  specialOverallScore
} from './special-expansion-types';

export const METRICS_VERSION = 'AUDIT-TOP-TIER-3.0-L4';

// ---------------- 口径常量与展示标签（页面 / 文档 / 证据共用） ----------------

/** 在办项目状态集合：现场审计 + 报告审理 + 整改跟踪（不含待启动 / 已暂停 / 已归档） */
export const ACTIVE_PROJECT_STATUSES: readonly SpecialProjectStatus[] = ['ONGOING', 'REPORTING', 'RECTIFYING'];

/** 未闭环问题状态集合：待整改 + 整改中（CLOSED 为已闭环） */
export const OPEN_FINDING_STATUSES: readonly SpecialFindingStatus[] = ['OPEN', 'RECTIFYING'];

/** 指标中文展示名（唯一权威文案，KPI 卡 / tooltip / 证据对照表统一引用） */
export const METRIC_LABELS = {
  types: '专项类型数（类）',
  categories: '专项大类数（类）',
  projectsTotal: '项目总数',
  projectsActive: '在办项目（在审+报告+整改中）',
  projectsOngoing: '现场在审项目（仅 ONGOING）',
  projectsReporting: '报告审理中项目（REPORTING）',
  projectsRectifying: '整改跟踪中项目（RECTIFYING）',
  projectsPlanned: '待启动项目（PLANNED）',
  projectsSuspended: '已暂停项目（SUSPENDED）',
  projectsClosed: '已归档项目（CLOSED）',
  highRiskProjects: '高风险项目（项目风险等级=高）',
  findingsTotal: '问题总数',
  findingsOpen: '未闭环问题（OPEN+RECTIFYING）',
  findingsClosed: '已闭环问题（CLOSED）',
  projectAmountWan: '项目涉及金额（万元，项目台账口径）',
  findingAmountWan: '问题金额（万元，问题台账口径）',
  rectRate: '项目整改率均值（%，各项目 rectRate 算术平均）',
  programRate: '审计程序执行率（%，DONE+EXCEPTION / 程序总数）',
  avgScore: '平均综合评分（46 类专项加权得分均值，保留 1 位小数）',
  programsTotal: '审计程序总数（46 类程序模板条数合计）',
  programsDone: '已执行程序数（DONE+EXCEPTION）'
} as const;

export type MetricKey = keyof typeof METRIC_LABELS;

export interface MetricDictionaryEntry {
  key: MetricKey;
  label: string;
  definition: string;
  unit: '个' | '类' | '条' | '项' | '万元' | '%' | '分';
  source: string;
  /** 页面引用位置（供 Organizer 回填文档与验收） */
  pageRefs: string;
}

/** 口径对照表（中文字段名 → 英文导出名 → 定义 → 数据来源 → 页面位置） */
export const METRIC_DICTIONARY: MetricDictionaryEntry[] = [
  {
    key: 'types',
    label: METRIC_LABELS.types,
    definition: 'special-catalog 注册的专项审计类型总数（SPECIAL_TYPES.length）。',
    unit: '类',
    source: 'special-catalog.ts SPECIAL_TYPES',
    pageRefs: 'center.vue KPI「专项类型」'
  },
  {
    key: 'categories',
    label: METRIC_LABELS.categories,
    definition: '专项审计大类数量（SPECIAL_CATEGORIES.length，当前 11）。',
    unit: '类',
    source: 'special-catalog.ts SPECIAL_CATEGORIES',
    pageRefs: 'center.vue KPI「专项类型」副文案'
  },
  {
    key: 'projectsTotal',
    label: METRIC_LABELS.projectsTotal,
    definition: '全部 46 类专项项目台账行数合计（含待启动、在办、暂停、归档全部状态）。',
    unit: '个',
    source: 'store 运行态 bucket.projects（种子为 special-data-a…e.ts）',
    pageRefs: 'center.vue KPI「专项项目总数」；Workbench KPI「专项项目数」'
  },
  {
    key: 'projectsActive',
    label: METRIC_LABELS.projectsActive,
    definition:
      '状态为 ONGOING（现场审计）+ REPORTING（报告审理）+ RECTIFYING（整改跟踪）的项目数合计；展示名固定为「在办项目（在审+报告+整改中）」。',
    unit: '个',
    source: 'store 运行态 bucket.projects 状态过滤',
    pageRefs: 'center.vue KPI「在办项目」；Workbench KPI「在办项目」；类型卡「在办」'
  },
  {
    key: 'projectsOngoing',
    label: METRIC_LABELS.projectsOngoing,
    definition:
      '状态仅为 ONGOING（现场审计）的项目数；旧文档 §6「46 个在办」实际为本口径，不得与 projectsActive 混用。',
    unit: '个',
    source: 'store 运行态 bucket.projects 状态过滤',
    pageRefs: 'center.vue KPI「现场在审」；Workbench KPI「现场在审」'
  },
  {
    key: 'projectsReporting',
    label: METRIC_LABELS.projectsReporting,
    definition: '状态为 REPORTING（报告审理）的项目数，是 projectsActive 的组成部分。',
    unit: '个',
    source: 'store 运行态 bucket.projects 状态过滤',
    pageRefs: 'center.vue「在办项目」副文案；Workbench「在办项目」副文案'
  },
  {
    key: 'projectsRectifying',
    label: METRIC_LABELS.projectsRectifying,
    definition: '状态为 RECTIFYING（整改跟踪）的项目数，是 projectsActive 的组成部分。',
    unit: '个',
    source: 'store 运行态 bucket.projects 状态过滤',
    pageRefs: 'center.vue「在办项目」副文案；Workbench「在办项目」副文案'
  },
  {
    key: 'projectsPlanned',
    label: METRIC_LABELS.projectsPlanned,
    definition: '状态为 PLANNED（待启动）的项目数，不计入在办。',
    unit: '个',
    source: 'store 运行态 bucket.projects 状态过滤',
    pageRefs: 'metricsProjectStatusStats / 校验证据'
  },
  {
    key: 'projectsSuspended',
    label: METRIC_LABELS.projectsSuspended,
    definition: '状态为 SUSPENDED（已暂停）的项目数，不计入在办。',
    unit: '个',
    source: 'store 运行态 bucket.projects 状态过滤',
    pageRefs: 'metricsProjectStatusStats / 校验证据'
  },
  {
    key: 'projectsClosed',
    label: METRIC_LABELS.projectsClosed,
    definition: '状态为 CLOSED（已归档）的项目数。',
    unit: '个',
    source: 'store 运行态 bucket.projects 状态过滤',
    pageRefs: 'center.vue KPI「已归档项目」；Workbench 项目状态分布'
  },
  {
    key: 'highRiskProjects',
    label: METRIC_LABELS.highRiskProjects,
    definition: '项目台账 riskLevel = HIGH 的项目数（按项目风险等级，不是问题严重度）。',
    unit: '个',
    source: 'store 运行态 bucket.projects.riskLevel',
    pageRefs: 'center.vue「专项项目总数」副文案'
  },
  {
    key: 'findingsTotal',
    label: METRIC_LABELS.findingsTotal,
    definition: '全部专项问题清单行数合计（OPEN + RECTIFYING + CLOSED）。',
    unit: '条',
    source: 'store 运行态 bucket.findings',
    pageRefs: 'center.vue KPI「问题总数」；Workbench KPI「问题总数」'
  },
  {
    key: 'findingsOpen',
    label: METRIC_LABELS.findingsOpen,
    definition: '状态 !== CLOSED 的问题数（OPEN 待整改 + RECTIFYING 整改中），即未闭环问题。',
    unit: '条',
    source: 'store 运行态 bucket.findings 状态过滤',
    pageRefs: 'center.vue KPI「问题总数」副文案；Workbench KPI「未闭环问题」'
  },
  {
    key: 'findingsClosed',
    label: METRIC_LABELS.findingsClosed,
    definition: '状态为 CLOSED（已闭环）的问题数。',
    unit: '条',
    source: 'store 运行态 bucket.findings 状态过滤',
    pageRefs: 'center.vue / Workbench 问题 KPI 副文案'
  },
  {
    key: 'projectAmountWan',
    label: METRIC_LABELS.projectAmountWan,
    definition:
      '项目台账口径金额：全部项目 project.amountWan 之和（单位万元，保留 2 位小数）。注意：该字段为项目台账金额，与问题金额是两套独立台账，禁止互相替代。',
    unit: '万元',
    source: 'store 运行态 bucket.projects[].amountWan',
    pageRefs: 'center.vue KPI「项目涉及金额」；Workbench KPI「项目涉及金额」；分类对比图；项目台账列'
  },
  {
    key: 'findingAmountWan',
    label: METRIC_LABELS.findingAmountWan,
    definition:
      '问题台账口径金额：全部问题 finding.amountWan 之和（单位万元，保留 2 位小数）。旧文档 §6「涉及金额 2,954,774 万元」即本口径（种子实跑 2,954,774.4 万元）。',
    unit: '万元',
    source: 'store 运行态 bucket.findings[].amountWan',
    pageRefs: 'center.vue KPI「问题金额」；Workbench KPI「问题金额」；分类对比图；问题清单列'
  },
  {
    key: 'rectRate',
    label: METRIC_LABELS.rectRate,
    definition: '全部项目 rectRate（项目整改率，0–100）的算术平均值，四舍五入取整；不是问题闭环率。',
    unit: '%',
    source: 'store 运行态 bucket.projects[].rectRate',
    pageRefs: 'center.vue KPI「项目整改率均值」'
  },
  {
    key: 'programRate',
    label: METRIC_LABELS.programRate,
    definition: '程序执行率 =（DONE + EXCEPTION 程序数）/ 程序模板总数 × 100，四舍五入取整。',
    unit: '%',
    source: 'store 运行态 bucket.programs + def.programs.length',
    pageRefs: 'center.vue 证据；Workbench KPI「程序执行率」与程序页签摘要'
  },
  {
    key: 'avgScore',
    label: METRIC_LABELS.avgScore,
    definition:
      '先按 specialOverallScore 计算每类专项指标加权得分（权重归一，保留 1 位），再对 46 类取算术平均（保留 1 位）。',
    unit: '分',
    source: 'store 运行态 bucket.indicators + specialOverallScore',
    pageRefs: 'center.vue KPI「平均综合评分」；Workbench KPI「综合评分」'
  },
  {
    key: 'programsTotal',
    label: METRIC_LABELS.programsTotal,
    definition: '46 类专项审计程序模板条数合计（每类 def.programs.length 之和）。',
    unit: '项',
    source: 'special-catalog def.programs',
    pageRefs: 'Workbench KPI「程序执行率」分母；证据 JSON'
  },
  {
    key: 'programsDone',
    label: METRIC_LABELS.programsDone,
    definition: '运行态程序状态为 DONE（已完成）或 EXCEPTION（存在例外）的程序数合计。',
    unit: '项',
    source: 'store 运行态 bucket.programs',
    pageRefs: 'Workbench KPI「程序执行率」分子；证据 JSON'
  }
];

// ---------------- 运行态数据源注册（store 注入；未注册时用 catalog 种子兜底） ----------------

export interface SpecialMetricsBucket {
  projects: SpecialProject[];
  findings: SpecialFinding[];
  programs: Record<string, SpecialProgramState>;
  indicators: SpecialIndicatorDef[];
}

export interface SpecialMetricsSlice {
  key: string;
  name: string;
  category: string;
  def: SpecialTypeDef;
  bucket: SpecialMetricsBucket;
}

export type SpecialMetricsSource = () => SpecialMetricsSlice[];

let metricsSource: SpecialMetricsSource | null = null;

/** 由 special-expansion-store 在模块初始化时注册运行态 bucket 数据源 */
export function registerSpecialMetricsSource(source: SpecialMetricsSource): void {
  metricsSource = source;
}

// ---------------- 确定性程序种子（从 store 收口，保证兜底数据源与运行态一致） ----------------

const METRICS_EXECUTORS = ['陈伟华', '林晓峰', '周若彤', '黄志强', '苏敏', '何嘉怡'];

const PROGRAM_CONCLUSION: Record<SpecialProgramStatus, string> = {
  DONE: '程序执行到位，取证充分，未发现重大异常',
  EXCEPTION: '存在例外事项，已登记疑点并启动追加程序',
  IN_PROGRESS: '现场执行中，已完成部分样本测试',
  NOT_STARTED: ''
};

const PROGRAM_EVIDENCE: Record<SpecialProgramStatus, number> = {
  DONE: 3,
  EXCEPTION: 3,
  IN_PROGRESS: 1,
  NOT_STARTED: 0
};

/** 初始程序执行状态：前 50% 已完成、20% 执行中、其余未开始，第 40% 条目置为例外（均附执行人与结论） */
export function seedSpecialPrograms(def: SpecialTypeDef): Record<string, SpecialProgramState> {
  const out: Record<string, SpecialProgramState> = {};
  const n = def.programs.length;
  def.programs.forEach((p, i) => {
    let status: SpecialProgramStatus = 'NOT_STARTED';
    if (i < Math.floor(n * 0.5)) status = 'DONE';
    else if (i < Math.floor(n * 0.75)) status = 'IN_PROGRESS';
    if (n >= 5 && i === Math.floor(n * 0.4)) status = 'EXCEPTION';
    const executor = METRICS_EXECUTORS[(i + def.code.length) % METRICS_EXECUTORS.length];
    const evidenceCount = status === 'DONE' ? 2 + (i % 2) : PROGRAM_EVIDENCE[status];
    out[p.code] = {
      status,
      executor: status === 'NOT_STARTED' ? '' : executor,
      conclusion: PROGRAM_CONCLUSION[status],
      evidenceCount
    };
  });
  return out;
}

function buildCatalogSnapshot(): SpecialMetricsSlice[] {
  return SPECIAL_TYPES.map(def => ({
    key: def.key,
    name: def.name,
    category: def.category,
    def,
    bucket: {
      projects: def.projects,
      findings: def.findings,
      indicators: def.indicators,
      programs: seedSpecialPrograms(def)
    }
  }));
}

function getSlices(): SpecialMetricsSlice[] {
  return metricsSource ? metricsSource() : buildCatalogSnapshot();
}

// ---------------- 数值工具 ----------------

function round2(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function round1(n: number): number {
  return Math.round((Number(n) || 0) * 10) / 10;
}

// ---------------- 单类型聚合（总览 / 分类 / 类型统计共用，保证求和一致） ----------------

export interface SpecialTypeMetrics {
  key: string;
  typeName: string;
  category: string;
  categoryName: string;
  // 项目
  projectsTotal: number;
  projectsActive: number;
  projectsOngoing: number;
  projectsReporting: number;
  projectsRectifying: number;
  projectsPlanned: number;
  projectsSuspended: number;
  projectsClosed: number;
  highRiskProjects: number;
  // 问题
  findingsTotal: number;
  findingsOpen: number;
  findingsClosed: number;
  // 两套金额（禁止混用）
  projectAmountWan: number;
  findingAmountWan: number;
  // 比率 / 程序 / 评分
  rectRate: number;
  programsTotal: number;
  programsDone: number;
  programRate: number;
  overallScore: number;
  avgScore: number;
  // —— 旧 store 字段兼容别名（spTypeStats 旧返回形状，勿删） ——
  projects: number;
  active: number;
  closed: number;
  findings: number;
  openFindings: number;
  amountWan: number;
}

function aggregateSlice(slice: SpecialMetricsSlice): SpecialTypeMetrics {
  const { projects, findings, programs, indicators } = slice.bucket;

  const projectStatus: Record<SpecialProjectStatus, number> = {
    PLANNED: 0,
    ONGOING: 0,
    REPORTING: 0,
    RECTIFYING: 0,
    CLOSED: 0,
    SUSPENDED: 0
  };
  for (const p of projects) projectStatus[p.status] += 1;

  const findingStatus: Record<SpecialFindingStatus, number> = { OPEN: 0, RECTIFYING: 0, CLOSED: 0 };
  for (const f of findings) findingStatus[f.status] += 1;

  const projectsActive = projectStatus.ONGOING + projectStatus.REPORTING + projectStatus.RECTIFYING;
  const findingsOpen = findingStatus.OPEN + findingStatus.RECTIFYING;
  const projectAmountWan = round2(projects.reduce((s, p) => s + (Number(p.amountWan) || 0), 0));
  const findingAmountWan = round2(findings.reduce((s, f) => s + (Number(f.amountWan) || 0), 0));
  const programsTotal = slice.def.programs.length;
  const programsDone = Object.values(programs).filter(st => st.status === 'DONE' || st.status === 'EXCEPTION').length;
  const rectRate = projects.length
    ? Math.round(projects.reduce((s, p) => s + (Number(p.rectRate) || 0), 0) / projects.length)
    : 0;
  const overallScore = specialOverallScore(indicators);
  const highRiskProjects = projects.filter(p => p.riskLevel === 'HIGH').length;

  return {
    key: slice.key,
    typeName: slice.name,
    category: slice.category,
    categoryName: SPECIAL_CATEGORY_MAP[slice.category]?.name || slice.category,
    projectsTotal: projects.length,
    projectsActive,
    projectsOngoing: projectStatus.ONGOING,
    projectsReporting: projectStatus.REPORTING,
    projectsRectifying: projectStatus.RECTIFYING,
    projectsPlanned: projectStatus.PLANNED,
    projectsSuspended: projectStatus.SUSPENDED,
    projectsClosed: projectStatus.CLOSED,
    highRiskProjects,
    findingsTotal: findings.length,
    findingsOpen,
    findingsClosed: findingStatus.CLOSED,
    projectAmountWan,
    findingAmountWan,
    rectRate,
    programsTotal,
    programsDone,
    programRate: programsTotal ? Math.round((programsDone / programsTotal) * 100) : 0,
    overallScore,
    avgScore: overallScore,
    projects: projects.length,
    active: projectsActive,
    closed: projectStatus.CLOSED,
    findings: findings.length,
    openFindings: findingsOpen,
    amountWan: projectAmountWan
  };
}

// ---------------- 总览 ----------------

export interface SpecialMetricsOverview {
  metricsVersion: string;
  types: number;
  categories: number;
  // 项目
  projectsTotal: number;
  projectsActive: number;
  projectsOngoing: number;
  projectsReporting: number;
  projectsRectifying: number;
  projectsPlanned: number;
  projectsSuspended: number;
  projectsClosed: number;
  highRiskProjects: number;
  // 问题
  findingsTotal: number;
  findingsOpen: number;
  findingsClosed: number;
  // 两套金额
  projectAmountWan: number;
  findingAmountWan: number;
  // 比率 / 程序 / 评分
  rectRate: number;
  programRate: number;
  avgScore: number;
  avgOverallScore: number;
  programsTotal: number;
  programsDone: number;
  // —— 旧 spOverview 字段兼容别名 ——
  projects: number;
  active: number;
  closed: number;
  findings: number;
  openFindings: number;
  amountWan: number;
}

export function metricsOverview(): SpecialMetricsOverview {
  const slices = getSlices();
  const aggs = slices.map(aggregateSlice);
  const sum = (pick: (a: SpecialTypeMetrics) => number): number => aggs.reduce((s, a) => s + pick(a), 0);

  const allProjects = slices.flatMap(s => s.bucket.projects);
  const rectRate = allProjects.length
    ? Math.round(allProjects.reduce((s, p) => s + (Number(p.rectRate) || 0), 0) / allProjects.length)
    : 0;
  const programsTotal = sum(a => a.programsTotal);
  const programsDone = sum(a => a.programsDone);
  const avgScore = aggs.length ? round1(aggs.reduce((s, a) => s + a.overallScore, 0) / aggs.length) : 0;

  const projectsTotal = sum(a => a.projectsTotal);
  const projectsActive = sum(a => a.projectsActive);
  const projectsClosed = sum(a => a.projectsClosed);
  const findingsTotal = sum(a => a.findingsTotal);
  const findingsOpen = sum(a => a.findingsOpen);
  const projectAmountWan = round2(sum(a => a.projectAmountWan));
  const findingAmountWan = round2(sum(a => a.findingAmountWan));

  return {
    metricsVersion: METRICS_VERSION,
    types: slices.length,
    categories: SPECIAL_CATEGORIES.length,
    projectsTotal,
    projectsActive,
    projectsOngoing: sum(a => a.projectsOngoing),
    projectsReporting: sum(a => a.projectsReporting),
    projectsRectifying: sum(a => a.projectsRectifying),
    projectsPlanned: sum(a => a.projectsPlanned),
    projectsSuspended: sum(a => a.projectsSuspended),
    projectsClosed,
    highRiskProjects: sum(a => a.highRiskProjects),
    findingsTotal,
    findingsOpen,
    findingsClosed: sum(a => a.findingsClosed),
    projectAmountWan,
    findingAmountWan,
    rectRate,
    programRate: programsTotal ? Math.round((programsDone / programsTotal) * 100) : 0,
    avgScore,
    avgOverallScore: avgScore,
    programsTotal,
    programsDone,
    projects: projectsTotal,
    active: projectsActive,
    closed: projectsClosed,
    findings: findingsTotal,
    openFindings: findingsOpen,
    amountWan: projectAmountWan
  };
}

// ---------------- 单类型统计 ----------------

export function metricsTypeStats(typeKey: string): SpecialTypeMetrics {
  const slice = getSlices().find(s => s.key === typeKey);
  if (!slice) throw new Error(`未知专项类型：${typeKey}`);
  return aggregateSlice(slice);
}

// ---------------- 分类统计 ----------------

export interface SpecialCategoryMetrics {
  key: string;
  name: string;
  types: number;
  // 项目
  projectsTotal: number;
  projectsActive: number;
  projectsOngoing: number;
  projectsReporting: number;
  projectsRectifying: number;
  projectsPlanned: number;
  projectsSuspended: number;
  projectsClosed: number;
  highRiskProjects: number;
  // 问题
  findingsTotal: number;
  findingsOpen: number;
  findingsClosed: number;
  // 两套金额
  projectAmountWan: number;
  findingAmountWan: number;
  // 程序
  programsTotal: number;
  programsDone: number;
  programRate: number;
  avgScore: number;
  // —— 旧 spCategoryStats 字段兼容别名 ——
  projects: number;
  active: number;
  closed: number;
  findings: number;
  openFindings: number;
  amountWan: number;
  highRisk: number;
}

interface CategoryAccumulator extends SpecialCategoryMetrics {
  scoreSum: number;
  projectAmountSum: number;
  findingAmountSum: number;
}

export function metricsCategoryStats(): SpecialCategoryMetrics[] {
  const map = new Map<string, CategoryAccumulator>();
  for (const a of getSlices().map(aggregateSlice)) {
    let cur = map.get(a.category);
    if (!cur) {
      cur = {
        key: a.category,
        name: a.categoryName,
        types: 0,
        projectsTotal: 0,
        projectsActive: 0,
        projectsOngoing: 0,
        projectsReporting: 0,
        projectsRectifying: 0,
        projectsPlanned: 0,
        projectsSuspended: 0,
        projectsClosed: 0,
        highRiskProjects: 0,
        findingsTotal: 0,
        findingsOpen: 0,
        findingsClosed: 0,
        projectAmountWan: 0,
        findingAmountWan: 0,
        programsTotal: 0,
        programsDone: 0,
        programRate: 0,
        avgScore: 0,
        projects: 0,
        active: 0,
        closed: 0,
        findings: 0,
        openFindings: 0,
        amountWan: 0,
        highRisk: 0,
        scoreSum: 0,
        projectAmountSum: 0,
        findingAmountSum: 0
      };
      map.set(a.category, cur);
    }
    cur.types += 1;
    cur.projectsTotal += a.projectsTotal;
    cur.projectsActive += a.projectsActive;
    cur.projectsOngoing += a.projectsOngoing;
    cur.projectsReporting += a.projectsReporting;
    cur.projectsRectifying += a.projectsRectifying;
    cur.projectsPlanned += a.projectsPlanned;
    cur.projectsSuspended += a.projectsSuspended;
    cur.projectsClosed += a.projectsClosed;
    cur.highRiskProjects += a.highRiskProjects;
    cur.findingsTotal += a.findingsTotal;
    cur.findingsOpen += a.findingsOpen;
    cur.findingsClosed += a.findingsClosed;
    cur.projectAmountSum += a.projectAmountWan;
    cur.findingAmountSum += a.findingAmountWan;
    cur.programsTotal += a.programsTotal;
    cur.programsDone += a.programsDone;
    cur.scoreSum += a.overallScore;
    // 旧别名同步累加
    cur.projects += a.projects;
    cur.active += a.active;
    cur.closed += a.closed;
    cur.findings += a.findings;
    cur.openFindings += a.openFindings;
    cur.highRisk += a.highRiskProjects;
  }
  return Array.from(map.values()).map(c => {
    const projectAmountWan = round2(c.projectAmountSum);
    const findingAmountWan = round2(c.findingAmountSum);
    const avgScore = c.types ? round1(c.scoreSum / c.types) : 0;
    const programRate = c.programsTotal ? Math.round((c.programsDone / c.programsTotal) * 100) : 0;
    return {
      key: c.key,
      name: SPECIAL_CATEGORY_MAP[c.key]?.name || c.name,
      types: c.types,
      projectsTotal: c.projectsTotal,
      projectsActive: c.projectsActive,
      projectsOngoing: c.projectsOngoing,
      projectsReporting: c.projectsReporting,
      projectsRectifying: c.projectsRectifying,
      projectsPlanned: c.projectsPlanned,
      projectsSuspended: c.projectsSuspended,
      projectsClosed: c.projectsClosed,
      highRiskProjects: c.highRiskProjects,
      findingsTotal: c.findingsTotal,
      findingsOpen: c.findingsOpen,
      findingsClosed: c.findingsClosed,
      projectAmountWan,
      findingAmountWan,
      programsTotal: c.programsTotal,
      programsDone: c.programsDone,
      programRate,
      avgScore,
      projects: c.projects,
      active: c.active,
      closed: c.closed,
      findings: c.findings,
      openFindings: c.openFindings,
      amountWan: projectAmountWan,
      highRisk: c.highRisk
    };
  });
}

// ---------------- 年度趋势（目录种子 trend 按年加总，独立于台账金额口径） ----------------

export interface SpecialMetricsTrendRow {
  year: string;
  projects: number;
  findings: number;
  amountWan: number;
}

export function metricsAggregateTrend(): SpecialMetricsTrendRow[] {
  const map = new Map<string, SpecialMetricsTrendRow>();
  for (const def of SPECIAL_TYPES) {
    for (const t of def.trend) {
      const cur = map.get(t.year) || { year: t.year, projects: 0, findings: 0, amountWan: 0 };
      cur.projects += t.projects;
      cur.findings += t.findings;
      cur.amountWan += t.amountWan;
      map.set(t.year, cur);
    }
  }
  return Array.from(map.values())
    .sort((a, b) => a.year.localeCompare(b.year))
    .map(r => ({ ...r, amountWan: round2(r.amountWan) }));
}

// ---------------- 分布统计 ----------------

export function metricsSeverityStats(): Record<RiskLevelLite, number> {
  const out: Record<RiskLevelLite, number> = { HIGH: 0, MID: 0, LOW: 0 };
  for (const f of getSlices().flatMap(s => s.bucket.findings)) out[f.severity] += 1;
  return out;
}

export function metricsFindingStatusStats(): Record<SpecialFindingStatus, number> {
  const out: Record<SpecialFindingStatus, number> = { OPEN: 0, RECTIFYING: 0, CLOSED: 0 };
  for (const f of getSlices().flatMap(s => s.bucket.findings)) out[f.status] += 1;
  return out;
}

export function metricsProjectStatusStats(): Record<SpecialProjectStatus, number> {
  const out: Record<SpecialProjectStatus, number> = {
    PLANNED: 0,
    ONGOING: 0,
    REPORTING: 0,
    RECTIFYING: 0,
    CLOSED: 0,
    SUSPENDED: 0
  };
  for (const p of getSlices().flatMap(s => s.bucket.projects)) out[p.status] += 1;
  return out;
}

// ---------------- 全量台账行（带类型 / 分类冗余字段，供中心页表格） ----------------

export interface SpecialProjectMetricsRow extends SpecialProject {
  typeKey: string;
  typeName: string;
  category: string;
}

export interface SpecialFindingMetricsRow extends SpecialFinding {
  typeKey: string;
  typeName: string;
  category: string;
}

export function metricsAllProjects(): SpecialProjectMetricsRow[] {
  return getSlices().flatMap(s =>
    s.bucket.projects.map(p => ({ ...p, typeKey: s.key, typeName: s.name, category: s.category }))
  );
}

export function metricsAllFindings(): SpecialFindingMetricsRow[] {
  return getSlices().flatMap(s =>
    s.bucket.findings.map(f => ({ ...f, typeKey: s.key, typeName: s.name, category: s.category }))
  );
}

// ---------------- 空态工厂（页面首帧 / 加载失败时保证 KPI 字段完整、降低模板分支复杂度） ----------------

export function createEmptyOverview(): SpecialMetricsOverview {
  return {
    metricsVersion: '',
    types: 0,
    categories: 0,
    projectsTotal: 0,
    projectsActive: 0,
    projectsOngoing: 0,
    projectsReporting: 0,
    projectsRectifying: 0,
    projectsPlanned: 0,
    projectsSuspended: 0,
    projectsClosed: 0,
    highRiskProjects: 0,
    findingsTotal: 0,
    findingsOpen: 0,
    findingsClosed: 0,
    projectAmountWan: 0,
    findingAmountWan: 0,
    rectRate: 0,
    programRate: 0,
    avgScore: 0,
    avgOverallScore: 0,
    programsTotal: 0,
    programsDone: 0,
    projects: 0,
    active: 0,
    closed: 0,
    findings: 0,
    openFindings: 0,
    amountWan: 0
  };
}

export function createEmptyTypeMetrics(): SpecialTypeMetrics {
  return {
    key: '',
    typeName: '',
    category: '',
    categoryName: '',
    projectsTotal: 0,
    projectsActive: 0,
    projectsOngoing: 0,
    projectsReporting: 0,
    projectsRectifying: 0,
    projectsPlanned: 0,
    projectsSuspended: 0,
    projectsClosed: 0,
    highRiskProjects: 0,
    findingsTotal: 0,
    findingsOpen: 0,
    findingsClosed: 0,
    projectAmountWan: 0,
    findingAmountWan: 0,
    rectRate: 0,
    programsTotal: 0,
    programsDone: 0,
    programRate: 0,
    overallScore: 0,
    avgScore: 0,
    projects: 0,
    active: 0,
    closed: 0,
    findings: 0,
    openFindings: 0,
    amountWan: 0
  };
}

// ---------------- 旧 store 类型别名（保持 special-expansion-store 导出名兼容） ----------------

export type SpecialOverview = SpecialMetricsOverview;
export type SpecialTypeStats = SpecialTypeMetrics;
export type SpecialCategoryStat = SpecialCategoryMetrics;
export type SpecialTrendRow = SpecialMetricsTrendRow;
export type SpecialProjectRow = SpecialProjectMetricsRow;
export type SpecialFindingRow = SpecialFindingMetricsRow;
