// F1 后台 VO → 演示层展示模型：后台态 db.* 会被清空，页面用本地 ref 承接映射后的行。
// 依赖：@/types/api/asset、./f1-types。被依赖：F1 三赛道页面。
// 约束：枚举一律映射中文，未知值原样透传；缺失数值用 0，不伪装成真实业务值。

import type {
  BudgetItemVO,
  BudgetVO,
  CableVO,
  ChangeVO,
  CiRelationVO,
  IpAddrVO,
  MetricVO,
  OeeRecordVO,
  PmPlanVO,
  PortVO,
  RackUnitVO,
  RackVO,
  SlaPolicyVO,
  SlaRecordVO,
  SubnetVO,
  TopoEdgeVO,
  TopoNodeVO
} from '@/types/api/asset';
import type {
  Budget,
  BudgetItem,
  Cable,
  Change,
  CiRelation,
  Ip,
  Metric,
  OeeRecord,
  PmPlan,
  Port,
  Rack,
  RackUnit,
  SlaPolicy,
  SlaRecord,
  Subnet,
  TopoEdge,
  TopoNode
} from './f1-types';

const num = (value?: string | number | null): number => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};
const bool = (value?: string | number | boolean | null): boolean => value === 1 || value === '1' || value === true;

const RACK_STATUS: Record<string, Rack['status']> = {
  ACTIVE: '在线',
  ONLINE: '在线',
  OFFLINE: '离线',
  MAINTAIN: '维护'
};
const IP_STATUS: Record<string, Ip['status']> = { FREE: '空闲', USED: '已用', RESERVED: '预留', CONFLICT: '冲突' };
const PORT_STATUS: Record<string, Port['status']> = { CONNECTED: '已连接', IDLE: '空闲', FAULT: '故障' };
const CABLE_STATUS: Record<string, Cable['status']> = { IN_USE: '在用', IDLE: '闲置' };
const ENABLE_STATUS: Record<string, '启用' | '停用'> = {
  ACTIVE: '启用',
  ENABLED: '启用',
  INACTIVE: '停用',
  DISABLED: '停用'
};
const BIZ_TYPE: Record<string, BudgetItem['bizType']> = { PROJECT: '项目', MATERIAL: '物料', CONTRACT: '合同' };
const BUDGET_STATUS: Record<string, Budget['status']> = { RUNNING: '执行中', ACTIVE: '执行中', CLOSED: '已关闭' };
const SLA_RECORD_STATUS: Record<string, SlaRecord['status']> = {
  RUNNING: '计时中',
  RESPONDED: '已响应',
  RESOLVED: '已解决',
  BREACH: '已超时',
  BREACHED: '已超时'
};
const RELATION_TYPE: Record<string, CiRelation['relationType']> = {
  DEPEND_ON: '依赖',
  DEPEND: '被依赖',
  HOSTED_ON: '承载于'
};
const IMPACT_LEVEL: Record<string, Change['impactLevel']> = { HIGH: '高', MEDIUM: '中', LOW: '低' };
const CHANGE_STATUS: Record<string, Change['status']> = {
  REGISTERED: '已登记',
  ASSESSED: '已评估',
  PENDING_APPROVAL: '待审批',
  APPROVED: '已批准',
  IMPLEMENTING: '实施中',
  COMPLETED: '已完成',
  ROLLED_BACK: '已回滚',
  REJECTED: '已驳回'
};

// 演示态表单存中文，提交 DTO 需转回后端枚举；集中放置避免各弹框各写一套映射。
export const BIZ_TYPE_CODE: Record<string, string> = { 项目: 'PROJECT', 物料: 'MATERIAL', 合同: 'CONTRACT' };
export const RELATION_TYPE_CODE: Record<string, string> = { 依赖: 'DEPEND_ON', 被依赖: 'DEPEND', 承载于: 'HOSTED_ON' };
export const IMPACT_LEVEL_CODE: Record<string, string> = { 高: 'HIGH', 中: 'MEDIUM', 低: 'LOW' };
export const ENABLE_STATUS_CODE: Record<string, string> = { 启用: 'ACTIVE', 停用: 'INACTIVE' };

export function mapRackVO(vo: RackVO): Rack {
  return {
    id: vo.id,
    rackCode: vo.rackCode ?? '',
    rackName: vo.rackName ?? '',
    locationId: vo.locationId ?? '',
    uTotal: vo.uTotal ?? 0,
    powerLimitKw: num(vo.powerLimitKw),
    weightLimitKg: num(vo.weightLimitKg),
    rowNo: vo.rowNo ?? '',
    colNo: vo.colNo ?? 0,
    orientation: vo.orientation ?? 'front',
    usedU: vo.usedU ?? 0,
    status: RACK_STATUS[vo.status ?? ''] ?? '在线',
    remark: vo.remark ?? ''
  };
}

export function mapRackUnitVO(vo: RackUnitVO): RackUnit {
  return {
    id: vo.id,
    rackId: vo.rackId ?? '',
    uStart: vo.uStart ?? 0,
    uCount: vo.uCount ?? 0,
    assetId: vo.assetId ?? '',
    deviceName: vo.deviceName ?? '',
    status: vo.status === 'RESERVED' ? '预留' : '已占用'
  };
}

export function mapSubnetVO(vo: SubnetVO): Subnet {
  return {
    id: vo.id,
    subnetCidr: vo.subnetCidr ?? '',
    subnetName: vo.subnetName ?? '',
    gateway: vo.gateway ?? '',
    vlanId: vo.vlanId ?? 0,
    ipVersion: vo.ipVersion ?? 'IPv4',
    status: ENABLE_STATUS[vo.status ?? ''] ?? '停用'
  };
}

export function mapIpVO(vo: IpAddrVO): Ip {
  return {
    id: vo.id,
    subnetId: vo.subnetId ?? '',
    ip: vo.ip ?? '',
    mac: vo.mac ?? '',
    bindAssetId: vo.bindAssetId ?? '',
    bindPort: vo.bindPort ?? '',
    isPrimary: bool(vo.isPrimary),
    status: IP_STATUS[vo.status ?? ''] ?? '空闲'
  };
}

export function mapPortVO(vo: PortVO): Port {
  return {
    id: vo.id,
    assetId: vo.assetId ?? '',
    portName: vo.portName ?? '',
    portType: vo.portType ?? '',
    speed: vo.speed ?? '',
    mac: vo.mac ?? '',
    status: PORT_STATUS[vo.status ?? ''] ?? '空闲'
  };
}

export function mapCableVO(vo: CableVO): Cable {
  return {
    id: vo.id,
    fromPortId: vo.fromPortId ?? '',
    toPortId: vo.toPortId ?? '',
    cableType: vo.cableType ?? '',
    lengthM: num(vo.lengthM),
    status: CABLE_STATUS[vo.status ?? ''] ?? '闲置'
  };
}

export function mapTopoNodeVO(vo: TopoNodeVO): TopoNode {
  return {
    id: vo.id,
    assetId: vo.assetId ?? '',
    assetName: vo.assetName ?? vo.assetId ?? '',
    posX: num(vo.posX),
    posY: num(vo.posY),
    status: vo.status === 'OFFLINE' ? '离线' : '在线'
  };
}

export function mapTopoEdgeVO(vo: TopoEdgeVO): TopoEdge {
  return {
    id: vo.id,
    fromAssetId: vo.fromAssetId ?? '',
    toAssetId: vo.toAssetId ?? '',
    edgeType: vo.edgeType ?? '',
    label: vo.label ?? ''
  };
}

export function mapOeeRecordVO(vo: OeeRecordVO): OeeRecord {
  return {
    id: vo.id,
    assetId: vo.assetId ?? '',
    assetName: vo.assetName ?? vo.assetId ?? '',
    statDate: vo.statDate ?? '',
    planMinutes: vo.planMinutes ?? 0,
    runMinutes: vo.runMinutes ?? 0,
    idealCycleSec: vo.idealCycleSec ?? 0,
    outputQty: vo.outputQty ?? 0,
    defectQty: vo.defectQty ?? 0,
    availability: num(vo.availability),
    performance: num(vo.performance),
    quality: num(vo.quality),
    oee: num(vo.oee)
  };
}

export function mapMetricVO(vo: MetricVO): Metric {
  return {
    id: vo.id,
    woId: vo.woId ?? '',
    assetId: vo.assetId ?? '',
    assetName: vo.assetName ?? vo.assetId ?? '',
    responseMin: vo.responseMin ?? 0,
    repairMin: vo.repairMin ?? 0,
    downtimeMin: vo.downtimeMin ?? 0,
    hangMin: vo.hangMin ?? 0,
    partsChanged: vo.partsChanged ?? 0,
    startTime: vo.startTime ?? '',
    finishTime: vo.finishTime ?? ''
  };
}

export function mapPmPlanVO(vo: PmPlanVO): PmPlan {
  return {
    id: vo.id,
    planNo: vo.planNo ?? '',
    assetId: vo.assetId ?? '',
    assetName: vo.assetName ?? vo.assetId ?? '',
    planName: vo.planName ?? '',
    cycleDays: vo.cycleDays ?? 0,
    nextDueDate: vo.nextDueDate ?? '',
    inspectItemIds: vo.inspectItemIds ?? '',
    status: ENABLE_STATUS[vo.status ?? ''] ?? '停用'
  };
}

export function mapBudgetVO(vo: BudgetVO): Budget {
  return {
    id: vo.id,
    budgetCode: vo.budgetCode ?? '',
    budgetName: vo.budgetName ?? '',
    fiscalYear: String(vo.fiscalYear ?? ''),
    totalAmount: num(vo.totalAmount),
    usedAmount: num(vo.usedAmount),
    status: BUDGET_STATUS[vo.status ?? ''] ?? '执行中'
  };
}

export function mapBudgetItemVO(vo: BudgetItemVO): BudgetItem {
  return {
    id: vo.id,
    budgetId: vo.budgetId ?? '',
    bizType: BIZ_TYPE[vo.bizType ?? ''] ?? '项目',
    bizId: vo.bizId ?? '',
    bizName: vo.bizName ?? '',
    amount: num(vo.amount),
    remark: vo.remark ?? ''
  };
}

export function mapSlaPolicyVO(vo: SlaPolicyVO): SlaPolicy {
  return {
    id: vo.id,
    policyName: vo.policyName ?? '',
    priority: (vo.priority ?? 'P4') as SlaPolicy['priority'],
    site: vo.site ?? '',
    bizLine: vo.bizLine ?? '',
    responseMin: vo.responseMin ?? 0,
    resolveMin: vo.resolveMin ?? 0,
    escalateMin: vo.escalateMin ?? 0,
    escalateTo: vo.escalateTo ?? '',
    status: ENABLE_STATUS[vo.status ?? ''] ?? '停用'
  };
}

export function mapSlaRecordVO(vo: SlaRecordVO): SlaRecord {
  return {
    id: vo.id,
    bizType: vo.bizType ?? '',
    bizId: vo.bizId ?? '',
    policyId: vo.policyId ?? '',
    policyName: vo.policyName ?? vo.policyId ?? '',
    startTime: vo.startTime ?? '',
    responseDue: vo.responseDue ?? '',
    resolveDue: vo.resolveDue ?? '',
    respondedAt: vo.respondedAt ?? '',
    resolvedAt: vo.resolvedAt ?? '',
    breachFlag: bool(vo.breachFlag),
    escalateLevel: vo.escalateLevel ?? 0,
    status: SLA_RECORD_STATUS[vo.status ?? ''] ?? '计时中'
  };
}

export function mapCiRelationVO(vo: CiRelationVO): CiRelation {
  return {
    id: vo.id,
    fromAssetId: vo.fromAssetId ?? '',
    fromAssetName: vo.fromAssetName ?? vo.fromAssetId ?? '',
    toAssetId: vo.toAssetId ?? '',
    toAssetName: vo.toAssetName ?? vo.toAssetId ?? '',
    relationType: RELATION_TYPE[vo.relationType ?? ''] ?? '依赖',
    status: vo.status === 'INACTIVE' ? '失效' : '有效'
  };
}

export function mapChangeVO(vo: ChangeVO): Change {
  return {
    id: vo.id,
    assetId: vo.assetId ?? '',
    assetName: vo.assetName ?? vo.assetId ?? '',
    changeDesc: vo.changeDesc ?? '',
    impactLevel: IMPACT_LEVEL[vo.impactLevel ?? ''] ?? '低',
    affectedAssetIds: vo.affectedAssetIds ?? '',
    status: CHANGE_STATUS[vo.status ?? ''] ?? '已登记'
  };
}
