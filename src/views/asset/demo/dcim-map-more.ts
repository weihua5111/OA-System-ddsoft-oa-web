// DCIM 运维/安全/报表域 VO → 演示层展示模型，承接 dcim-map.ts 的行数拆分。
// 依赖：@/types/api/asset、./dcim-types、./dcim-map-shared。被依赖：./dcim-map（再导出）。
// 约束：枚举原样透传、缺失数值给中性默认、字符串多值字段安全解析，不伪造业务数值。
import type {
  DcimChangeOrderVO,
  DcimDataPermissionVO,
  DcimDiscoveryDiffVO,
  DcimDiscoveryTaskVO,
  DcimDualControlVO,
  DcimDutyRosterVO,
  DcimOobTaskVO,
  DcimReportVO,
  DcimVisitorBookingVO
} from '@/types/api/asset';
import type {
  ChangeOrder,
  ChangeStatus,
  ChangeType,
  DataPermission,
  DcimReport,
  DcimReportType,
  DiscoveryDiff,
  DiscoveryDiffType,
  DiscoveryTask,
  DualControl,
  DutyRoster,
  OutOfBandStatus,
  OutOfBandTask,
  RiskLevel,
  VisitorBooking
} from './dcim-types';
import { bool, enumVal, num, str, strList } from './dcim-map-shared';

export function mapChangeOrder(vo: DcimChangeOrderVO): ChangeOrder {
  return {
    id: str(vo.id),
    changeNo: str(vo.changeNo),
    type: enumVal<ChangeType>(vo.type),
    deviceId: str(vo.deviceId),
    planTime: str(vo.planTime),
    status: enumVal<ChangeStatus>(vo.status),
    bpmnInstanceId: str(vo.bpmnInstanceId),
    approver: str(vo.approver),
    riskLevel: enumVal<RiskLevel>(vo.riskLevel)
  };
}

export function mapOob(vo: DcimOobTaskVO): OutOfBandTask {
  return {
    id: str(vo.id),
    taskNo: str(vo.taskNo),
    deviceId: str(vo.deviceId),
    command: enumVal<OutOfBandTask['command']>(vo.command),
    status: enumVal<OutOfBandStatus>(vo.status),
    operator: str(vo.operator)
  };
}

export function mapDuty(vo: DcimDutyRosterVO): DutyRoster {
  return {
    id: str(vo.id),
    date: str(vo.date),
    shift: enumVal<DutyRoster['shift']>(vo.shift),
    operator: str(vo.operator),
    backupOperator: str(vo.backupOperator)
  };
}

export function mapPermission(vo: DcimDataPermissionVO): DataPermission {
  return {
    id: str(vo.id),
    role: str(vo.role),
    scope: enumVal<DataPermission['scope']>(vo.scope),
    allowedLocations: strList(vo.allowedLocations),
    allowedTenants: strList(vo.allowedTenants)
  };
}

export function mapDual(vo: DcimDualControlVO): DualControl {
  return {
    id: str(vo.id),
    operation: str(vo.operation),
    operator: str(vo.operator),
    reviewer: str(vo.reviewer),
    status: enumVal<DualControl['status']>(vo.status),
    riskLevel: enumVal<RiskLevel>(vo.riskLevel)
  };
}

export function mapVisitor(vo: DcimVisitorBookingVO): VisitorBooking {
  return {
    id: str(vo.id),
    visitorNo: str(vo.visitorNo),
    name: str(vo.name),
    company: str(vo.company),
    visitTime: str(vo.visitTime),
    escort: str(vo.escort),
    approvalStatus: enumVal<VisitorBooking['approvalStatus']>(vo.approvalStatus),
    accessStatus: enumVal<VisitorBooking['accessStatus']>(vo.accessStatus)
  };
}

export function mapDiscovery(vo: DcimDiscoveryTaskVO): DiscoveryTask {
  return {
    id: str(vo.id),
    taskNo: str(vo.taskNo),
    protocol: enumVal<DiscoveryTask['protocol']>(vo.protocol),
    targetRange: str(vo.targetRange),
    interval: num(vo.interval),
    status: enumVal<DiscoveryTask['status']>(vo.status),
    lastScan: str(vo.lastScan)
  };
}

export function mapDiff(vo: DcimDiscoveryDiffVO): DiscoveryDiff {
  return {
    id: str(vo.id),
    taskId: str(vo.taskId),
    deviceId: str(vo.deviceId),
    diffType: enumVal<DiscoveryDiffType>(vo.diffType),
    detail: str(vo.detail),
    confirmed: bool(vo.confirmed)
  };
}

export function mapReport(vo: DcimReportVO): DcimReport {
  return {
    id: str(vo.id),
    reportType: enumVal<DcimReportType>(vo.reportType),
    name: str(vo.name),
    generatedAt: str(vo.generatedAt),
    summary: str(vo.summary)
  };
}
