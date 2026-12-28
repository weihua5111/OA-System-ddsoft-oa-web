/**
 * 20261228（R1 最终口径统一）：W1 语义层对既有 ext 演示台账的纯 TS 只读基线镜像。
 *
 * 背景：深审 C-01 要求同一业务对象只有一套口径。W2 capabilities/unified-data.ts 已把
 * 各 ext 演示模块适配为统一仓储种子（SEED_EVIDENCE=13 / SEED_REMEDIATIONS=12 /
 * SEED_REPORTS=8 / SEED_ORGS=11 / SEED_REGULATIONS=10 / SEED_TASKS=8）。
 * 本模块在 semantic 边界（§2.2 禁止 import vue/reactive 模块）内，逐条镜像这些真实种子
 * 的最小字段与 W2 相同的状态映射，供 metrics.ts 计算，禁止编造数据。
 *
 * 镜像来源（均为既有演示模块，只读）：
 * - evidence    ← demo/ext/workpaper-ext.ts#seedEvidences()（workpaperState.evidences，13 条）
 * - remediation ← demo/ext/remediation-ext.ts#remediationState.issues（seedIssues，12 条）
 * - reports     ← demo/ext/compliance-ops.ts#seedReports()（complianceOpsState.reports，8 条）
 * - orgs        ← demo/ext/grc-core-main.ts#seedOrgs()（grcCoreMainState.orgs，11 条）
 * - regulations ← demo/ext/compliance-core.ts#seedLaws()（complianceState.laws，10 条）
 * - tasks       ← demo/ext/grc-core-ops.ts#seedTodos()（grcCoreOpsState.todos，8 条）
 *
 * 运行态说明：W2 写链路（如整改 S5 同步）会在 capabilities 内存仓储中新增/变更记录，
 * 该可变状态由 capabilities 承载；semantic 指标保持既有演示种子基线，不跟踪内存写态。
 * 一致性由 TEMP 探针在 node 中打包真实 ext 模块与 buildUnifiedData() 逐条比对保证（跑完即删）。
 */

/* ---------------------------------- 审计证据（13） ---------------------------------- */

export type EvidenceSeedRawStatus = 'STORED' | 'ARCHIVED' | 'PENDING' | 'RETURNED' | 'READY' | 'PARTIAL' | 'MISSING';
export type EvidenceCanonicalStatus = 'READY' | 'PARTIAL' | 'MISSING';

export interface EvidenceSeedRow {
  id: string;
  rawStatus: EvidenceSeedRawStatus;
  status: EvidenceCanonicalStatus;
}

/** 与 capabilities/unified-data.ts#EVIDENCE_STATUS_MAP 完全一致的映射。 */
export function mapEvidenceStatus(raw: string): EvidenceCanonicalStatus {
  switch (raw) {
    case 'STORED':
    case 'ARCHIVED':
    case 'READY':
      return 'READY';
    case 'PENDING':
    case 'PARTIAL':
      return 'PARTIAL';
    case 'RETURNED':
    case 'MISSING':
      return 'MISSING';
    default:
      // 与 W2 adaptEvidence 的 `|| 'PARTIAL'` 兜底一致
      return 'PARTIAL';
  }
}

const EVIDENCE_SEED: ReadonlyArray<{ id: string; rawStatus: EvidenceSeedRawStatus }> = [
  { id: 'EVD-2026-01', rawStatus: 'STORED' },
  { id: 'EVD-2026-02', rawStatus: 'STORED' },
  { id: 'EVD-2026-03', rawStatus: 'STORED' },
  { id: 'EVD-2026-04', rawStatus: 'ARCHIVED' },
  { id: 'EVD-2026-05', rawStatus: 'PENDING' },
  { id: 'EVD-2026-06', rawStatus: 'STORED' },
  { id: 'EVD-2026-07', rawStatus: 'RETURNED' },
  { id: 'EVD-2026-08', rawStatus: 'STORED' },
  { id: 'EVD-2026-09', rawStatus: 'PENDING' },
  { id: 'EVD-2026-10', rawStatus: 'ARCHIVED' },
  { id: 'EVD-2026-11', rawStatus: 'RETURNED' },
  { id: 'EVD-2026-12', rawStatus: 'ARCHIVED' },
  { id: 'EVD-2026-13', rawStatus: 'STORED' }
];

/* ---------------------------------- 整改台账（12） ---------------------------------- */

export type RemediationSeedRawStatus =
  | 'UNFIXED'
  | 'FIXING'
  | 'OVERDUE'
  | 'PENDING_ACCEPT'
  | 'ACCEPTED'
  | 'CLOSED';
export type RemediationCanonicalStatus = 'PENDING' | 'IN_PROGRESS' | 'SUBMITTED' | 'VERIFIED' | 'CLOSED';

export interface RemediationSeedRow {
  id: string;
  rawStatus: RemediationSeedRawStatus;
  status: RemediationCanonicalStatus;
}

/** 与 capabilities/unified-data.ts#REMEDIATION_STATUS_MAP 完全一致的映射。 */
export function mapRemediationStatus(raw: string): RemediationCanonicalStatus {
  switch (raw) {
    case 'UNFIXED':
      return 'PENDING';
    case 'FIXING':
    case 'OVERDUE':
      return 'IN_PROGRESS';
    case 'PENDING_ACCEPT':
      return 'SUBMITTED';
    case 'ACCEPTED':
      return 'VERIFIED';
    case 'CLOSED':
      return 'CLOSED';
    default:
      return 'PENDING';
  }
}

const REMEDIATION_SEED: ReadonlyArray<{ id: string; rawStatus: RemediationSeedRawStatus }> = [
  { id: 'ISS-2026-01', rawStatus: 'FIXING' },
  { id: 'ISS-2026-02', rawStatus: 'OVERDUE' },
  { id: 'ISS-2026-03', rawStatus: 'PENDING_ACCEPT' },
  { id: 'ISS-2026-04', rawStatus: 'UNFIXED' },
  { id: 'ISS-2026-05', rawStatus: 'ACCEPTED' },
  { id: 'ISS-2026-06', rawStatus: 'FIXING' },
  { id: 'ISS-2026-07', rawStatus: 'FIXING' },
  { id: 'ISS-2026-08', rawStatus: 'FIXING' },
  { id: 'ISS-2026-09', rawStatus: 'OVERDUE' },
  { id: 'ISS-2026-10', rawStatus: 'FIXING' },
  { id: 'ISS-2026-11', rawStatus: 'UNFIXED' },
  { id: 'ISS-2026-12', rawStatus: 'FIXING' }
];

/* ---------------------------------- 合规报告（8） ---------------------------------- */

export interface ReportSeedRow {
  id: string;
  status: string;
  title: string;
}

const REPORT_SEED: readonly ReportSeedRow[] = [
  { id: 'RPT-01', status: 'PUBLISHED', title: '2026 年第一季度合规管理报告' },
  { id: 'RPT-02', status: 'PUBLISHED', title: '2026 年 4 月合规简报' },
  { id: 'RPT-03', status: 'REVIEWING', title: '2026 年 5 月合规简报' },
  { id: 'RPT-04', status: 'DRAFT', title: '2026 年第四季度合规管理报告（草稿）' },
  { id: 'RPT-05', status: 'ARCHIVED', title: '2025 年度合规管理报告' },
  { id: 'RPT-06', status: 'PUBLISHED', title: '个人信息保护合规专项报告' },
  { id: 'RPT-07', status: 'REVIEWING', title: '采购与招投标合规专项报告' },
  { id: 'RPT-08', status: 'DRAFT', title: '2026 年度合规管理报告（计划编制）' }
];

/* ---------------------------------- 组织主数据（11） ---------------------------------- */

export interface OrgSeedRow {
  id: string;
  name: string;
  type: string;
}

const ORG_SEED: readonly OrgSeedRow[] = [
  { id: 'ORG-01', name: '董事会', type: 'BOARD' },
  { id: 'ORG-02', name: '审计与风险委员会', type: 'COMMITTEE' },
  { id: 'ORG-03', name: '内控合规部（内控主责部门）', type: 'OWNER_DEPT' },
  { id: 'ORG-04', name: '财务部', type: 'BIZ_DEPT' },
  { id: 'ORG-05', name: '采购中心', type: 'BIZ_DEPT' },
  { id: 'ORG-06', name: '人力资源部', type: 'BIZ_DEPT' },
  { id: 'ORG-07', name: '信息技术部', type: 'BIZ_DEPT' },
  { id: 'ORG-08', name: '法务部', type: 'BIZ_DEPT' },
  { id: 'ORG-09', name: '中能建设第一工程有限公司', type: 'UNIT' },
  { id: 'ORG-10', name: '中能建设装备制造有限公司', type: 'UNIT' },
  { id: 'ORG-11', name: '中能建设科技有限公司', type: 'UNIT' }
];

/* ---------------------------------- 法规主数据（10） ---------------------------------- */

export interface RegulationSeedRow {
  id: string;
  lawName: string;
  title: string;
  status: string;
}

const REGULATION_SEED: readonly RegulationSeedRow[] = [
  { id: 'LCH-01', lawName: '企业合规管理办法（征求意见稿修订条款）', title: '合规负责人与合规委员会设置要求强化', status: 'ASSESSED' },
  { id: 'LCH-02', lawName: '个人信息保护合规审计管理规定', title: '个人信息处理活动合规审计义务', status: 'IN_REMEDIATION' },
  { id: 'LCH-03', lawName: '招标投标领域公平竞争审查规则', title: '招投标文件公平竞争审查要点更新', status: 'TRACKING' },
  { id: 'LCH-04', lawName: '安全生产隐患排查治理新规', title: '隐患分级排查与闭环台账要求', status: 'IN_REMEDIATION' },
  { id: 'LCH-05', lawName: '劳动合同示范文本与工时口径指引', title: '劳动合同条款与加班工时表述指引更新', status: 'TRACKING' },
  { id: 'LCH-06', lawName: '税收征管数字化升级配套公告', title: '电子发票与申报数据口径调整', status: 'CLOSED' },
  { id: 'LCH-07', lawName: '商业伙伴制裁名单筛查行业指引', title: '供应商与代理商制裁合规筛查维度扩展', status: 'ASSESSED' },
  { id: 'LCH-08', lawName: '广告宣传合规表述规范更新', title: '比较性宣传与极限词表述边界', status: 'TRACKING' },
  { id: 'LCH-09', lawName: '知识产权维权援助与职务发明规范', title: '职务发明权属与成果归属条款细化', status: 'TRACKING' },
  { id: 'LCH-10', lawName: '数据出境安全评估配套细则', title: '数据出境路径与申报材料要求', status: 'IN_REMEDIATION' }
];

/* ---------------------------------- 待办任务（8） ---------------------------------- */

export type TaskSeedRawStatus = 'TODO' | 'DOING' | 'DONE' | 'OVERDUE';
export type TaskCanonicalStatus = 'OPEN' | 'DOING' | 'DONE' | 'OVERDUE';

export interface TaskSeedRow {
  id: string;
  rawStatus: TaskSeedRawStatus;
  status: TaskCanonicalStatus;
  title: string;
}

/** 与 capabilities/unified-data.ts#TASK_STATUS_MAP 完全一致的映射。 */
export function mapTaskStatus(raw: string): TaskCanonicalStatus {
  switch (raw) {
    case 'TODO':
      return 'OPEN';
    case 'DOING':
      return 'DOING';
    case 'DONE':
      return 'DONE';
    case 'OVERDUE':
      return 'OVERDUE';
    default:
      return 'OPEN';
  }
}

const TASK_SEED: ReadonlyArray<{ id: string; rawStatus: TaskSeedRawStatus; title: string }> = [
  { id: 'TODO-01', rawStatus: 'TODO', title: '中期内控评价报告审核' },
  { id: 'TODO-02', rawStatus: 'TODO', title: '采购供应商准入档案补全' },
  { id: 'TODO-03', rawStatus: 'TODO', title: '子企业风险点年度复评' },
  { id: 'TODO-04', rawStatus: 'TODO', title: '资金支付控制测试底稿确认' },
  { id: 'TODO-05', rawStatus: 'TODO', title: '系统离职账号权限回收复核' },
  { id: 'TODO-06', rawStatus: 'DONE', title: '风险报告（四季度）复核' },
  { id: 'TODO-07', rawStatus: 'DONE', title: '内控培训签到与成绩确认' },
  { id: 'TODO-08', rawStatus: 'DONE', title: '工程项目分包风险补充评估' }
];

/* ---------------------------------- 聚合快照 ---------------------------------- */

export interface EvidenceSeedSnapshot {
  source: string;
  total: number;
  ready: number;
  partial: number;
  missing: number;
  rows: EvidenceSeedRow[];
}

export interface RemediationSeedSnapshot {
  source: string;
  total: number;
  /** 与 W2 repository.overview.remediationsOpen 同公式：status !== CLOSED && !== VERIFIED */
  open: number;
  statusDist: Record<string, number>;
  rows: RemediationSeedRow[];
}

export interface ReportSeedSnapshot {
  source: string;
  total: number;
  rows: readonly ReportSeedRow[];
}

export interface OrgSeedSnapshot {
  source: string;
  total: number;
  rows: readonly OrgSeedRow[];
}

export interface RegulationSeedSnapshot {
  source: string;
  total: number;
  rows: readonly RegulationSeedRow[];
}

export interface TaskSeedSnapshot {
  source: string;
  total: number;
  /** 与 W2 repository.overview.tasksOpen 同公式：status !== DONE */
  open: number;
  statusDist: Record<string, number>;
  rows: TaskSeedRow[];
}

export interface ExtSeedBaseline {
  evidence: EvidenceSeedSnapshot;
  remediation: RemediationSeedSnapshot;
  reports: ReportSeedSnapshot;
  orgs: OrgSeedSnapshot;
  regulations: RegulationSeedSnapshot;
  tasks: TaskSeedSnapshot;
}

function countBy<T>(rows: T[], keyOf: (row: T) => string): Record<string, number> {
  return rows.reduce<Record<string, number>>((acc, row) => {
    const key = keyOf(row);
    acc[key] = (acc[key] ?? 0) + 1;
    return acc;
  }, {});
}

/** 读取六域 ext 演示台账的纯 TS 基线快照（每次调用重新计算，无响应式依赖）。 */
export function getExtSeedBaseline(): ExtSeedBaseline {
  const evidenceRows: EvidenceSeedRow[] = EVIDENCE_SEED.map(row => ({
    id: row.id,
    rawStatus: row.rawStatus,
    status: mapEvidenceStatus(row.rawStatus)
  }));
  const remediationRows: RemediationSeedRow[] = REMEDIATION_SEED.map(row => ({
    id: row.id,
    rawStatus: row.rawStatus,
    status: mapRemediationStatus(row.rawStatus)
  }));
  const taskRows: TaskSeedRow[] = TASK_SEED.map(row => ({
    id: row.id,
    rawStatus: row.rawStatus,
    status: mapTaskStatus(row.rawStatus),
    title: row.title
  }));

  return {
    evidence: {
      source: 'demo/ext/workpaper-ext.ts#seedEvidences（semantic 纯 TS 只读镜像，13 条）',
      total: evidenceRows.length,
      ready: evidenceRows.filter(r => r.status === 'READY').length,
      partial: evidenceRows.filter(r => r.status === 'PARTIAL').length,
      missing: evidenceRows.filter(r => r.status === 'MISSING').length,
      rows: evidenceRows
    },
    remediation: {
      source: 'demo/ext/remediation-ext.ts#remediationState.issues（semantic 纯 TS 只读镜像，12 条）',
      total: remediationRows.length,
      open: remediationRows.filter(r => r.status !== 'CLOSED' && r.status !== 'VERIFIED').length,
      statusDist: countBy(remediationRows, r => r.status),
      rows: remediationRows
    },
    reports: {
      source: 'demo/ext/compliance-ops.ts#seedReports（complianceOpsState.reports，8 条）',
      total: REPORT_SEED.length,
      rows: REPORT_SEED
    },
    orgs: {
      source: 'demo/ext/grc-core-main.ts#seedOrgs（grcCoreMainState.orgs，11 个）',
      total: ORG_SEED.length,
      rows: ORG_SEED
    },
    regulations: {
      source: 'demo/ext/compliance-core.ts#seedLaws（complianceState.laws，10 条）',
      total: REGULATION_SEED.length,
      rows: REGULATION_SEED
    },
    tasks: {
      source: 'demo/ext/grc-core-ops.ts#seedTodos（grcCoreOpsState.todos，8 项）',
      total: taskRows.length,
      open: taskRows.filter(t => t.status !== 'DONE').length,
      statusDist: countBy(taskRows, t => t.status),
      rows: taskRows
    }
  };
}
