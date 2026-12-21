/**
 * 20261220-chenweihua：资产详情演示态适配层（演示种子 → 详情页 VO 形状）。
 * 依赖：./index（响应式演示库）、./types、@/types/api/asset-detail。被依赖：use-asset-detail、components/detail/*、AsAssetDrawer、ledger-detail。
 * 约束：只在演示态调用，绝不发后端请求；字段名对齐后端 VO（periodAmount / netValue / postStatus 等），
 *       演示层没有的字段一律给 null，由页面显示「—」，不编造数值。
 */
import type {
  AssetAuditVO,
  AssetBillVO,
  AssetCardVO,
  AssetCategoryAttrVO,
  AssetDepreciationVO,
  AssetEventVO,
  AssetLifecycleVO
} from '@/types/api/asset-detail';
import type { Asset } from './types';
import { db } from './index';

export function demoAsset(id: string): Asset | undefined {
  if (!id) return undefined;
  return db.assets.find(item => item.id === id || item.assetNo === id);
}

export function demoCard(id: string): AssetCardVO | null {
  const asset = demoAsset(id);
  if (!asset) return null;
  return {
    id: asset.id,
    assetNo: asset.assetNo,
    assetName: asset.name,
    categoryId: asset.categoryId,
    categoryPath: asset.categoryPath,
    brandName: asset.brand,
    model: asset.model,
    unit: asset.unit,
    quantity: asset.quantity,
    serialNo: asset.serialNo,
    externalNo: asset.externalNo,
    deptName: asset.dept,
    ownerName: asset.owner,
    userName: asset.user,
    keeperName: asset.keeper,
    costCenter: asset.costCenter,
    locationPath: asset.locationPath,
    status: asset.status,
    useStatus: asset.useStatus,
    criticality: asset.criticality,
    isFixedAsset: asset.isFixedAsset,
    isItAsset: asset.isItAsset,
    // 金额按后端出参口径给字符串，页面统一走 fmtMoneyValue
    originalValue: String(asset.originalValue),
    accumulatedDepreciation: String(asset.accumulatedDepreciation),
    impairment: String(asset.impairment),
    netValue: String(asset.netValue),
    usefulLife: asset.usefulLifeMonths,
    salvageRate: asset.salvageRate,
    depreciationMethod: asset.depMethod,
    depreciationStartPeriod: asset.depStartPeriod,
    isDepreciatedFull: asset.isDepreciatedFull,
    valueConfirmed: asset.valueConfirmed,
    purchaseDate: asset.purchaseDate,
    enableDate: asset.enableDate,
    warrantyEnd: asset.warrantyEnd,
    supplierName: asset.supplier,
    purchaseContractNo: asset.contractNo,
    invoiceNo: asset.invoiceNo,
    maintCycle: asset.maintCycleDays,
    lastMaintDate: asset.lastMaintDate,
    nextMaintDate: asset.nextMaintDate,
    repairCount: asset.repairCount,
    repairCost: String(asset.repairCost),
    downtimeHours: asset.downtimeHours,
    meterValue: asset.meterValue,
    meterUnit: asset.meterUnit,
    extJson: JSON.stringify(asset.ext ?? {}),
    remark: asset.remark,
    labelNo: asset.labelNo
  };
}

/** 演示事件的 type 是中文名（与 02 册事件类型选项的 label 同名），原样透传给页面映射 */
export function demoEvents(id: string): AssetEventVO[] {
  const asset = demoAsset(id);
  if (!asset) return [];
  return db.events
    .filter(item => item.assetId === asset.id)
    .map(item => ({
      id: item.id,
      assetId: item.assetId,
      eventType: item.type,
      eventTime: item.time,
      operatorName: item.operator,
      fromValue: item.before,
      toValue: item.after,
      remark: item.note,
      billId: item.billNo
    }))
    .sort((a, b) => String(b.eventTime ?? '').localeCompare(String(a.eventTime ?? '')));
}

export function demoBills(id: string): AssetBillVO[] {
  const asset = demoAsset(id);
  if (!asset) return [];
  return db.bills
    .filter(bill => bill.items.some(item => item.assetNo === asset.assetNo))
    .map(bill => ({
      id: bill.id,
      billNo: bill.billNo,
      billType: bill.type,
      title: bill.title,
      applicantName: bill.applicant,
      deptName: bill.dept,
      applyTime: bill.applyTime,
      reason: bill.reason,
      approveStatus: bill.approveStatus,
      effectStatus: bill.effectStatus,
      effectTime: bill.effectTime,
      flowInstanceId: bill.flowInstanceId,
      expectedDate: bill.expectedDate,
      amount: bill.amount === null || bill.amount === undefined ? null : String(bill.amount),
      remark: bill.reason
    }))
    .sort((a, b) => String(b.applyTime ?? '').localeCompare(String(a.applyTime ?? '')));
}

export function demoDepreciations(id: string): AssetDepreciationVO[] {
  const asset = demoAsset(id);
  if (!asset) return [];
  return db.depreciations
    .filter(item => item.assetNo === asset.assetNo)
    .map(item => ({
      id: item.id,
      assetId: asset.id,
      assetNo: item.assetNo,
      assetName: item.assetName,
      period: item.period,
      method: item.method,
      originalValue: asset.originalValue,
      periodAmount: item.amount,
      // 演示层只有期末累计与期初净值：期初累计按「期末累计 − 本期」推算，差额为 0 时即为 0
      accumulatedBefore: item.accumulatedAfter - item.amount,
      accumulatedAfter: item.accumulatedAfter,
      netValue: item.closingNet,
      tailAdjust: null,
      usedMonths: null,
      postStatus: item.status === '已冲回' ? 'REVERSED' : 'POSTED',
      voucherNo: null
    }))
    .sort((a, b) => String(b.period ?? '').localeCompare(String(a.period ?? '')));
}

export function demoAudit(id: string): AssetAuditVO[] {
  const asset = demoAsset(id);
  if (!asset) return [];
  return db.auditLogs
    .filter(item => item.table === 'fe_asset_info' && item.recordId === asset.assetNo)
    .map(item => ({
      id: item.id,
      tableName: item.table,
      recordId: item.recordId,
      action: item.field,
      changes: JSON.stringify({ field: item.field, before: item.before, after: item.after, source: item.source }),
      operatorName: item.operator,
      operationTime: item.time
    }))
    .sort((a, b) => String(b.operationTime ?? '').localeCompare(String(a.operationTime ?? '')));
}

/** 分类属性模板（演示态）：把演示层 CategoryAttr 映射成详情页用的 VO 形状 */
export function demoCategoryAttrs(categoryId?: string | null): AssetCategoryAttrVO[] {
  if (!categoryId) return [];
  return db.categoryAttrs
    .filter(item => item.categoryId === categoryId)
    .map(item => ({
      id: item.id,
      categoryId: item.categoryId,
      attrKey: item.key,
      attrName: item.name,
      attrType: item.type,
      options: item.options ? JSON.stringify(item.options) : undefined,
      isRequired: item.required ? '1' : '0',
      unit: item.unit,
      status: item.status
    }));
}

export function demoLifecycle(id: string): AssetLifecycleVO | null {
  const card = demoCard(id);
  if (!card) return null;
  return {
    card,
    events: demoEvents(id),
    bills: demoBills(id),
    depreciations: demoDepreciations(id)
  };
}
