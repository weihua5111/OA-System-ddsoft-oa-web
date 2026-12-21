// F1 三赛道演示层类型（静态演示数据；后台态由 service 映射结果替换）。
// 依赖：无。被依赖：demo/f1 数据、demo/f1-map 映射、F1 三赛道页面。
// 约束：状态一律中文，比率统一 0~1（展示时再乘 100），与浅色 UI 规范一致。

/* ------------------------------ IDC 赛道 ------------------------------ */

export interface Rack {
  id: string;
  rackCode: string;
  rackName: string;
  locationId: string;
  uTotal: number;
  powerLimitKw: number;
  weightLimitKg?: number;
  rowNo?: string;
  colNo?: number;
  orientation?: string;
  usedU: number;
  status: '在线' | '离线' | '维护';
  remark: string;
}

export interface RackUnit {
  id: string;
  rackId: string;
  uStart: number;
  uCount: number;
  assetId: string;
  deviceName: string;
  status: '已占用' | '预留';
}

export interface Subnet {
  id: string;
  subnetCidr: string;
  subnetName: string;
  gateway: string;
  vlanId: number;
  ipVersion: string;
  status: '启用' | '停用';
}

export interface Ip {
  id: string;
  subnetId: string;
  ip: string;
  mac: string;
  bindAssetId: string;
  bindPort: string;
  isPrimary: boolean;
  status: '空闲' | '已用' | '预留' | '冲突';
}

export interface Port {
  id: string;
  assetId: string;
  portName: string;
  portType: string;
  speed: string;
  mac: string;
  status: '已连接' | '空闲' | '故障';
}

export interface Cable {
  id: string;
  fromPortId: string;
  toPortId: string;
  cableType: string;
  lengthM: number;
  status: '在用' | '闲置';
}

export interface TopoNode {
  id: string;
  assetId: string;
  assetName: string;
  posX: number;
  posY: number;
  status: '在线' | '离线';
}

export interface TopoEdge {
  id: string;
  fromAssetId: string;
  toAssetId: string;
  edgeType: string;
  label: string;
}

/* ------------------------------ 制造赛道 ------------------------------ */

export interface OeeRecord {
  id: string;
  assetId: string;
  assetName: string;
  statDate: string;
  planMinutes: number;
  runMinutes: number;
  idealCycleSec: number;
  outputQty: number;
  defectQty: number;
  availability: number;
  performance: number;
  quality: number;
  oee: number;
}

export interface Metric {
  id: string;
  woId: string;
  assetId: string;
  assetName: string;
  responseMin: number;
  repairMin: number;
  downtimeMin: number;
  hangMin: number;
  partsChanged: number;
  startTime: string;
  finishTime: string;
  /** 以下为演示态扩展的故障分类字段（后台 VO 无此字段时为空，页面按「未分类」展示，不推断） */
  faultType?: string;
  cause?: string;
  maintenanceType?: '故障维修' | '预防维修' | '改善维修';
  technician?: string;
}

export interface PmPlan {
  id: string;
  planNo: string;
  assetId: string;
  assetName: string;
  planName: string;
  cycleDays: number;
  nextDueDate: string;
  inspectItemIds: string;
  status: '启用' | '停用';
}

export interface Budget {
  id: string;
  budgetCode: string;
  budgetName: string;
  fiscalYear: string;
  totalAmount: number;
  usedAmount: number;
  status: '执行中' | '已关闭';
}

export interface BudgetItem {
  id: string;
  budgetId: string;
  bizType: '项目' | '物料' | '合同';
  bizId: string;
  bizName: string;
  amount: number;
  remark: string;
}

/* ------------------------------ ITSM 赛道 ------------------------------ */

export interface SlaPolicy {
  id: string;
  policyName: string;
  priority: 'P1' | 'P2' | 'P3' | 'P4';
  site: string;
  bizLine: string;
  responseMin: number;
  resolveMin: number;
  escalateMin: number;
  escalateTo: string;
  status: '启用' | '停用';
}

export interface SlaRecord {
  id: string;
  bizType: string;
  bizId: string;
  policyId: string;
  policyName: string;
  startTime: string;
  responseDue: string;
  resolveDue: string;
  respondedAt: string;
  resolvedAt: string;
  breachFlag: boolean;
  escalateLevel: number;
  status: '计时中' | '已响应' | '已解决' | '已超时';
}

export interface CiRelation {
  id: string;
  fromAssetId: string;
  fromAssetName: string;
  toAssetId: string;
  toAssetName: string;
  relationType: '依赖' | '被依赖' | '承载于';
  status: '有效' | '失效';
}

export type ChangeKind = '标准变更' | '普通变更' | '紧急变更';
export type ChangeStatus = '已登记' | '已评估' | '待审批' | '已批准' | '实施中' | '已完成' | '已回滚' | '已驳回';
export type CabStatus = '未提交' | '待审批' | '已批准' | '已驳回';

export interface Change {
  id: string;
  assetId: string;
  assetName: string;
  changeDesc: string;
  impactLevel: '高' | '中' | '低';
  affectedAssetIds: string;
  status: ChangeStatus;
  changeType?: ChangeKind;
  changeWindow?: string;
  riskLevel?: '高' | '中' | '低';
  implementPlan?: string;
  rollbackPlan?: string;
  cabStatus?: CabStatus;
  approver?: string;
  approvalNote?: string;
  approvedAt?: string;
  completedAt?: string;
}
