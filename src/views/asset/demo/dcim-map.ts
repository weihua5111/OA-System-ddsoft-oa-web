// DCIM 后台 VO → 演示层展示模型：后台态接口回填后由容器映射到本地 ref 行。
// 依赖：@/types/api/asset、./dcim-types、./dcim-map-shared。被依赖：dcim/index.vue。
// 约束：枚举原样透传、缺失数值给中性默认、字符串字段安全解析，不伪造业务数值。
import type {
  DcimAlertEventVO,
  DcimCategoryVO,
  DcimDeviceExtVO,
  DcimEnergyMetricVO,
  DcimLifecycleEventVO,
  DcimMaintContractVO,
  DcimMonitorPointVO,
  DcimRackCapVO,
  DcimSpaceNodeVO
} from '@/types/api/asset';
import type {
  AlertEvent,
  AlertLevel,
  AlertStatus,
  EnergyMetric,
  IdcCategory,
  IdcCategoryName,
  IdcCriticality,
  IdcDevice,
  IdcDeviceStatus,
  IdcSpaceNode,
  LifecycleEvent,
  MaintContract,
  MonitorPoint,
  MonitorPointType,
  RackDetail
} from './dcim-types';
import { bool, enumVal, num, rackViews, str, strList } from './dcim-map-shared';

export function mapCategory(vo: DcimCategoryVO): IdcCategory {
  return {
    id: str(vo.id),
    categoryCode: str(vo.categoryCode),
    categoryName: enumVal<IdcCategoryName>(vo.categoryName),
    uDefault: num(vo.uDefault),
    powerDefaultKw: num(vo.powerDefaultKw),
    remark: str(vo.remark)
  };
}

export function mapSpaceNode(vo: DcimSpaceNodeVO): IdcSpaceNode {
  return {
    id: str(vo.id),
    nodeName: str(vo.nodeName),
    nodeType: enumVal<IdcSpaceNode['nodeType']>(vo.nodeType),
    parentId: str(vo.parentId),
    rackId: str(vo.rackId),
    remark: str(vo.remark)
  };
}

export function mapDevice(vo: DcimDeviceExtVO): IdcDevice {
  return {
    id: str(vo.id),
    code: str(vo.code),
    name: str(vo.name),
    category: enumVal<IdcCategoryName>(vo.category),
    brand: str(vo.brand),
    model: str(vo.model),
    status: enumVal<IdcDeviceStatus>(vo.status),
    tenant: str(vo.owner),
    owner: str(vo.owner),
    location: str(vo.location),
    rackId: str(vo.rackId),
    uStart: num(vo.uStart),
    uCount: num(vo.uCount),
    powerKw: num(vo.powerKw),
    weightKg: num(vo.weightKg),
    warrantyEnd: str(vo.warrantyEnd),
    contractNo: str(vo.contractNo),
    supplier: str(vo.supplier),
    purchaseDate: str(vo.purchaseDate),
    labelNo: str(vo.labelNo),
    criticality: enumVal<IdcCriticality>(vo.criticality)
  };
}

export function mapLifecycle(vo: DcimLifecycleEventVO): LifecycleEvent {
  return {
    id: str(vo.id),
    deviceId: str(vo.deviceId),
    fromStatus: enumVal<IdcDeviceStatus>(vo.fromStatus),
    toStatus: enumVal<IdcDeviceStatus>(vo.toStatus),
    operator: str(vo.operator),
    reason: str(vo.reason),
    time: str(vo.time)
  };
}

export function mapMaint(vo: DcimMaintContractVO): MaintContract {
  return {
    id: str(vo.id),
    contractNo: str(vo.contractNo),
    supplier: str(vo.supplier),
    startDate: str(vo.startDate),
    endDate: str(vo.endDate),
    deviceIds: strList(vo.deviceIds),
    amount: num(vo.amount),
    reminderDays: num(vo.reminderDays),
    status: enumVal<MaintContract['status']>(vo.status)
  };
}

export function mapRackCap(vo: DcimRackCapVO): RackDetail {
  return {
    id: str(vo.id),
    rackCode: str(vo.rackCode),
    uTotal: num(vo.uTotal),
    uUsed: num(vo.uUsed),
    powerBudgetKw: num(vo.powerBudgetKw),
    powerUsedKw: num(vo.powerUsedKw),
    weightLimitKg: num(vo.weightLimitKg),
    weightUsedKg: num(vo.weightUsedKg),
    frontView: rackViews(vo.frontView),
    rearView: rackViews(vo.rearView)
  };
}

export function mapMonitorPoint(vo: DcimMonitorPointVO): MonitorPoint {
  return {
    id: str(vo.id),
    pointName: str(vo.pointName),
    type: enumVal<MonitorPointType>(vo.type),
    deviceId: str(vo.deviceId),
    integrationSource: '待接入采集器',
    threshold: str(vo.threshold),
    status: enumVal<MonitorPoint['status']>(vo.status),
    value: str(vo.value),
    isDemo: bool(vo.isDemo)
  };
}

export function mapAlert(vo: DcimAlertEventVO): AlertEvent {
  return {
    id: str(vo.id),
    alertNo: str(vo.alertNo),
    pointId: str(vo.pointId),
    level: enumVal<AlertLevel>(vo.level),
    message: str(vo.message),
    triggerTime: str(vo.triggerTime),
    status: enumVal<AlertStatus>(vo.status),
    assignee: str(vo.assignee),
    dedupKey: str(vo.dedupKey),
    suppressed: bool(vo.suppressed)
  };
}

export function mapEnergy(vo: DcimEnergyMetricVO): EnergyMetric {
  return {
    id: str(vo.id),
    date: str(vo.date),
    rackId: str(vo.rackId),
    loadRate: num(vo.loadRate),
    pue: num(vo.pue),
    carbon: num(vo.carbon)
  };
}

export * from './dcim-map-more';
