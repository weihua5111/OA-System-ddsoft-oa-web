/**
 * 20261225-chenweihua：内控看板（FE-W01-10）唯一数据出口。
 * 演示态走 ../demo/control-dashboard 内存库；后台态走 /audit/v1/control/dashboard/**（解包与数值归一化在 ../http-client，两态返回形状一致）。
 * 接口路径 / 方法 / 入参严格按 w1-control-dashboard.md 契约：GET overview / heatmap / coverage / deficiency / trend，POST refresh。
 */
import { AUDIT_BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/control-dashboard';
import type {
  CoverageView,
  DeficiencyView,
  HeatmapType,
  HeatmapView,
  Overview,
  TrendView
} from '../types/control-dashboard';

// 20261225-chenweihua：本域数值字段字符串→数字归一化（后端 Jackson 把 Integer/Long 序列化为字符串；契约第 7 节全量字段）
registerNumericKeys([
  // overview.risk
  'totalRisks',
  'assessedRisks',
  'criticalRisks',
  'highRisks',
  'assessRecords',
  // overview.control
  'totalControls',
  'keyControls',
  'testedControls',
  'effectiveControls',
  'testCoverageRate',
  'testPassRate',
  // overview.rcm
  'totalRcm',
  'publishedRcm',
  'latestVersion',
  // overview.deficiency
  'totalDeficiencies',
  'majorDeficiencies',
  'importantDeficiencies',
  'generalDeficiencies',
  'rectifyingDeficiencies',
  'closedDeficiencies',
  'rectifyRate',
  'overdueDeficiencies',
  // overview.csa
  'schemeCount',
  'taskTotal',
  'taskDone',
  'doneRate',
  // overview.sod
  'totalConflicts',
  'openConflicts',
  'waivedConflicts',
  'resolvedConflicts',
  // overview.cert
  'compliantControls',
  'certEntries',
  'certRate',
  'certBaseControls',
  // overview.external
  'totalFindings',
  'openFindings',
  // heatmap
  'likelihood',
  'impact',
  'cnt',
  // coverage
  'coveredRisks',
  'uncoveredRiskCount',
  'uncoveredRisks',
  'coverageRate',
  // deficiency
  'total',
  'major',
  'important',
  'general',
  'closed',
  'overdue',
  'value',
  // trend
  'months',
  'riskAssess',
  'controlTest',
  'deficiencyNew',
  'deficiencyClosed',
  'csaDone'
]);

export const controlDashboardApi = {
  /** GET /overview 总览汇总卡片 */
  overview: (): Promise<Overview> =>
    via(
      () => demo.overview(),
      () => http<Overview>({ url: `${AUDIT_BASE}/control/dashboard/overview`, method: 'get' })
    ),

  /** GET /heatmap 风险 5×5 热力图（type=inherent 固有 / residual 剩余） */
  heatmap: (type: HeatmapType = 'inherent'): Promise<HeatmapView> =>
    via(
      () => demo.heatmap(type),
      () => http<HeatmapView>({ url: `${AUDIT_BASE}/control/dashboard/heatmap`, method: 'get', params: { type } })
    ),

  /** GET /coverage 控制覆盖率与未覆盖风险清单 */
  coverage: (): Promise<CoverageView> =>
    via(
      () => demo.coverage(),
      () => http<CoverageView>({ url: `${AUDIT_BASE}/control/dashboard/coverage`, method: 'get' })
    ),

  /** GET /deficiency 缺陷分布（等级 / 来源 / 单位 / 状态） */
  deficiency: (): Promise<DeficiencyView> =>
    via(
      () => demo.deficiency(),
      () => http<DeficiencyView>({ url: `${AUDIT_BASE}/control/dashboard/deficiency`, method: 'get' })
    ),

  /** GET /trend 近 N 个月趋势（months ≤0 取 12，上限 36） */
  trend: (months = 12): Promise<TrendView> =>
    via(
      () => demo.trend(months),
      () => http<TrendView>({ url: `${AUDIT_BASE}/control/dashboard/trend`, method: 'get', params: { months } })
    ),

  /** POST /refresh 刷新 / 预热（仅写操作留痕，不改业务数据；返回本次概览快照） */
  refresh: (): Promise<Overview> =>
    via(
      () => demo.refresh(),
      () => http<Overview>({ url: `${AUDIT_BASE}/control/dashboard/refresh`, method: 'post' })
    )
};

export default controlDashboardApi;
