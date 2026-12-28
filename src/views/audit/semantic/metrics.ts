/**
 * 20261228：AUDIT AI-NATIVE 4.0 W1 语义层 —— 统一指标读取（§3.2 指标唯一口径）。
 *
 * 边界（§2.2 / 附录 B.1）：纯 TS，不依赖 Vue / router / store / DOM。
 *
 * 口径来源（每个指标 source 字段与 sourceRefs 均标注真实来源，sourceRefs 带可点击 route）：
 * 1. 专项审计域：唯一聚合源 ../demo/ext/special-metrics.ts（3.0 固定口径 46/11/249/331…），
 *    本文件只透传/映射，禁止自行 reduce 出第二套专项聚合；
 * 2. GRC 风险/控制域：semantic/sources/grc-demo.ts 读取既有 demo/demo-data.json
 *    （436 风险 / 148 控制 / 405 RCM 项，与旧风险库、控制库页同口径），风险等级复用
 *    constants.calcLevel/calcScore 权威规则；
 * 3. 底稿域：semantic/sources/workpaper-demo.ts 镜像 workpaper-ext 种子 12 条/已复核 5；
 * 4. 证据/整改/报告/组织/法规/待办六域：semantic/sources/ext-seed-baseline.ts 逐条镜像
 *    既有 ext 演示台账，状态映射与 W2 capabilities/unified-data.ts 完全一致
 *    （证据 13=9/2/2、整改 12/open11、报告 8、组织 11、法规 10、待办 8/open5）；
 * 5. 审批 approval.pending：审计侧无主数据种子，真实基线 0，运行态由 WRITE 内存轨迹承载。
 *
 * 注：ext-demo.ts（def-eval/csa/std JSON）仍作为只读适配保留在 sources 出口，
 * 但不再作为上述规范 metric key 的口径源，避免同 key 双答案（深审 C-01）。
 */
import {
  type SpecialMetricsOverview,
  type SpecialTypeMetrics,
  metricsOverview,
  metricsSeverityStats,
  metricsTypeStats
} from '../demo/ext/special-metrics';
import type { AuditObjectRef, AuditObjectType } from './objects';
import { resolveObjectRoute } from './routes';
import {
  type ExtSeedBaseline,
  type GrcDemoSnapshot,
  type WorkpaperSnapshot,
  getExtSeedBaseline,
  getGrcDemoSnapshot,
  getWorkpaperSnapshot
} from './sources';

export type { SpecialMetricsOverview, SpecialTypeMetrics } from '../demo/ext/special-metrics';

/** 语义指标：AI 块 / 能力 / 页面统一消费的指标形状（§3.2） */
export interface SemanticMetric {
  /** 全局唯一指标 key，如 special.findings.total / risk.total */
  key: string;
  label: string;
  value: number | string;
  unit: string;
  /** 域分组（special / risk / finding ...），listMetrics 按此稳定排序 */
  domain: string;
  /** 至少 1 条来源引用，必须含 type/id/route/metricKey */
  sourceRefs: AuditObjectRef[];
  /** 口径来源锚点，如 demo-data.json#risks、special-metrics.ts#metricsOverview */
  source: string;
  /**
   * 可选诚实说明：仅用于真实基线为 0 或口径特殊、易被误读的指标
   * （如 approval.pending 的运行态基线说明）。不改变既有必填字段与消费者。
   */
  note?: string;
}

type SeverityStats = Record<'HIGH' | 'MID' | 'LOW', number>;

interface MetricContext {
  overview: SpecialMetricsOverview;
  severity: SeverityStats;
  grc: GrcDemoSnapshot;
  workpaper: WorkpaperSnapshot;
  /** 与 W2 unified-data 对齐的六域 ext 台账种子基线 */
  extSeeds: ExtSeedBaseline;
}

interface RefSeed {
  type: AuditObjectType;
  id: string;
  title: string;
  route: string;
}

interface MetricSeed {
  key: string;
  label: string;
  unit: string;
  domain: string;
  source: string;
  ref: RefSeed;
  /** 可选诚实说明（透传到 SemanticMetric.note） */
  note?: string;
  read: (ctx: MetricContext) => number | string;
}

const ROUTE = {
  specialCenter: '/audit/special/center',
  riskList: '/audit/risk/list',
  controlList: '/audit/control/list',
  evidenceList: '/audit/evidence/list',
  remediationDashboard: '/audit/remediation/dashboard',
  complianceReport: '/audit/compliance/report',
  lawChange: '/audit/compliance/law-change',
  grcOrg: '/audit/grc/org',
  taskMy: '/audit/timesheet/my',
  workpaperLibrary: '/audit/workpaper/library',
  workflowApproval: '/workflow/workflow/approval'
} as const;

const SOURCE_SPECIAL_OVERVIEW = 'special-metrics.ts#metricsOverview';
const SOURCE_SPECIAL_SEVERITY = 'special-metrics.ts#metricsSeverityStats';
const SOURCE_GRC_RISKS = 'demo-data.json#risks';
const SOURCE_GRC_CONTROLS = 'demo-data.json#controls';
const SOURCE_EVIDENCE = 'workpaper-ext.ts#seedEvidences（semantic 纯 TS 镜像，与 W2 SEED_EVIDENCE=13 同源）';
const SOURCE_REMEDIATION = 'remediation-ext.ts#remediationState.issues（semantic 纯 TS 镜像，与 W2 SEED_REMEDIATIONS=12 同源）';
const SOURCE_REPORT = 'compliance-ops.ts#seedReports（complianceOpsState.reports，与 W2 SEED_REPORTS=8 同源）';
const SOURCE_ORG = 'grc-core-main.ts#seedOrgs（grcCoreMainState.orgs，与 W2 SEED_ORGS=11 同源）';
const SOURCE_REGULATION = 'compliance-core.ts#seedLaws（complianceState.laws，与 W2 SEED_REGULATIONS=10 同源）';
const SOURCE_TASK = 'grc-core-ops.ts#seedTodos（grcCoreOpsState.todos，与 W2 SEED_TASKS=8 同源）';

const SPECIAL_CATALOG_REF: RefSeed = {
  type: 'special_type',
  id: 'special-catalog',
  title: '专项审计目录（special-catalog：11 大类 / 46 类专项）',
  route: ROUTE.specialCenter
};
const PROJECT_LEDGER_REF: RefSeed = {
  type: 'project',
  id: 'special-project-ledger',
  title: '专项项目台账（special-metrics 3.0 口径，249 个项目）',
  route: ROUTE.specialCenter
};
const FINDING_LEDGER_REF: RefSeed = {
  type: 'finding',
  id: 'special-finding-ledger',
  title: '专项问题台账（special-metrics 3.0 口径，331 条问题）',
  route: ROUTE.specialCenter
};
const PROGRAM_REF: RefSeed = {
  type: 'procedure',
  id: 'special-program-templates',
  title: '46 类专项审计程序模板与运行态程序（special-metrics 程序口径）',
  route: ROUTE.specialCenter
};
const RISK_REF: RefSeed = {
  type: 'risk',
  id: 'demo-data.json#risks',
  title: 'GRC 风险库（demo-data.json，旧风险库页同口径 436 条）',
  route: ROUTE.riskList
};
const CONTROL_REF: RefSeed = {
  type: 'control',
  id: 'demo-data.json#controls',
  title: 'GRC 控制库（demo-data.json，旧控制库页同口径 148 条）',
  route: ROUTE.controlList
};
const EVIDENCE_REF: RefSeed = {
  type: 'evidence',
  id: 'workpaper-ext.ts#seedEvidences',
  title: '审计证据库（workpaper-ext.ts seedEvidences 13 份，与 W2 SEED_EVIDENCE 同源）',
  route: ROUTE.evidenceList
};
const REMEDIATION_REF: RefSeed = {
  type: 'remediation',
  id: 'remediation-ext.ts#remediationState.issues',
  title: '整改台账（remediation-ext.ts issues 种子 12 项，与 W2 SEED_REMEDIATIONS 同源）',
  route: ROUTE.remediationDashboard
};
const REGULATION_REF: RefSeed = {
  type: 'regulation',
  id: 'compliance-core.ts#seedLaws',
  title: '合规法规库（compliance-core.ts laws 10 条，法规变更跟踪口径）',
  route: ROUTE.lawChange
};
const ORG_REF: RefSeed = {
  type: 'org',
  id: 'grc-core-main.ts#seedOrgs',
  title: '审计相关组织主数据（grc-core-main.ts orgs 11 个，与 W2 SEED_ORGS 同源）',
  route: ROUTE.grcOrg
};
const REPORT_REF: RefSeed = {
  type: 'report',
  id: 'compliance-ops.ts#seedReports',
  title: '合规报告库（compliance-ops.ts reports 8 份，与 W2 SEED_REPORTS 同源）',
  route: ROUTE.complianceReport
};
const TASK_REF: RefSeed = {
  type: 'task',
  id: 'grc-core-ops.ts#seedTodos',
  title: '我的审计待办（grc-core-ops.ts todos 8 项，与 W2 SEED_TASKS 同源）',
  route: ROUTE.taskMy
};
const WORKPAPER_REF: RefSeed = {
  type: 'workpaper',
  id: 'workpaper-ext.ts#seedWorkpapers',
  title: '审计底稿库种子基线（workpaper-ext.ts seedWorkpapers 12 条，semantic 纯 TS 镜像）',
  route: ROUTE.workpaperLibrary
};
const APPROVAL_REF: RefSeed = {
  type: 'approval',
  id: 'platform-workflow-approval',
  title: '平台流程审批中心 /workflow/workflow/approval（elegant 注册的真实审批列表页；审计审批运行态由 WRITE 链路内存轨迹承载）',
  route: ROUTE.workflowApproval
};

/**
 * 指标种子表。专项域直接读 special-metrics；GRC/深化演示域读 semantic/sources 适配层。
 */
const METRIC_SEEDS: MetricSeed[] = [
  // ---------------- 专项域：special.*（唯一口径源透传） ----------------
  {
    key: 'special.types',
    label: '专项类型数（类）',
    unit: '类',
    domain: 'special',
    source: SOURCE_SPECIAL_OVERVIEW,
    ref: SPECIAL_CATALOG_REF,
    read: o => o.overview.types
  },
  {
    key: 'special.categories',
    label: '专项大类数（类）',
    unit: '类',
    domain: 'special',
    source: SOURCE_SPECIAL_OVERVIEW,
    ref: SPECIAL_CATALOG_REF,
    read: o => o.overview.categories
  },
  {
    key: 'special.projects.total',
    label: '专项项目总数',
    unit: '个',
    domain: 'special',
    source: SOURCE_SPECIAL_OVERVIEW,
    ref: PROJECT_LEDGER_REF,
    read: o => o.overview.projectsTotal
  },
  {
    key: 'special.projects.active',
    label: '在办项目（在审+报告+整改中）',
    unit: '个',
    domain: 'special',
    source: SOURCE_SPECIAL_OVERVIEW,
    ref: PROJECT_LEDGER_REF,
    read: o => o.overview.projectsActive
  },
  {
    key: 'special.projects.ongoing',
    label: '现场在审项目（仅 ONGOING）',
    unit: '个',
    domain: 'special',
    source: SOURCE_SPECIAL_OVERVIEW,
    ref: PROJECT_LEDGER_REF,
    read: o => o.overview.projectsOngoing
  },
  {
    key: 'special.projects.reporting',
    label: '报告审理中项目（REPORTING）',
    unit: '个',
    domain: 'special',
    source: SOURCE_SPECIAL_OVERVIEW,
    ref: PROJECT_LEDGER_REF,
    read: o => o.overview.projectsReporting
  },
  {
    key: 'special.projects.rectifying',
    label: '整改跟踪中项目（RECTIFYING）',
    unit: '个',
    domain: 'special',
    source: SOURCE_SPECIAL_OVERVIEW,
    ref: PROJECT_LEDGER_REF,
    read: o => o.overview.projectsRectifying
  },
  {
    key: 'special.projects.planned',
    label: '待启动项目（PLANNED）',
    unit: '个',
    domain: 'special',
    source: SOURCE_SPECIAL_OVERVIEW,
    ref: PROJECT_LEDGER_REF,
    read: o => o.overview.projectsPlanned
  },
  {
    key: 'special.projects.suspended',
    label: '已暂停项目（SUSPENDED）',
    unit: '个',
    domain: 'special',
    source: SOURCE_SPECIAL_OVERVIEW,
    ref: PROJECT_LEDGER_REF,
    read: o => o.overview.projectsSuspended
  },
  {
    key: 'special.projects.closed',
    label: '已归档项目（CLOSED）',
    unit: '个',
    domain: 'special',
    source: SOURCE_SPECIAL_OVERVIEW,
    ref: PROJECT_LEDGER_REF,
    read: o => o.overview.projectsClosed
  },
  {
    key: 'special.projects.highRisk',
    label: '高风险项目（项目风险等级=高）',
    unit: '个',
    domain: 'special',
    source: SOURCE_SPECIAL_OVERVIEW,
    ref: PROJECT_LEDGER_REF,
    read: o => o.overview.highRiskProjects
  },
  {
    key: 'special.findings.total',
    label: '专项问题总数',
    unit: '条',
    domain: 'special',
    source: SOURCE_SPECIAL_OVERVIEW,
    ref: FINDING_LEDGER_REF,
    read: o => o.overview.findingsTotal
  },
  {
    key: 'special.findings.open',
    label: '未闭环问题（OPEN+RECTIFYING）',
    unit: '条',
    domain: 'special',
    source: SOURCE_SPECIAL_OVERVIEW,
    ref: FINDING_LEDGER_REF,
    read: o => o.overview.findingsOpen
  },
  {
    key: 'special.findings.closed',
    label: '已闭环问题（CLOSED）',
    unit: '条',
    domain: 'special',
    source: SOURCE_SPECIAL_OVERVIEW,
    ref: FINDING_LEDGER_REF,
    read: o => o.overview.findingsClosed
  },
  {
    key: 'special.projectAmountWan',
    label: '项目涉及金额（万元，项目台账口径）',
    unit: '万元',
    domain: 'special',
    source: SOURCE_SPECIAL_OVERVIEW,
    ref: PROJECT_LEDGER_REF,
    read: o => o.overview.projectAmountWan
  },
  {
    key: 'special.findingAmountWan',
    label: '问题金额（万元，问题台账口径）',
    unit: '万元',
    domain: 'special',
    source: SOURCE_SPECIAL_OVERVIEW,
    ref: FINDING_LEDGER_REF,
    read: o => o.overview.findingAmountWan
  },
  {
    key: 'special.rectRate',
    label: '项目整改率均值（%，各项目 rectRate 算术平均）',
    unit: '%',
    domain: 'special',
    source: SOURCE_SPECIAL_OVERVIEW,
    ref: PROJECT_LEDGER_REF,
    read: o => o.overview.rectRate
  },
  {
    key: 'special.programRate',
    label: '审计程序执行率（%，DONE+EXCEPTION / 程序总数）',
    unit: '%',
    domain: 'special',
    source: SOURCE_SPECIAL_OVERVIEW,
    ref: PROGRAM_REF,
    read: o => o.overview.programRate
  },
  {
    key: 'special.avgScore',
    label: '平均综合评分（46 类专项加权得分均值，保留 1 位小数）',
    unit: '分',
    domain: 'special',
    source: SOURCE_SPECIAL_OVERVIEW,
    ref: SPECIAL_CATALOG_REF,
    read: o => o.overview.avgScore
  },
  {
    key: 'special.programs.total',
    label: '审计程序总数（46 类程序模板条数合计）',
    unit: '项',
    domain: 'special',
    source: SOURCE_SPECIAL_OVERVIEW,
    ref: PROGRAM_REF,
    read: o => o.overview.programsTotal
  },
  {
    key: 'special.programs.done',
    label: '已执行程序数（DONE+EXCEPTION）',
    unit: '项',
    domain: 'special',
    source: SOURCE_SPECIAL_OVERVIEW,
    ref: PROGRAM_REF,
    read: o => o.overview.programsDone
  },
  {
    key: 'special.severity.HIGH',
    label: '高严重度问题数（severity=HIGH）',
    unit: '条',
    domain: 'special',
    source: SOURCE_SPECIAL_SEVERITY,
    ref: FINDING_LEDGER_REF,
    read: o => o.severity.HIGH
  },
  {
    key: 'special.severity.MID',
    label: '中严重度问题数（severity=MID）',
    unit: '条',
    domain: 'special',
    source: SOURCE_SPECIAL_SEVERITY,
    ref: FINDING_LEDGER_REF,
    read: o => o.severity.MID
  },
  {
    key: 'special.severity.LOW',
    label: '低严重度问题数（severity=LOW）',
    unit: '条',
    domain: 'special',
    source: SOURCE_SPECIAL_SEVERITY,
    ref: FINDING_LEDGER_REF,
    read: o => o.severity.LOW
  },
  // 兼容 objects.ts 中 special_type 声明的通配前缀 key（别名到同口径总量）
  {
    key: 'special.projects',
    label: '专项项目总数（special.projects.total 别名）',
    unit: '个',
    domain: 'special',
    source: SOURCE_SPECIAL_OVERVIEW,
    ref: PROJECT_LEDGER_REF,
    read: o => o.overview.projectsTotal
  },
  {
    key: 'special.findings',
    label: '专项问题总数（special.findings.total 别名）',
    unit: '条',
    domain: 'special',
    source: SOURCE_SPECIAL_OVERVIEW,
    ref: FINDING_LEDGER_REF,
    read: o => o.overview.findingsTotal
  },

  // ---------------- 项目域：复用专项项目台账口径 ----------------
  {
    key: 'project.total',
    label: '审计项目总数（专项审计台账 3.0 口径）',
    unit: '个',
    domain: 'project',
    source: SOURCE_SPECIAL_OVERVIEW,
    ref: PROJECT_LEDGER_REF,
    read: o => o.overview.projectsTotal
  },
  {
    key: 'project.active',
    label: '在办项目数（在审+报告+整改中）',
    unit: '个',
    domain: 'project',
    source: SOURCE_SPECIAL_OVERVIEW,
    ref: PROJECT_LEDGER_REF,
    read: o => o.overview.projectsActive
  },
  {
    key: 'project.ongoing',
    label: '现场在审项目数（仅 ONGOING）',
    unit: '个',
    domain: 'project',
    source: SOURCE_SPECIAL_OVERVIEW,
    ref: PROJECT_LEDGER_REF,
    read: o => o.overview.projectsOngoing
  },
  {
    key: 'project.closed',
    label: '已归档项目数（CLOSED）',
    unit: '个',
    domain: 'project',
    source: SOURCE_SPECIAL_OVERVIEW,
    ref: PROJECT_LEDGER_REF,
    read: o => o.overview.projectsClosed
  },
  {
    key: 'project.highRisk',
    label: '高风险项目数（项目风险等级=高）',
    unit: '个',
    domain: 'project',
    source: SOURCE_SPECIAL_OVERVIEW,
    ref: PROJECT_LEDGER_REF,
    read: o => o.overview.highRiskProjects
  },

  // ---------------- 程序域：复用专项程序口径 ----------------
  {
    key: 'procedure.total',
    label: '审计程序总数（46 类程序模板合计）',
    unit: '项',
    domain: 'procedure',
    source: SOURCE_SPECIAL_OVERVIEW,
    ref: PROGRAM_REF,
    read: o => o.overview.programsTotal
  },
  {
    key: 'procedure.done',
    label: '已执行程序数（DONE+EXCEPTION）',
    unit: '项',
    domain: 'procedure',
    source: SOURCE_SPECIAL_OVERVIEW,
    ref: PROGRAM_REF,
    read: o => o.overview.programsDone
  },
  {
    key: 'procedure.rate',
    label: '审计程序执行率（%）',
    unit: '%',
    domain: 'procedure',
    source: SOURCE_SPECIAL_OVERVIEW,
    ref: PROGRAM_REF,
    read: o => o.overview.programRate
  },

  // ---------------- 问题域：复用专项问题台账口径（禁止另算） ----------------
  {
    key: 'finding.total',
    label: '审计问题总数（专项问题台账 3.0 口径）',
    unit: '条',
    domain: 'finding',
    source: SOURCE_SPECIAL_OVERVIEW,
    ref: FINDING_LEDGER_REF,
    read: o => o.overview.findingsTotal
  },
  {
    key: 'finding.open',
    label: '未闭环问题数（OPEN+RECTIFYING）',
    unit: '条',
    domain: 'finding',
    source: SOURCE_SPECIAL_OVERVIEW,
    ref: FINDING_LEDGER_REF,
    read: o => o.overview.findingsOpen
  },
  {
    key: 'finding.closed',
    label: '已闭环问题数（CLOSED）',
    unit: '条',
    domain: 'finding',
    source: SOURCE_SPECIAL_OVERVIEW,
    ref: FINDING_LEDGER_REF,
    read: o => o.overview.findingsClosed
  },
  {
    key: 'finding.high',
    label: '高严重度问题数（severity=HIGH）',
    unit: '条',
    domain: 'finding',
    source: SOURCE_SPECIAL_SEVERITY,
    ref: FINDING_LEDGER_REF,
    read: o => o.severity.HIGH
  },
  {
    key: 'finding.amountWan',
    label: '问题金额（万元，问题台账口径）',
    unit: '万元',
    domain: 'finding',
    source: SOURCE_SPECIAL_OVERVIEW,
    ref: FINDING_LEDGER_REF,
    read: o => o.overview.findingAmountWan
  },

  // ---------------- 风险域：GRC 演示库 436 条（calcLevel 权威分级） ----------------
  {
    key: 'risk.total',
    label: '风险总数（GRC 风险库，旧风险库页同口径）',
    unit: '个',
    domain: 'risk',
    source: SOURCE_GRC_RISKS,
    ref: RISK_REF,
    read: o => o.grc.risks.length
  },
  {
    key: 'risk.high',
    label: '高风险数量（剩余风险等级 CRITICAL+HIGH，rL×rI 按 calcLevel 判定）',
    unit: '个',
    domain: 'risk',
    source: SOURCE_GRC_RISKS,
    ref: RISK_REF,
    read: o => o.grc.riskHighCount
  },
  {
    key: 'risk.mid',
    label: '中风险数量（剩余风险等级 MEDIUM）',
    unit: '个',
    domain: 'risk',
    source: SOURCE_GRC_RISKS,
    ref: RISK_REF,
    read: o => o.grc.riskMidCount
  },
  {
    key: 'risk.low',
    label: '低风险数量（剩余风险等级 LOW）',
    unit: '个',
    domain: 'risk',
    source: SOURCE_GRC_RISKS,
    ref: RISK_REF,
    read: o => o.grc.riskLowCount
  },

  // ---------------- 控制域：GRC 演示库 148 条 ----------------
  {
    key: 'control.total',
    label: '控制总数（GRC 控制库，旧控制库页同口径）',
    unit: '项',
    domain: 'control',
    source: SOURCE_GRC_CONTROLS,
    ref: CONTROL_REF,
    read: o => o.grc.controls.length
  },
  {
    key: 'control.effective',
    label: '运行有效控制数（operatingEffectiveness=EFFECTIVE）',
    unit: '项',
    domain: 'control',
    source: SOURCE_GRC_CONTROLS,
    ref: CONTROL_REF,
    read: o => o.grc.controlEffectiveCount
  },
  {
    key: 'control.exception',
    label: '运行无效控制数（operatingEffectiveness=INEFFECTIVE，例外/失效口径）',
    unit: '项',
    domain: 'control',
    source: SOURCE_GRC_CONTROLS,
    ref: CONTROL_REF,
    read: o => o.grc.controlIneffectiveCount
  },

  // ---------------- 证据域：审计证据库种子（workpaper-ext evidences 13 份） ----------------
  {
    key: 'evidence.ready',
    label: '已入库审计证据数（证据库 READY：STORED/ARCHIVED/READY 映射，共 13 份基线）',
    unit: '份',
    domain: 'evidence',
    source: SOURCE_EVIDENCE,
    ref: EVIDENCE_REF,
    read: o => o.extSeeds.evidence.ready
  },
  {
    key: 'evidence.partial',
    label: '待整理审计证据数（证据库 PARTIAL：PENDING/PARTIAL 映射）',
    unit: '份',
    domain: 'evidence',
    source: SOURCE_EVIDENCE,
    ref: EVIDENCE_REF,
    read: o => o.extSeeds.evidence.partial
  },
  {
    key: 'evidence.missing',
    label: '缺失/退回审计证据数（证据库 MISSING：RETURNED/MISSING 映射）',
    unit: '份',
    domain: 'evidence',
    source: SOURCE_EVIDENCE,
    ref: EVIDENCE_REF,
    read: o => o.extSeeds.evidence.missing
  },

  // ---------------- 整改域：既有整改台账（remediation-ext issues 12 项） ----------------
  {
    key: 'remediation.total',
    label: '整改台账记录数（remediation-ext issues 种子基线 12 项；写链路运行态新增由 capabilities 承载）',
    unit: '项',
    domain: 'remediation',
    source: SOURCE_REMEDIATION,
    ref: REMEDIATION_REF,
    note: '语义层保持既有演示种子基线 12 项；W2 S5 写链路实时同步到 remediation-ext 内存库的新增/状态变更由 capabilities 运行态仓储承载。',
    read: o => o.extSeeds.remediation.total
  },
  {
    key: 'remediation.open',
    label: '未闭环整改数（适配状态非 CLOSED/VERIFIED，与 W2 remediationsOpen 同口径；种子基线 11 项）',
    unit: '项',
    domain: 'remediation',
    source: SOURCE_REMEDIATION,
    ref: REMEDIATION_REF,
    note: 'W2 口径：remediation-ext 原始状态经 REMEDIATION_STATUS_MAP 适配后，status 既非 CLOSED 也非 VERIFIED 计为未闭环；种子中仅 ISS-2026-05（ACCEPTED→VERIFIED）已闭环。',
    read: o => o.extSeeds.remediation.open
  },

  // ---------------- 底稿域：workpaper-ext 种子基线纯 TS 镜像 ----------------
  {
    key: 'workpaper.total',
    label: '审计底稿总数（workpaper-ext 演示种子基线，12 份）',
    unit: '份',
    domain: 'workpaper',
    source: 'workpaper-ext.ts#seedWorkpapers（semantic/sources/workpaper-demo.ts 只读镜像基线）',
    ref: WORKPAPER_REF,
    read: o => o.workpaper.total
  },
  {
    key: 'workpaper.reviewed',
    label: '已复核底稿数（reviewStatus=REVIEWED，种子基线 5 份）',
    unit: '份',
    domain: 'workpaper',
    source: 'workpaper-ext.ts#seedWorkpapers（semantic/sources/workpaper-demo.ts 只读镜像基线）',
    ref: WORKPAPER_REF,
    read: o => o.workpaper.reviewed
  },

  // ---------------- 法规域：合规法规主数据（compliance-core laws 10 条） ----------------
  {
    key: 'regulation.total',
    label: '合规法规主数据数（compliance-core.ts laws 法规变更跟踪基线 10 条）',
    unit: '条',
    domain: 'regulation',
    source: SOURCE_REGULATION,
    ref: REGULATION_REF,
    note: '口径为合规法规/法规变更主数据（LCH-01~10）；std.json#handbookItems 的 87 条内控手册条目属于标准与手册库，不作为 regulation.total。',
    read: o => o.extSeeds.regulations.total
  },

  // ---------------- 组织域：审计相关组织主数据（grc-core-main orgs 11 个） ----------------
  {
    key: 'org.total',
    label: '审计相关组织主数据数（grc-core-main.ts orgs：董事会/专委会/部门/子企业共 11 个）',
    unit: '个',
    domain: 'org',
    source: SOURCE_ORG,
    ref: ORG_REF,
    note: '组织主数据口径（ORG-01~11）；demo-data.json#risks.orgName 去重得到的 14 个风险覆盖组织属于风险登记口径，不作为 org.total。',
    read: o => o.extSeeds.orgs.total
  },

  // ---------------- 报告域：合规报告库（compliance-ops reports 8 份） ----------------
  {
    key: 'report.total',
    label: '合规报告数（compliance-ops.ts reports 种子基线 8 份，含草稿/评审/发布/归档）',
    unit: '份',
    domain: 'report',
    source: SOURCE_REPORT,
    ref: REPORT_REF,
    read: o => o.extSeeds.reports.total
  },

  // ---------------- 任务域：我的审计待办（grc-core-ops todos 8 项，未完成 5） ----------------
  {
    key: 'task.open',
    label: '待办任务数（grc-core-ops.ts todos 未完成：适配状态非 DONE，种子基线 5 项；另有 3 项已完成）',
    unit: '项',
    domain: 'task',
    source: SOURCE_TASK,
    ref: TASK_REF,
    note: '与 W2 repository.overview.tasksOpen 同公式（status !== DONE）；todos 总数 8 对应 W2 task.total/SEED_TASKS=8，其中 TODO-01~05 为 OPEN，TODO-06~08 为 DONE。',
    read: o => o.extSeeds.tasks.open
  },

  // ---------------- 审批域：真实运行态基线 0（审计侧无审批主数据种子） ----------------
  {
    key: 'approval.pending',
    label: '待审批数（运行态基线：审计侧无既有审批主数据，审批由 WRITE 链路内存轨迹承载，当前基线 0 单）',
    unit: '单',
    domain: 'approval',
    source:
      'platform-workflow#/workflow/workflow/approval（审计侧无审批演示种子；运行态待办由 WRITE 链路内存轨迹承载，能力层空态 dataReady=false）',
    ref: APPROVAL_REF,
    note: '真实基线为 0：/workflow/workflow/approval 为平台统一审批中心真实注册路由（elegant/routes.ts 与 /audit/approval 重定向一致），审计子系统未提供审批主数据种子；W2 写链路产生的审批轨迹保存在 capabilities 运行态内存中，不属于静态演示口径。该 0 为真实基线，非数据缺失或接入失败。',
    read: () => 0
  }
];

function buildContext(): MetricContext {
  return {
    overview: metricsOverview(),
    severity: metricsSeverityStats(),
    grc: getGrcDemoSnapshot(),
    workpaper: getWorkpaperSnapshot(),
    extSeeds: getExtSeedBaseline()
  };
}

function materializeMetric(seed: MetricSeed, ctx: MetricContext): SemanticMetric {
  return {
    key: seed.key,
    label: seed.label,
    value: seed.read(ctx),
    unit: seed.unit,
    domain: seed.domain,
    source: seed.source,
    sourceRefs: [
      {
        type: seed.ref.type,
        id: seed.ref.id,
        title: seed.ref.title,
        route: seed.ref.route,
        metricKey: seed.key
      }
    ],
    ...(seed.note ? { note: seed.note } : {})
  };
}

/**
 * 全量指标（每次调用实时读取各数据源，以反映运行态注册后的内存变化）。
 * 按 domain 升序、再按 key 升序稳定排序。
 */
export function listMetrics(): SemanticMetric[] {
  const ctx = buildContext();
  return METRIC_SEEDS.map(seed => materializeMetric(seed, ctx)).sort(
    (a, b) => a.domain.localeCompare(b.domain) || a.key.localeCompare(b.key)
  );
}

/** 按 key 读取单个语义指标；未知 key 返回 undefined。 */
export function getMetric(key: string): SemanticMetric | undefined {
  return listMetrics().find(metric => metric.key === key);
}

/** 按域分组读取（domain 如 special / finding / risk）。 */
export function metricsByDomain(domain: string): SemanticMetric[] {
  return listMetrics().filter(metric => metric.domain === domain);
}

/**
 * 构造指标来源引用（含 metricKey 与 route）。
 * 无覆盖参数时返回指标登记的真实来源引用；传入 type/id 时按对象路由规则重算 route；
 * 未知 key 返回 undefined。
 */
export function metricRef(key: string, type?: AuditObjectType, id?: string): AuditObjectRef | undefined {
  const metric = getMetric(key);
  if (!metric) return undefined;
  const base = metric.sourceRefs[0];
  if (!type && !id) return { ...base };
  const finalType = type ?? base.type;
  const finalId = id ?? base.id;
  return {
    ...base,
    type: finalType,
    id: finalId,
    route: resolveObjectRoute(finalType, finalId),
    metricKey: key
  };
}

/** 批量构造指标来源引用，自动过滤未知 key。 */
export function metricRefs(keys: string[]): AuditObjectRef[] {
  return keys
    .map(key => metricRef(key))
    .filter((ref): ref is AuditObjectRef => ref !== undefined);
}

/** 透传 special-metrics 总览结果（§3.2 专项域唯一口径）。 */
export function getSpecialMetricsOverview(): SpecialMetricsOverview {
  return metricsOverview();
}

/** 透传 special-metrics 单类型统计；未知 typeKey 沿用原模块抛错行为。 */
export function getSpecialTypeMetrics(typeKey: string): SpecialTypeMetrics {
  return metricsTypeStats(typeKey);
}
