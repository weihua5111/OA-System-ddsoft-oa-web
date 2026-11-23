/**
 * CRM开票管理模块 - API服务层
 * @author chenweihua
 * @date 2026-04-23
 *
 * 20261123-chenweihua：演示/后台分流。CRM 发票契约（/crm/invoice）与旧开票模型未对齐，
 * 后台态返回空数据并提示，避免税金口径错位。
 */
import { demoMode } from '../demo/mode';
import { crmPending } from '../demo/source';
import { getMockInvoiceDetail, getMockInvoiceList, getMockInvoiceStatistics } from './mockData';
import type {
  CrmInvoice,
  CrmInvoiceQuery,
  CrmInvoiceSaveParams,
  CrmInvoiceStatistics,
  CrmInvoiceVoidParams
} from './types';

const NOTE = '开票管理尚未接入后台接口';
const ZERO_STATISTICS: CrmInvoiceStatistics = {
  totalCount: 0,
  totalAmount: 0,
  totalTaxAmount: 0,
  pendingCount: 0,
  issuedCount: 0,
  voidedCount: 0,
  todayIssued: 0,
  todayCount: 0
};

/** 获取发票列表 */
export function fetchInvoiceList(params: CrmInvoiceQuery) {
  if (!demoMode.value) return crmPending<{ rows: CrmInvoice[]; total: number }>({ rows: [], total: 0 }, NOTE);
  return new Promise<{ data: { rows: CrmInvoice[]; total: number } }>(resolve => {
    setTimeout(() => {
      resolve({ data: getMockInvoiceList(params) });
    }, 300);
  });
}

/** 获取发票详情 */
export function fetchInvoiceDetail(id: string) {
  if (!demoMode.value) return crmPending<CrmInvoice | null>(null, NOTE);
  return new Promise<{ data: CrmInvoice | null }>(resolve => {
    setTimeout(() => {
      resolve({ data: getMockInvoiceDetail(id) });
    }, 200);
  });
}

/** 保存发票记录 */
export function saveInvoice(data: CrmInvoiceSaveParams) {
  if (!demoMode.value) return crmPending({ id: '', success: false }, NOTE);
  return new Promise<{ data: { id: string; success: boolean } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { id: data.id || `inv_${Date.now()}`, success: true } });
    }, 300);
  });
}

/** 删除发票记录 */
export function deleteInvoice(_id: string) {
  if (!demoMode.value) return crmPending({ success: false }, NOTE);
  return new Promise<{ data: { success: boolean } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { success: true } });
    }, 200);
  });
}

/** 获取发票统计 */
export function fetchInvoiceStatistics() {
  if (!demoMode.value) return crmPending(ZERO_STATISTICS, NOTE);
  return new Promise<{ data: CrmInvoiceStatistics }>(resolve => {
    setTimeout(() => {
      resolve({ data: getMockInvoiceStatistics() });
    }, 200);
  });
}

/** 开票 */
export function issueInvoice(_id: string) {
  if (!demoMode.value) return crmPending({ success: false, invoiceNo: '' }, NOTE);
  return new Promise<{ data: { success: boolean; invoiceNo: string } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { success: true, invoiceNo: 'FP20260423000001' } });
    }, 500);
  });
}

/** 作废/红冲发票 */
export function voidInvoice(_params: CrmInvoiceVoidParams) {
  if (!demoMode.value) return crmPending({ success: false }, NOTE);
  return new Promise<{ data: { success: boolean } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { success: true } });
    }, 300);
  });
}

/** 导出发票记录 */
export function exportInvoices(_params?: CrmInvoiceQuery) {
  if (!demoMode.value) return crmPending({ success: false, url: '' }, NOTE);
  return new Promise<{ data: { success: boolean; url: string } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { success: true, url: '/temp/invoice_export.xlsx' } });
    }, 500);
  });
}
