// DCIM 数据层类型：把 6 域页面共用的实体与状态口径收敛在一处，避免各页各写一套接口。
// 依赖：无。被依赖：demo/dcim-data、demo/dcim 桶文件、DCIM 各页面。
// 约束：状态用中文联合字面量便于页面统一着色；比率统一 0~1，展示时再乘 100。

export type IdcCategoryName =
  | '服务器'
  | '存储'
  | '交换机'
  | '防火墙'
  | 'UPS'
  | '配电柜'
  | '电池组'
  | '精密空调'
  | '机柜'
  | '动环传感器'
  | '光模块'
  | 'PDU';

export type IdcDeviceStatus = '采购中' | '入库' | '待上架' | '在架运行' | '维修中' | '闲置' | '调拨中' | '报废';

export type IdcCriticality = '核心' | '重要' | '一般';

export interface IdcCategory {
  id: string;
  categoryCode: string;
  categoryName: IdcCategoryName;
  uDefault: number;
  powerDefaultKw: number;
  remark: string;
}

export interface IdcSpaceNode {
  id: string;
  nodeName: string;
  nodeType: '机房' | '楼层' | '区域' | '机柜';
  parentId: string;
  rackId: string;
  remark: string;
}

export interface IdcDevice {
  id: string;
  code: string;
  name: string;
  category: IdcCategoryName;
  brand: string;
  model: string;
  status: IdcDeviceStatus;
  tenant: string;
  owner: string;
  location: string;
  rackId: string;
  uStart: number;
  uCount: number;
  powerKw: number;
  weightKg: number;
  warrantyEnd: string;
  contractNo: string;
  supplier: string;
  purchaseDate: string;
  labelNo: string;
  criticality: IdcCriticality;
}

export interface LifecycleEvent {
  id: string;
  deviceId: string;
  fromStatus: IdcDeviceStatus;
  toStatus: IdcDeviceStatus;
  operator: string;
  reason: string;
  time: string;
}

export interface MaintContract {
  id: string;
  contractNo: string;
  supplier: string;
  startDate: string;
  endDate: string;
  deviceIds: string[];
  amount: number;
  reminderDays: number;
  status: '执行中' | '即将到期' | '已到期' | '已终止';
}

export interface RackUnitView {
  u: number;
  deviceId: string;
  deviceName: string;
  status: '已占用' | '预留' | '空闲';
}

export interface RackDetail {
  id: string;
  rackCode: string;
  uTotal: number;
  uUsed: number;
  powerBudgetKw: number;
  powerUsedKw: number;
  weightLimitKg: number;
  weightUsedKg: number;
  frontView: RackUnitView[];
  rearView: RackUnitView[];
}

export type MonitorPointType = '温湿度' | '漏水' | '烟感' | '门禁' | 'UPS' | 'PDU电流' | '精密空调' | '电池组';

export interface MonitorPoint {
  id: string;
  pointName: string;
  type: MonitorPointType;
  deviceId: string;
  // 采集器未接入前固定为待接入，避免界面把演示值当成实时采集值。
  integrationSource: '待接入采集器';
  threshold: string;
  status: '正常' | '越限' | '待接入';
  value: string;
  isDemo: boolean;
}

export type AlertLevel = '严重' | '重要' | '一般';

export type AlertStatus = '触发' | '已确认' | '已派单' | '已关闭';

export interface AlertEvent {
  id: string;
  alertNo: string;
  pointId: string;
  level: AlertLevel;
  message: string;
  triggerTime: string;
  status: AlertStatus;
  assignee: string;
  dedupKey: string;
  suppressed: boolean;
}

export interface EnergyMetric {
  id: string;
  date: string;
  rackId: string;
  loadRate: number;
  pue: number;
  carbon: number;
}

export type ChangeType = '上架' | '下架' | '割接' | '迁移';

export type ChangeStatus = '草稿' | '审批中' | '已批准' | '已驳回' | '已完成';

export type RiskLevel = '高' | '中' | '低';

export interface ChangeOrder {
  id: string;
  changeNo: string;
  type: ChangeType;
  deviceId: string;
  planTime: string;
  status: ChangeStatus;
  bpmnInstanceId: string;
  approver: string;
  riskLevel: RiskLevel;
}

export type WorkOrderExtType = '报障' | '巡检' | '上架' | '下架' | '迁移' | '割接' | '变更' | '维修';

export type WorkOrderExtStatus = '待接单' | '处理中' | '待验收' | '已完成' | '已超时';

export interface WorkOrderExt {
  id: string;
  woNo: string;
  type: WorkOrderExtType;
  deviceId: string;
  status: WorkOrderExtStatus;
  slaDue: string;
  assignee: string;
  priority: 'P1' | 'P2' | 'P3' | 'P4';
}

export type OutOfBandStatus = '待执行' | '待接入网关' | '已完成';

export interface OutOfBandTask {
  id: string;
  taskNo: string;
  deviceId: string;
  command: '开机' | '重启' | '远程控制台' | '脚本';
  status: OutOfBandStatus;
  operator: string;
}

export interface DutyRoster {
  id: string;
  date: string;
  shift: '早' | '中' | '晚';
  operator: string;
  backupOperator: string;
}

export interface DataPermission {
  id: string;
  role: string;
  scope: '机房' | '客户';
  allowedLocations: string[];
  allowedTenants: string[];
}

export interface DualControl {
  id: string;
  operation: string;
  operator: string;
  reviewer: string;
  status: '待复核' | '已通过' | '已拒绝';
  riskLevel: RiskLevel;
}

export interface VisitorBooking {
  id: string;
  visitorNo: string;
  name: string;
  company: string;
  visitTime: string;
  escort: string;
  approvalStatus: '待审批' | '已批准' | '已拒绝';
  accessStatus: '待入场' | '已入场' | '已离场' | '待接入门禁';
}

export interface DiscoveryTask {
  id: string;
  taskNo: string;
  protocol: 'SNMP' | 'LLDP';
  targetRange: string;
  interval: number;
  status: '启用' | '停用' | '待接入采集器';
  lastScan: string;
}

export type DiscoveryDiffType = '新增' | '变更' | '离线';

export interface DiscoveryDiff {
  id: string;
  taskId: string;
  deviceId: string;
  diffType: DiscoveryDiffType;
  detail: string;
  confirmed: boolean;
}

export type DcimReportType =
  '资产盘点' | '维保到期' | '告警统计' | 'SLA 达成率' | '巡检完成率' | '容量预测' | '机房大屏';

export interface DcimReport {
  id: string;
  reportType: DcimReportType;
  name: string;
  generatedAt: string;
  summary: string;
}
