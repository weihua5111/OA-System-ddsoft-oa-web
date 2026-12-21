// M2 后台 VO → 演示层展示模型：后台态 db.* 会被清空，页面用本地 ref 承接映射后的行。
// 依赖：@/types/api/asset、./types。被依赖：bill/maintenance/spare 页与 AsAssetDrawer 的 BOM 面板。
// 约束：枚举一律映射中文，未知值原样透传；缺失数值用 0，不伪装成真实业务值。

import type { BillVO, BomVO, MaintPlanVO, SparePartVO, SpareTxnVO, StockInVO } from '@/types/api/asset';
import type { Bill, BillItem, Bom, BomItem, MaintPlan, SparePart, StockIn } from './types';

const num = (value?: string | number | null): number => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

const APPROVE_STATUS: Record<string, Bill['approveStatus']> = {
  DRAFT: '草稿',
  APPROVING: '审批中',
  APPROVED: '已通过',
  REJECTED: '已驳回',
  CANCELLED: '已撤回'
};
const EFFECT_STATUS: Record<string, Bill['effectStatus']> = {
  NONE: '未生效',
  EFFECTIVE: '已生效',
  PARTIAL: '部分生效',
  REVERSED: '已作废'
};
const ITEM_STATUS: Record<string, BillItem['itemStatus']> = {
  PENDING: '待执行',
  SUCCESS: '已执行',
  FAILED: '执行失败'
};

export function mapBillVO(vo: BillVO): Bill {
  const items: BillItem[] = (vo.items ?? []).map(item => ({
    assetNo: item.assetNo ?? '',
    assetName: item.assetName ?? '',
    quantity: item.quantity ?? 1,
    before: item.beforeValue,
    after: item.afterValue,
    itemStatus: ITEM_STATUS[item.itemStatus ?? ''] ?? '待执行',
    failReason: item.failReason
  }));
  return {
    id: vo.id,
    billNo: vo.billNo ?? '',
    type: (vo.billType ?? 'IN') as Bill['type'],
    title: vo.title ?? '',
    applicant: vo.applicantName ?? '',
    dept: vo.deptName ?? '',
    applyTime: vo.applyTime ?? '',
    reason: vo.reason ?? '',
    approveStatus: APPROVE_STATUS[vo.approveStatus ?? ''] ?? '草稿',
    approveTime: vo.approveTime ?? undefined,
    approverId: vo.approverId ?? undefined,
    effectStatus: EFFECT_STATUS[vo.effectStatus ?? ''] ?? '未生效',
    effectTime: vo.effectTime,
    flowInstanceId: vo.flowInstanceId,
    assetCount: items.length,
    amount: num(vo.amount),
    expectedDate: vo.expectedDate,
    items
  };
}

const TRIGGER_TYPE: Record<string, MaintPlan['type']> = {
  CALENDAR: '时间型',
  METER: '读数型',
  CONDITION: '条件型',
  COMBO: '组合'
};
const PLAN_STATUS: Record<string, MaintPlan['status']> = { ACTIVE: '启用', INACTIVE: '停用' };
const INTERVAL_UNIT: Record<string, string> = { DAY: '天', WEEK: '周', MONTH: '月', HOUR: '小时', KM: '公里' };

export function mapMaintPlanVO(vo: MaintPlanVO): MaintPlan {
  return {
    id: vo.id,
    planNo: vo.planNo ?? '',
    name: vo.name ?? '',
    type: TRIGGER_TYPE[vo.triggerType ?? ''] ?? '时间型',
    scope: vo.scopeText ?? '',
    interval: `${vo.intervalValue ?? 0} ${INTERVAL_UNIT[vo.intervalUnit ?? ''] ?? vo.intervalUnit ?? ''}`.trim(),
    leadDays: vo.leadDays ?? 0,
    assignee: vo.assigneeName ?? '',
    nextDue: vo.nextDue ?? '',
    lastDone: vo.lastDone,
    status: PLAN_STATUS[vo.status ?? ''] ?? '停用',
    sop: vo.sopCode ?? ''
  };
}

export function mapStockInVO(vo: StockInVO): StockIn {
  return {
    id: vo.id,
    stockInNo: vo.stockInNo ?? '',
    supplierName: vo.supplierName ?? '',
    purchaseOrderNo: vo.purchaseOrderNo ?? '',
    warehouse: vo.warehouse ?? '',
    location: vo.location ?? '',
    status: vo.status === 'POSTED' ? 'POSTED' : 'DRAFT',
    postTime: vo.postTime,
    totalQty: vo.totalQty ?? 0,
    totalAmount: num(vo.totalAmount),
    remark: vo.remark,
    items: (vo.items ?? []).map(item => ({
      partCode: item.partCode ?? '',
      partName: item.partName ?? '',
      spec: item.spec ?? '',
      unit: item.unit ?? '',
      quantity: item.quantity ?? 0,
      unitPrice: num(item.unitPrice),
      batchNo: item.batchNo ?? '',
      location: item.location ?? ''
    }))
  };
}

export function mapSparePartVO(vo: SparePartVO): SparePart {
  return {
    id: vo.id,
    code: vo.partCode ?? '',
    name: vo.partName ?? '',
    spec: vo.spec ?? '',
    unit: vo.unit ?? '',
    category: vo.category ?? '',
    abc: (vo.abc ?? 'C') as SparePart['abc'],
    critical: vo.isCritical === '1',
    price: num(vo.price),
    leadTimeDays: vo.leadTimeDays ?? 0,
    onHand: vo.onHand ?? 0,
    reserved: vo.reserved ?? 0,
    safetyStock: vo.safetyStock ?? 0,
    reorderPoint: vo.reorderPoint ?? 0,
    location: vo.location ?? '',
    lastTxnDate: vo.lastTxnDate ?? '',
    noTxnDays: 0
  };
}

export interface SpareTxnRow {
  id: string;
  partCode: string;
  partName: string;
  type: string;
  qty: number;
  location: string;
  batch: string;
  refNo: string;
  operator: string;
  time: string;
}

const TXN_LABEL: Record<string, string> = {
  PURCHASE_IN: '采购入库',
  WO_ISSUE: '工单领用',
  RETURN: '退库',
  TRANSFER: '库位调拨',
  ADJUST: '盘点调整',
  SCRAP_OUT: '报废出库'
};

export function mapSpareTxnVO(vo: SpareTxnVO): SpareTxnRow {
  return {
    id: vo.id,
    partCode: vo.partCode ?? '',
    partName: vo.partName ?? '',
    type: TXN_LABEL[vo.txnType ?? ''] ?? vo.txnType ?? '—',
    qty: vo.quantity ?? 0,
    location: vo.location ?? '',
    batch: vo.batchNo ?? '',
    refNo: vo.refNo ?? '',
    operator: vo.operatorName ?? '',
    time: vo.txnTime ?? ''
  };
}

const MAKE_BUY: Record<string, BomItem['makeBuy']> = { MAKE: 'MAKE', BUY: 'BUY' };
const CRITICALITY: Record<string, BomItem['criticality']> = { A: 'A', B: 'B', C: 'C' };
const BOM_STATUS: Record<string, Bom['status']> = {
  DRAFT: 'DRAFT',
  PUBLISHED: 'PUBLISHED',
  OBSOLETE: 'OBSOLETE'
};

export function mapBomVO(vo: BomVO): Bom {
  return {
    id: vo.id,
    assetId: vo.assetId ?? '',
    revisionNo: vo.revisionNo ?? 1,
    status: BOM_STATUS[vo.status ?? ''] ?? 'DRAFT',
    changeReason: vo.changeReason ?? '',
    effectiveDate: vo.effectiveDate ?? '',
    items: (vo.items ?? []).map(item => ({
      level: item.level ?? 0,
      partNo: item.partNo ?? '',
      partName: item.partName ?? '',
      qtyPerParent: item.qtyPerParent ?? 1,
      unit: item.unit ?? '',
      makeBuy: MAKE_BUY[item.makeBuy ?? ''] ?? 'BUY',
      isCritical: item.isCritical === '1',
      criticality: CRITICALITY[item.criticality ?? ''] ?? 'C',
      supplier: item.supplier ?? '',
      leadTimeDays: item.leadTimeDays ?? 0,
      substitute: item.substitute ?? '',
      remark: item.remark
    }))
  };
}
