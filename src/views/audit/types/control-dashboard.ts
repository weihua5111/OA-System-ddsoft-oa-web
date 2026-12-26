/**
 * 20261225-chenweihua：内控看板（FE-W01-10）前端类型定义。
 * 与后端 BE-W01-12 及 w1-control-dashboard.md 契约字段一一对齐；演示内存库与后台接口共用同一套形状。
 */

// ---------------- 总览卡片（overview） ----------------

/** 风险概览分组 */
export interface OverviewRisk {
  totalRisks: number;
  assessedRisks: number;
  criticalRisks: number;
  highRisks: number;
  assessRecords: number;
}

/** 控制概览分组 */
export interface OverviewControl {
  totalControls: number;
  keyControls: number;
  testedControls: number;
  effectiveControls: number;
  testCoverageRate: number;
  testPassRate: number;
}

/** RCM 矩阵分组 */
export interface OverviewRcm {
  totalRcm: number;
  publishedRcm: number;
  latestVersion: number | null;
}

/** 缺陷概览分组 */
export interface OverviewDeficiency {
  totalDeficiencies: number;
  majorDeficiencies: number;
  importantDeficiencies: number;
  generalDeficiencies: number;
  rectifyingDeficiencies: number;
  closedDeficiencies: number;
  rectifyRate: number;
  overdueDeficiencies: number;
}

/** CSA 自评价分组 */
export interface OverviewCsa {
  schemeCount: number;
  taskTotal: number;
  taskDone: number;
  doneRate: number;
}

/** SoD 冲突分组 */
export interface OverviewSod {
  totalConflicts: number;
  openConflicts: number;
  waivedConflicts: number;
  resolvedConflicts: number;
}

/** 认证符合性分组 */
export interface OverviewCert {
  compliantControls: number;
  certEntries: number;
  certRate: number;
  certBaseControls: number;
}

/** 外审发现分组 */
export interface OverviewExternal {
  totalFindings: number;
  openFindings: number;
}

/** 总览汇总（GET /overview data） */
export interface Overview {
  risk: OverviewRisk;
  control: OverviewControl;
  rcm: OverviewRcm;
  deficiency: OverviewDeficiency;
  csa: OverviewCsa;
  sod: OverviewSod;
  cert: OverviewCert;
  external: OverviewExternal;
}

// ---------------- 风险热力图（heatmap） ----------------

/** 热力图单格（可能性 × 影响） */
export interface HeatmapCell {
  likelihood: number;
  impact: number;
  cnt: number;
}

/** 热力图视图（GET /heatmap data） */
export interface HeatmapView {
  type: string;
  scale: number;
  cells: HeatmapCell[];
}

// ---------------- 控制覆盖率（coverage） ----------------

/** 按风险维度的覆盖率分组 */
export interface CoverageGroup {
  dimension: string;
  totalRisks: number;
  coveredRisks: number;
  uncoveredRisks: number;
  coverageRate: number;
}

/** 未覆盖风险条目（封顶 50 条） */
export interface UncoveredRisk {
  id: string;
  code: string;
  name: string;
  riskLevel: string;
  dimension: string;
}

/** 控制覆盖率视图（GET /coverage data） */
export interface CoverageView {
  totalRisks: number;
  coveredRisks: number;
  uncoveredRiskCount: number;
  coverageRate: number;
  groups: CoverageGroup[];
  uncoveredRiskList: UncoveredRisk[];
}

// ---------------- 缺陷分布（deficiency） ----------------

/** 通用枚举/分组计数项 */
export interface NameValue {
  code: string;
  label: string;
  value: number;
}

/** 缺陷分布视图（GET /deficiency data） */
export interface DeficiencyView {
  total: number;
  major: number;
  important: number;
  general: number;
  closed: number;
  rectifyRate: number;
  overdue: number;
  byLevel: NameValue[];
  bySource: NameValue[];
  byOrg: NameValue[];
  byStatus: NameValue[];
}

// ---------------- 趋势（trend） ----------------

/** 趋势单月点位 */
export interface TrendPoint {
  period: string;
  riskAssess: number;
  controlTest: number;
  deficiencyNew: number;
  deficiencyClosed: number;
  csaDone: number;
}

/** 趋势视图（GET /trend data） */
export interface TrendView {
  months: number;
  points: TrendPoint[];
}

// ---------------- 整页聚合 ----------------

/** 演示数据集整包结构（{ overview, heatmap, coverage, deficiency, trend }） */
export interface ControlDashboardView {
  overview: Overview;
  heatmap: HeatmapView;
  coverage: CoverageView;
  deficiency: DeficiencyView;
  trend: TrendView;
}

/** 热力图口径类型：固有风险 / 剩余风险 */
export type HeatmapType = 'inherent' | 'residual';
