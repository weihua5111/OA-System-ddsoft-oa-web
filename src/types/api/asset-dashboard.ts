/**
 * 依赖：无（自包含）。
 * 被依赖：src/service/api/asset-dashboard.ts、src/views/asset/dashboard.vue。
 * 约束：字段与后端 AssetDashboardVO 一一对应；金额字段在无敏感权限时为 null，前端按「—」展示。
 */
export interface AssetDashboardKpi {
  assetTotal: number;
  fixedAssetCount: number;
  finalCount: number;
  activeCount: number;
  idleCount: number;
  longIdleCount: number;
  originalValue: number | null;
  netValue: number | null;
  accumulatedDepreciation: number | null;
  netValueRate: number | null;
  idleRate: number;
  idleValueRate: number | null;
}

export interface AssetStatusCount {
  status: string;
  count: number;
}

export interface AssetCategoryValue {
  categoryId: string;
  categoryName: string;
  assetCount: number;
  originalValue: number | null;
}

export interface AssetDepPeriodAmount {
  period: string;
  amount: number | null;
}

export interface AssetRepairTopItem {
  assetNo: string;
  assetName: string;
  repairCost: number | null;
  repairCount: number;
  downtimeHours: number;
  originalValue: number | null;
}

export interface AssetBillTodoItem {
  billNo: string;
  billType: string;
  title: string;
  applicantName: string;
  applyTime: string;
  expectedDate: string | null;
  approveStatus: string;
}

export interface AssetSpareShortageItem {
  partCode: string;
  partName: string;
  onHand: number;
  reserved: number;
  safetyStock: number;
}

export interface AssetInventoryBrief {
  doingTasks: number;
  pendingTasks: number;
  diffTotal: number;
}

export interface AssetEventItem {
  assetNo: string;
  eventType: string;
  eventTime: string;
  operatorName: string | null;
}

export interface AssetDashboardSummary {
  /** 数据截至时间（后端取数时刻），页面必须展示（R-KPI-002）。 */
  asOf: string;
  kpi: AssetDashboardKpi;
  statusDistribution: AssetStatusCount[];
  categoryValues: AssetCategoryValue[];
  depreciationTrend: AssetDepPeriodAmount[];
  repairTop: AssetRepairTopItem[];
  billInflightCount: number;
  billTodos: AssetBillTodoItem[];
  spareShortageCount: number;
  spareShortages: AssetSpareShortageItem[];
  inventory: AssetInventoryBrief;
  recentEvents: AssetEventItem[];
}
