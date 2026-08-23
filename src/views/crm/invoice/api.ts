/**
 * CRM开票管理模块 - API服务层
 * @author chenweihua
 * @date 2026-04-23
 */
import type {
  CrmInvoice,
  CrmInvoiceQuery,
  CrmInvoiceStatistics,
  CrmInvoiceSaveParams,
  CrmInvoiceVoidParams
} from './types';
import {
  getMockInvoiceList,
  getMockInvoiceDetail,
  getMockInvoiceStatistics
} from './mockData';

/** 获取发票列表 */
export function fetchInvoiceList(params: CrmInvoiceQuery) {
  return new Promise<{ data: { rows: CrmInvoice[]; total: number } }>((resolve) => {
    setTimeout(() => {
      resolve({ data: getMockInvoiceList(params) });
    }, 300);
  });
}

/** 获取发票详情 */
export function fetchInvoiceDetail(id: string) {
  return new Promise<{ data: CrmInvoice | null }>((resolve) => {
    setTimeout(() => {
      resolve({ data: getMockInvoiceDetail(id) });
    }, 200);
  });
}

/** 保存发票记录 */
export function saveInvoice(data: CrmInvoiceSaveParams) {
  return new Promise<{ data: { id: string; success: boolean } }>((resolve) => {
    setTimeout(() => {
      resolve({ data: { id: data.id || 'inv_' + Date.now(), success: true } });
    }, 300);
  });
}

/** 删除发票记录 */
export function deleteInvoice(id: string) {
  return new Promise<{ data: { success: boolean } }>((resolve) => {
    setTimeout(() => {
      resolve({ data: { success: true } });
    }, 200);
  });
}

/** 获取发票统计 */
export function fetchInvoiceStatistics() {
  return new Promise<{ data: CrmInvoiceStatistics }>((resolve) => {
    setTimeout(() => {
      resolve({ data: getMockInvoiceStatistics() });
    }, 200);
  });
}

/** 开票 */
export function issueInvoice(id: string) {
  return new Promise<{ data: { success: boolean; invoiceNo: string } }>((resolve) => {
    setTimeout(() => {
      resolve({ data: { success: true, invoiceNo: 'FP20260423000001' } });
    }, 500);
  });
}

/** 作废/红冲发票 */
export function voidInvoice(params: CrmInvoiceVoidParams) {
  return new Promise<{ data: { success: boolean } }>((resolve) => {
    setTimeout(() => {
      resolve({ data: { success: true } });
    }, 300);
  });
}

/** 导出发票记录 */
export function exportInvoices(params?: CrmInvoiceQuery) {
  return new Promise<{ data: { success: boolean; url: string } }>((resolve) => {
    setTimeout(() => {
      resolve({ data: { success: true, url: '/temp/invoice_export.xlsx' } });
    }, 500);
  });
}
