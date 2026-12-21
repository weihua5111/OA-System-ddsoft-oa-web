/**
 * 依赖：无（纯类型）。
 * 被依赖：@/types/api/asset（再导出）、@/service/api/asset-dcim、demo/dcim-map。
 * 约束：字段名逐字对照后端 Dcim*VO；可空字段设为可选，映射层用中性默认值兜底。
 */
// DCIM 出参 VO 单独成文件守住 asset.ts 行数上限；写参 DTO 在 asset-dcim-dto.ts，文末统一再导出。

/** 各 page 端点统一查询入参 */
export interface DcimQuery {
  pageNum?: number;
  pageSize?: number;
  keyword?: string;
  status?: string;
  refId?: string;
}

/** 设备品类字典 */
export interface DcimCategoryVO {
  id?: string;
  delFlag?: string;
  revision?: number;
  categoryCode?: string;
  categoryName?: string;
  uDefault?: number;
  powerDefaultKw?: number;
  remark?: string;
}

/** 四级空间节点 */
export interface DcimSpaceNodeVO {
  id?: string;
  delFlag?: string;
  revision?: number;
  nodeName?: string;
  nodeType?: string;
  parentId?: string;
  rackId?: string;
  remark?: string;
}

/** 设备扩展台账 */
export interface DcimDeviceExtVO {
  id?: string;
  delFlag?: string;
  revision?: number;
  assetId?: string;
  code?: string;
  name?: string;
  category?: string;
  categoryCode?: string;
  brand?: string;
  model?: string;
  serialNo?: string;
  mgmtIp?: string;
  bmcIp?: string;
  businessSystem?: string;
  department?: string;
  status?: string;
  owner?: string;
  location?: string;
  rackId?: string;
  uStart?: number;
  uCount?: number;
  powerKw?: number;
  weightKg?: number;
  warrantyEnd?: string;
  contractNo?: string;
  supplier?: string;
  purchaseDate?: string;
  labelNo?: string;
  criticality?: string;
  maintContractId?: string;
}

/** 生命周期状态留痕 */
export interface DcimLifecycleEventVO {
  id?: string;
  delFlag?: string;
  revision?: number;
  deviceId?: string;
  fromStatus?: string;
  toStatus?: string;
  operator?: string;
  reason?: string;
  time?: string;
}

/** 维保合同 */
export interface DcimMaintContractVO {
  id?: string;
  delFlag?: string;
  revision?: number;
  contractNo?: string;
  supplier?: string;
  startDate?: string;
  endDate?: string;
  deviceIds?: string;
  amount?: number;
  reminderDays?: number;
  status?: string;
}

/** 机柜承重与功耗预算 */
export interface DcimRackCapVO {
  id?: string;
  delFlag?: string;
  revision?: number;
  rackCode?: string;
  uTotal?: number;
  uUsed?: number;
  powerBudgetKw?: number;
  powerUsedKw?: number;
  weightLimitKg?: number;
  weightUsedKg?: number;
  frontView?: string;
  rearView?: string;
}

/** 动环监测点 */
export interface DcimMonitorPointVO {
  id?: string;
  delFlag?: string;
  revision?: number;
  pointName?: string;
  type?: string;
  deviceId?: string;
  integrationSource?: string;
  threshold?: string;
  status?: string;
  value?: string;
  isDemo?: boolean;
}

/** 告警闭环 */
export interface DcimAlertEventVO {
  id?: string;
  delFlag?: string;
  revision?: number;
  alertNo?: string;
  pointId?: string;
  level?: string;
  message?: string;
  triggerTime?: string;
  status?: string;
  assignee?: string;
  dedupKey?: string;
  suppressed?: boolean;
  confirmBy?: string;
  confirmTime?: string;
  closeRemark?: string;
  closeTime?: string;
}

/** 能效指标 */
export interface DcimEnergyMetricVO {
  id?: string;
  delFlag?: string;
  revision?: number;
  date?: string;
  rackId?: string;
  loadRate?: number;
  pue?: number;
  carbon?: number;
}

/** 变更单 */
export interface DcimChangeOrderVO {
  id?: string;
  delFlag?: string;
  revision?: number;
  changeNo?: string;
  type?: string;
  deviceId?: string;
  planTime?: string;
  status?: string;
  bpmnInstanceId?: string;
  approver?: string;
  riskLevel?: string;
}

/** 带外命令台账 */
export interface DcimOobTaskVO {
  id?: string;
  delFlag?: string;
  revision?: number;
  taskNo?: string;
  deviceId?: string;
  command?: string;
  status?: string;
  operator?: string;
  gatewayStatus?: string;
  execResult?: string;
}

/** 值班排班 */
export interface DcimDutyRosterVO {
  id?: string;
  delFlag?: string;
  revision?: number;
  date?: string;
  shift?: string;
  operator?: string;
  backupOperator?: string;
}

/** 数据权限范围 */
export interface DcimDataPermissionVO {
  id?: string;
  delFlag?: string;
  revision?: number;
  role?: string;
  scope?: string;
  allowedLocations?: string;
  allowedTenants?: string;
}

/** 双人复核 */
export interface DcimDualControlVO {
  id?: string;
  delFlag?: string;
  revision?: number;
  operation?: string;
  operator?: string;
  reviewer?: string;
  status?: string;
  riskLevel?: string;
  reviewRemark?: string;
}

/** 访客预约 */
export interface DcimVisitorBookingVO {
  id?: string;
  delFlag?: string;
  revision?: number;
  visitorNo?: string;
  name?: string;
  company?: string;
  visitTime?: string;
  escort?: string;
  approvalStatus?: string;
  accessStatus?: string;
}

/** 自动发现任务 */
export interface DcimDiscoveryTaskVO {
  id?: string;
  delFlag?: string;
  revision?: number;
  taskNo?: string;
  protocol?: string;
  targetRange?: string;
  interval?: number;
  status?: string;
  lastScan?: string;
}

/** 发现差异确认 */
export interface DcimDiscoveryDiffVO {
  id?: string;
  delFlag?: string;
  revision?: number;
  taskId?: string;
  deviceId?: string;
  diffType?: string;
  detail?: string;
  confirmed?: boolean;
}

/** 报表与大屏 */
export interface DcimReportVO {
  id?: string;
  delFlag?: string;
  revision?: number;
  reportType?: string;
  name?: string;
  generatedAt?: string;
  summary?: string;
}

/** 大屏汇总（report/summary 返回，不进 rows） */
export interface DcimSummaryVO {
  deviceCount?: number;
  alertOpenCount?: number;
  alertClosedCount?: number;
  rackCount?: number;
  monitorCount?: number;
  pue?: string;
}

/** 机房图纸文档；图元与图层以 JSON 字符串存 docJson */
export interface DcimFloorplanVO {
  id?: string;
  delFlag?: string;
  revision?: number;
  drawingName?: string;
  siteName?: string;
  docJson?: string;
}

/** 动环网关协议适配器契约 */
export interface DcimGatewayAdapterVO {
  code: string;
  name: string;
  device: string;
  mode: string;
  state: string;
}

/** 北向测点上报结果 */
export interface DcimGatewayReportVO {
  pointId: number;
  pointName: string;
  source: string;
  result: string;
}

export * from './asset-dcim-dto';
