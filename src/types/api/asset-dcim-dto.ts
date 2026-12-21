/**
 * 依赖：无（纯类型）。
 * 被依赖：asset-dcim.ts（经 asset.ts 统一导出）、@/service/api/asset-dcim。
 * 约束：字段逐字对照后端 Dcim*SaveDTO record 与 DcimOperationDTOs；日期统一 string，数值 number。
 */
// 写参单独成文件，与出参 VO 分离，避免两处字段口径互相污染。

/* ------------------------------ 通用 SaveDTO ------------------------------ */

export interface DcimCategorySaveDTO {
  categoryCode?: string;
  categoryName?: string;
  uDefault?: number;
  powerDefaultKw?: number;
  remark?: string;
}
export interface DcimSpaceNodeSaveDTO {
  nodeName?: string;
  nodeType?: string;
  parentId?: string;
  rackId?: string;
  remark?: string;
}
export interface DcimDeviceExtSaveDTO {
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
export interface DcimLifecycleEventSaveDTO {
  deviceId?: string;
  fromStatus?: string;
  toStatus?: string;
  operator?: string;
  reason?: string;
  time?: string;
}
export interface DcimMaintContractSaveDTO {
  contractNo?: string;
  supplier?: string;
  startDate?: string;
  endDate?: string;
  deviceIds?: string;
  amount?: number;
  reminderDays?: number;
  status?: string;
}
export interface DcimRackCapSaveDTO {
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
export interface DcimMonitorPointSaveDTO {
  pointName?: string;
  type?: string;
  deviceId?: string;
  integrationSource?: string;
  threshold?: string;
  status?: string;
  value?: string;
  isDemo?: boolean;
}
export interface DcimAlertEventSaveDTO {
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
export interface DcimEnergyMetricSaveDTO {
  statDate?: string;
  rackId?: string;
  loadRate?: number;
  pue?: number;
  carbon?: number;
}
export interface DcimChangeOrderSaveDTO {
  changeNo?: string;
  type?: string;
  deviceId?: string;
  planTime?: string;
  status?: string;
  bpmnInstanceId?: string;
  approver?: string;
  riskLevel?: string;
}
export interface DcimOobTaskSaveDTO {
  taskNo?: string;
  deviceId?: string;
  command?: string;
  status?: string;
  operator?: string;
  gatewayStatus?: string;
  execResult?: string;
}
export interface DcimDutyRosterSaveDTO {
  dutyDate?: string;
  shift?: string;
  operator?: string;
  backupOperator?: string;
}
export interface DcimDataPermissionSaveDTO {
  role?: string;
  scope?: string;
  allowedLocations?: string;
  allowedTenants?: string;
}
export interface DcimDualControlSaveDTO {
  operation?: string;
  operator?: string;
  reviewer?: string;
  status?: string;
  riskLevel?: string;
  reviewRemark?: string;
}
export interface DcimVisitorBookingSaveDTO {
  visitorNo?: string;
  name?: string;
  company?: string;
  visitTime?: string;
  escort?: string;
  approvalStatus?: string;
  accessStatus?: string;
}
export interface DcimDiscoveryTaskSaveDTO {
  taskNo?: string;
  protocol?: string;
  targetRange?: string;
  interval?: number;
  status?: string;
  lastScan?: string;
}
export interface DcimDiscoveryDiffSaveDTO {
  taskId?: string;
  deviceId?: string;
  diffType?: string;
  detail?: string;
  confirmed?: boolean;
}
export interface DcimReportSaveDTO {
  reportType?: string;
  name?: string;
  generatedAt?: string;
  summary?: string;
}

/* ------------------------------ 业务动作 DTO ------------------------------ */

export interface DcimTransitionDTO {
  toStatus?: string;
  reason?: string;
}
export interface DcimAssignDTO {
  assignee?: string;
}
export interface DcimCloseDTO {
  closeRemark?: string;
}
export interface DcimSubmitDTO {
  bpmnInstanceId?: string;
}
export interface DcimExecuteDTO {
  execResult?: string;
}
export interface DcimReviewDTO {
  status?: string;
  reviewer?: string;
  reviewRemark?: string;
}
export interface DcimApproveDTO {
  approvalStatus?: string;
}
export interface DcimAccessDTO {
  accessStatus?: string;
}
export interface DcimDiffConfirmDTO {
  confirmed?: boolean;
}

/** 机房图纸保存入参；revision 用于乐观锁，后端按 drawingName upsert */
export interface DcimFloorplanSaveDTO {
  drawingName: string;
  siteName?: string;
  docJson: string;
  revision?: number;
}
