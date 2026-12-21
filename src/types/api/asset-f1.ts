/**
 * 依赖：无。
 * 被依赖：@/service/api/asset-f1（经 asset.ts 统一导出）、F1 三赛道页面与演示映射。
 * 约束：字段逐字对照 F1 规格契约的表结构；id 统一 string；金额/比率由后端 BigDecimal 返回，
 *       前端只做展示转换，不与演示层类型复用。
 */
// F1 三赛道 VO/DTO 单独成文件，守住单文件行数上限；调用方仍只从 asset.ts 导入。

/* ------------------------------ IDC 赛道 ------------------------------ */

export interface RackVO {
  id: string;
  rackCode?: string;
  rackName?: string;
  locationId?: string;
  uTotal?: number;
  powerLimitKw?: number;
  weightLimitKg?: number;
  rowNo?: string;
  colNo?: number;
  orientation?: string;
  usedU?: number;
  status?: string;
  remark?: string;
}
export interface RackSaveDTO {
  rackCode: string;
  rackName: string;
  locationId?: string;
  uTotal: number;
  powerLimitKw?: number;
  weightLimitKg?: number;
  rowNo?: string;
  colNo?: number;
  orientation?: string;
  status?: string;
  remark?: string;
}
export interface RackUnitVO {
  id: string;
  rackId?: string;
  uStart?: number;
  uCount?: number;
  assetId?: string;
  deviceName?: string;
  status?: string;
}
export interface RackUnitSaveDTO {
  rackId: string;
  uStart: number;
  uCount: number;
  assetId: string;
  deviceName?: string;
}
export interface SubnetVO {
  id: string;
  subnetCidr?: string;
  subnetName?: string;
  gateway?: string;
  vlanId?: number;
  ipVersion?: string;
  status?: string;
}
export interface SubnetSaveDTO {
  subnetCidr: string;
  subnetName: string;
  gateway?: string;
  vlanId?: number;
  ipVersion?: string;
}
export interface IpAddrVO {
  id: string;
  subnetId?: string;
  ip?: string;
  mac?: string;
  bindAssetId?: string;
  bindPort?: string;
  isPrimary?: number | boolean;
  status?: string;
}
export interface IpAddrSaveDTO {
  subnetId: string;
  ip: string;
  mac?: string;
  bindAssetId?: string;
  bindPort?: string;
  isPrimary?: number | boolean;
}
export interface PortVO {
  id: string;
  assetId?: string;
  portName?: string;
  portType?: string;
  speed?: string;
  mac?: string;
  status?: string;
}
export interface PortSaveDTO {
  assetId: string;
  portName: string;
  portType: string;
  speed?: string;
  mac?: string;
}
export interface CableVO {
  id: string;
  fromPortId?: string;
  toPortId?: string;
  cableType?: string;
  lengthM?: number;
  status?: string;
}
export interface CableSaveDTO {
  fromPortId: string;
  toPortId: string;
  cableType: string;
  lengthM?: number;
}
export interface TopoNodeVO {
  id: string;
  assetId?: string;
  assetName?: string;
  posX?: number;
  posY?: number;
  status?: string;
}
export interface TopoNodeSaveDTO {
  id?: string;
  assetId: string;
  posX: number;
  posY: number;
}
export interface TopoEdgeVO {
  id: string;
  fromAssetId?: string;
  toAssetId?: string;
  edgeType?: string;
  label?: string;
}
export interface TopoEdgeSaveDTO {
  fromAssetId: string;
  toAssetId: string;
  edgeType?: string;
  label?: string;
}
export interface TopoDataVO {
  nodes: TopoNodeVO[];
  edges: TopoEdgeVO[];
}
export interface IdcQuery {
  pageNum?: number;
  pageSize?: number;
  keyword?: string;
  status?: string;
  rackId?: string;
  subnetId?: string;
}

/* ------------------------------ 制造赛道 ------------------------------ */

export interface OeeRecordVO {
  id: string;
  assetId?: string;
  assetName?: string;
  statDate?: string;
  planMinutes?: number;
  runMinutes?: number;
  idealCycleSec?: number;
  outputQty?: number;
  defectQty?: number;
  availability?: string | number;
  performance?: string | number;
  quality?: string | number;
  oee?: string | number;
}
export interface OeeRecordSaveDTO {
  assetId: string;
  statDate: string;
  planMinutes: number;
  runMinutes: number;
  idealCycleSec: number;
  outputQty: number;
  defectQty: number;
}
export interface OeeSummaryVO {
  assetId?: string;
  assetName?: string;
  statDate?: string;
  planMinutes?: number;
  runMinutes?: number;
  outputQty?: number;
  availability?: string | number;
  performance?: string | number;
  quality?: string | number;
  oee?: string | number;
}
export interface MetricVO {
  id: string;
  woId?: string;
  assetId?: string;
  assetName?: string;
  responseMin?: number;
  repairMin?: number;
  downtimeMin?: number;
  hangMin?: number;
  partsChanged?: number;
  startTime?: string;
  finishTime?: string;
}
export interface MetricSaveDTO {
  woId: string;
  assetId: string;
  responseMin?: number;
  repairMin?: number;
  downtimeMin?: number;
  hangMin?: number;
  partsChanged?: number;
  startTime?: string;
  finishTime?: string;
}
export interface ReliabilityVO {
  assetId?: string;
  assetName?: string;
  mtbf?: string | number;
  mttr?: string | number;
  availability?: string | number;
}
export interface PmPlanVO {
  id: string;
  planNo?: string;
  assetId?: string;
  assetName?: string;
  planName?: string;
  cycleDays?: number;
  nextDueDate?: string;
  inspectItemIds?: string;
  status?: string;
}
export interface PmPlanSaveDTO {
  assetId: string;
  planName: string;
  cycleDays: number;
  nextDueDate?: string;
  inspectItemIds?: string;
}
export interface BudgetVO {
  id: string;
  budgetCode?: string;
  budgetName?: string;
  fiscalYear?: string | number;
  totalAmount?: string | number;
  usedAmount?: string | number;
  status?: string;
}
export interface BudgetSaveDTO {
  budgetCode: string;
  budgetName: string;
  fiscalYear: string | number;
  totalAmount: string | number;
}
export interface BudgetItemVO {
  id: string;
  budgetId?: string;
  bizType?: string;
  bizId?: string;
  bizName?: string;
  amount?: string | number;
  remark?: string;
}
export interface BudgetItemSaveDTO {
  budgetId: string;
  bizType: string;
  bizId: string;
  bizName: string;
  amount: string | number;
  remark?: string;
}
export interface MfgQuery {
  pageNum?: number;
  pageSize?: number;
  keyword?: string;
  status?: string;
  assetId?: string;
  statDate?: string;
  fiscalYear?: string | number;
}

/* ------------------------------ ITSM 赛道 ------------------------------ */

export interface SlaPolicyVO {
  id: string;
  policyName?: string;
  priority?: string;
  site?: string;
  bizLine?: string;
  responseMin?: number;
  resolveMin?: number;
  escalateMin?: number;
  escalateTo?: string;
  status?: string;
}
export interface SlaPolicySaveDTO {
  policyName: string;
  priority: string;
  site?: string;
  bizLine?: string;
  responseMin: number;
  resolveMin: number;
  escalateMin?: number;
  escalateTo?: string;
}
export interface SlaRecordVO {
  id: string;
  bizType?: string;
  bizId?: string;
  policyId?: string;
  policyName?: string;
  startTime?: string;
  responseDue?: string;
  resolveDue?: string;
  respondedAt?: string;
  resolvedAt?: string;
  breachFlag?: number | boolean;
  escalateLevel?: number;
  status?: string;
}
export interface SlaRecordSaveDTO {
  bizType: string;
  bizId: string;
  policyId: string;
}
export interface CiRelationVO {
  id: string;
  fromAssetId?: string;
  fromAssetName?: string;
  toAssetId?: string;
  toAssetName?: string;
  relationType?: string;
  status?: string;
}
export interface CiRelationSaveDTO {
  fromAssetId: string;
  toAssetId: string;
  relationType: string;
}
export interface ChangeVO {
  id: string;
  assetId?: string;
  assetName?: string;
  changeDesc?: string;
  impactLevel?: string;
  affectedAssetIds?: string;
  status?: string;
}
export interface ChangeSaveDTO {
  assetId: string;
  changeDesc: string;
  impactLevel?: string;
}
export interface ImpactAssetVO {
  assetId: string;
  assetName?: string;
  relationType?: string;
}
export interface ImpactLevelVO {
  level: number;
  assets: ImpactAssetVO[];
}
export interface ImpactVO {
  rootAssetId?: string;
  levels: ImpactLevelVO[];
}
// 20261220-chenweihua：/asset/itsm/sla/alerts 后端实际返回 ItsSlaRecordVO，字段与 SlaRecordVO 一致；
// 原先的 deadline/kind/level 是臆造字段，会让预警面板整列显示「—」，此处改为对齐后端出参。
export type SlaAlertVO = SlaRecordVO;
export interface ItsQuery {
  pageNum?: number;
  pageSize?: number;
  keyword?: string;
  status?: string;
  priority?: string;
  relationType?: string;
}
