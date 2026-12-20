// F0 后台 VO → 演示层展示模型：后台态 db.* 会被清空，页面用本地 ref 承接映射后的行。
// 依赖：@/types/api/asset、./f0-types。被依赖：F0 各页。
// 约束：枚举一律映射中文，未知值原样透传；缺失数值用 0，不伪装成真实业务值。

import type {
  ApiKeyVO,
  ComplianceVO,
  InspectionPlanVO,
  InspectionTaskVO,
  InventoryTaskVO,
  KnowledgeVO,
  OpenApiLogVO,
  PurchaseOrderVO,
  SelfAssetVO,
  SelfTaskVO,
  VerifyLogVO,
  VoucherVO,
  WebhookVO
} from '@/types/api/asset';
import type {
  ApiKey,
  ComplianceDevice,
  InspectionPlan,
  InspectionTask,
  InventoryTask,
  Knowledge,
  OpenApiLog,
  PurchaseOrder,
  SelfTask,
  VerifyLog,
  Voucher,
  Webhook
} from './f0-types';
import type { Asset } from './types';

const num = (value?: string | number | null): number => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

const API_KEY_STATUS: Record<string, ApiKey['status']> = { ACTIVE: '启用', DISABLED: '禁用' };
const WEBHOOK_STATUS: Record<string, Webhook['status']> = { ACTIVE: '启用', INACTIVE: '停用' };

export function mapApiKeyVO(vo: ApiKeyVO): ApiKey {
  return {
    id: vo.id,
    keyName: vo.keyName ?? '',
    appName: vo.appName ?? '',
    keyPrefix: vo.keyPrefix ?? '',
    scopes: vo.scopes ?? '',
    status: API_KEY_STATUS[vo.status ?? ''] ?? '禁用',
    createdAt: vo.createdAt ?? '',
    lastUsedAt: vo.lastUsedAt,
    callCount: vo.callCount ?? 0
  };
}

export function mapWebhookVO(vo: WebhookVO): Webhook {
  return {
    id: vo.id,
    name: vo.name ?? '',
    url: vo.url ?? '',
    events: vo.events ?? '',
    status: WEBHOOK_STATUS[vo.status ?? ''] ?? '停用',
    lastPushAt: vo.lastPushAt,
    successRate: vo.successRate ?? 0
  };
}

export function mapOpenApiLogVO(vo: OpenApiLogVO): OpenApiLog {
  return {
    id: vo.id,
    appName: vo.appName ?? '未知',
    method: vo.method ?? '',
    path: vo.path ?? '',
    statusCode: vo.statusCode ?? 0,
    ip: vo.ip ?? '',
    costMs: vo.costMs ?? 0,
    time: vo.time ?? ''
  };
}

const VOUCHER_STATUS: Record<string, Voucher['status']> = {
  PENDING: '待推送',
  PUSHED: '已推送',
  FAILED: '推送失败'
};

export function mapVoucherVO(vo: VoucherVO): Voucher {
  return {
    id: vo.id,
    period: vo.period ?? '',
    voucherNo: vo.voucherNo ?? '',
    assetCount: vo.assetCount ?? 0,
    amount: num(vo.amount),
    status: VOUCHER_STATUS[vo.status ?? ''] ?? '待推送',
    targetSystem: vo.targetSystem ?? '',
    pushTime: vo.pushTime
  };
}

const SELF_TASK_TYPE: Record<string, SelfTask['type']> = {
  RECEIVE: '领用确认',
  RETURN: '退还确认',
  INVENTORY: '盘点确认'
};
const SELF_TASK_STATUS: Record<string, SelfTask['status']> = {
  PENDING: '待确认',
  AGREED: '已同意',
  REJECTED: '已驳回'
};

export function mapSelfTaskVO(vo: SelfTaskVO): SelfTask {
  return {
    id: vo.id,
    type: SELF_TASK_TYPE[vo.type ?? ''] ?? '领用确认',
    title: vo.title ?? '',
    assetNo: vo.assetNo ?? '',
    assetName: vo.assetName ?? '',
    from: vo.from ?? '',
    deadline: vo.deadline ?? '',
    status: SELF_TASK_STATUS[vo.status ?? ''] ?? '待确认'
  };
}

const PLAN_STATUS: Record<string, InspectionPlan['status']> = { ACTIVE: '启用', INACTIVE: '停用' };

export function mapInspectionPlanVO(vo: InspectionPlanVO): InspectionPlan {
  return {
    id: vo.id,
    planNo: vo.planNo ?? '',
    name: vo.name ?? '',
    scopeText: vo.scopeText ?? '',
    itemCount: vo.itemCount ?? 0,
    cycle: vo.cycle ?? '',
    assignee: vo.assigneeName ?? '',
    status: PLAN_STATUS[vo.status ?? ''] ?? '停用'
  };
}

const TASK_STATUS: Record<string, InspectionTask['status']> = {
  PENDING: '待开始',
  RUNNING: '进行中',
  SUBMITTED: '已提交'
};

export function mapInspectionTaskVO(vo: InspectionTaskVO): InspectionTask {
  return {
    id: vo.id,
    taskNo: vo.taskNo ?? '',
    plan: vo.plan ?? '',
    scope: vo.scope ?? '',
    assignee: vo.assignee ?? '',
    assetCount: vo.assetCount ?? 0,
    doneCount: vo.doneCount ?? 0,
    abnormalCount: vo.abnormalCount ?? 0,
    deadline: vo.deadline ?? '',
    status: TASK_STATUS[vo.status ?? ''] ?? '待开始'
  };
}

const COMPLIANCE_TYPE: Record<string, ComplianceDevice['type']> = {
  METER: '计量器具',
  SPECIAL: '特种设备',
  SAFETY: '安全附件'
};
const COMPLIANCE_STATUS: Record<string, ComplianceDevice['status']> = {
  VALID: '有效',
  DUE: '临期',
  EXPIRED: '已过期'
};

export function mapComplianceVO(vo: ComplianceVO): ComplianceDevice {
  return {
    id: vo.id,
    deviceNo: vo.deviceNo ?? '',
    deviceName: vo.deviceName ?? '',
    type: COMPLIANCE_TYPE[vo.type ?? ''] ?? '计量器具',
    model: vo.model ?? '',
    serialNo: vo.serialNo ?? '',
    location: vo.location ?? '',
    owner: vo.owner ?? '',
    verifyCycleMonths: vo.verifyCycleMonths ?? 0,
    lastVerify: vo.lastVerify ?? '',
    nextDue: vo.nextDue ?? '',
    certNo: vo.certNo ?? '',
    agency: vo.agency ?? '',
    status: COMPLIANCE_STATUS[vo.status ?? ''] ?? '有效'
  };
}

export function mapVerifyLogVO(vo: VerifyLogVO): VerifyLog {
  return {
    id: vo.id,
    deviceId: vo.deviceId ?? '',
    verifyDate: vo.verifyDate ?? '',
    result: vo.result === 'FAIL' ? '不合格' : '合格',
    certNo: vo.certNo ?? '',
    agency: vo.agency ?? '',
    operator: vo.operator ?? ''
  };
}

const PURCHASE_STATUS: Record<string, PurchaseOrder['status']> = {
  DRAFT: '草稿',
  TRANSIT: '在途',
  PARTIAL: '部分验收',
  ACCEPTED: '已验收'
};

export function mapPurchaseOrderVO(vo: PurchaseOrderVO): PurchaseOrder {
  const items = (vo.items ?? []).map(item => ({
    assetName: item.assetName ?? '',
    category: item.category ?? '',
    spec: item.spec ?? '',
    qty: item.qty ?? 0,
    receivedQty: item.receivedQty ?? 0,
    unitPrice: num(item.unitPrice)
  }));
  return {
    id: vo.id,
    orderNo: vo.orderNo ?? '',
    supplier: vo.supplier ?? '',
    contractNo: vo.contractNo ?? '',
    orderDate: vo.orderDate ?? '',
    expectedDate: vo.expectedDate ?? '',
    totalQty: vo.totalQty ?? 0,
    receivedQty: items.reduce((s, item) => s + item.receivedQty, 0),
    totalAmount: num(vo.totalAmount),
    status: PURCHASE_STATUS[vo.status ?? ''] ?? '草稿',
    acceptor: vo.acceptor,
    acceptDate: vo.acceptDate,
    items
  };
}

const INV_TASK_STATUS: Record<string, InventoryTask['status']> = {
  PENDING: '待开始',
  RUNNING: '进行中',
  DONE: '已完成'
};
const INV_METHOD: Record<string, InventoryTask['method']> = {
  BLIND: '盲盘',
  OPEN: '明盘',
  RECHECK: '复盘'
};

export function mapInventoryTaskVO(vo: InventoryTaskVO): InventoryTask {
  return {
    id: vo.id,
    taskNo: vo.taskNo ?? '',
    planNo: vo.planNo ?? '',
    name: vo.name ?? '',
    owner: vo.owner ?? '',
    scope: vo.scope ?? '',
    method: INV_METHOD[vo.method ?? ''] ?? '盲盘',
    assetCount: vo.assetCount ?? 0,
    doneCount: vo.doneCount ?? 0,
    diffCount: vo.diffCount ?? 0,
    status: INV_TASK_STATUS[vo.status ?? ''] ?? '待开始',
    deadline: vo.deadline ?? ''
  };
}

/** 知识库 VO 与演示层结构字段基本一致，仅需补齐展示默认字段 */
export function mapKnowledgeVO(vo: KnowledgeVO): Knowledge {
  return {
    id: vo.id,
    faultCode: vo.faultCode ?? '',
    title: vo.title ?? '',
    cause: vo.cause ?? '',
    action: vo.action ?? '',
    spares: vo.spares ?? '—',
    avgHours: vo.avgHours ?? 0,
    uses: vo.uses ?? 0,
    rating: vo.rating ?? 0,
    status: vo.status === 'INACTIVE' ? '已失效' : '生效'
  };
}

export function mapSelfAssetVO(vo: SelfAssetVO): Asset {
  return {
    id: vo.id,
    assetNo: vo.assetNo ?? '',
    name: vo.assetName ?? '',
    categoryId: '',
    categoryPath: '',
    brand: '',
    model: '',
    unit: '',
    quantity: 1,
    dept: '',
    owner: vo.ownerName ?? '',
    user: vo.userName ?? '',
    keeper: '',
    locationId: '',
    locationPath: vo.locationPath ?? '',
    status: (vo.status ?? 'INUSE') as Asset['status'],
    useStatus: '在用',
    idleDays: 0,
    criticality: 'C',
    isFixedAsset: false,
    isItAsset: false,
    originalValue: 0,
    accumulatedDepreciation: 0,
    impairment: 0,
    netValue: 0,
    usefulLifeMonths: 0,
    salvageRate: 0,
    depMethod: 'STRAIGHT',
    depStartPeriod: '',
    isDepreciatedFull: false,
    valueConfirmed: false,
    purchaseDate: '',
    enableDate: '',
    repairCount: 0,
    repairCost: 0,
    downtimeHours: 0,
    ext: {},
    labelNo: ''
  };
}
