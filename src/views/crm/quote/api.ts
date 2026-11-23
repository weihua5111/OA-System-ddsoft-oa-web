/**
 * CRM报价管理模块 - API服务层
 * @author chenweihua
 * @date 2026-04-23
 *
 * 20261123-chenweihua：演示/后台分流。报价域尚无 /crm/** 契约，后台态返回空数据并提示。
 */
import { demoMode } from '../demo/mode';
import { crmPending } from '../demo/source';
import { getMockQuoteDetail, getMockQuoteList, getMockQuoteStatistics } from './mockData';
import type { CrmQuote, CrmQuoteQuery, CrmQuoteResponseParams, CrmQuoteSaveParams, CrmQuoteStatistics } from './types';

const NOTE = '报价管理尚未接入后台接口';
const ZERO_STATISTICS: CrmQuoteStatistics = {
  totalCount: 0,
  totalAmount: 0,
  draftCount: 0,
  sentCount: 0,
  acceptedCount: 0,
  rejectedCount: 0,
  conversionRate: 0,
  thisMonthCount: 0,
  thisMonthAmount: 0
};

/** 获取报价列表 */
export function fetchQuoteList(params: CrmQuoteQuery) {
  if (!demoMode.value) return crmPending<{ rows: CrmQuote[]; total: number }>({ rows: [], total: 0 }, NOTE);
  return new Promise<{ data: { rows: CrmQuote[]; total: number } }>(resolve => {
    setTimeout(() => {
      resolve({ data: getMockQuoteList(params) });
    }, 300);
  });
}

/** 获取报价详情 */
export function fetchQuoteDetail(id: string) {
  if (!demoMode.value) return crmPending<CrmQuote | null>(null, NOTE);
  return new Promise<{ data: CrmQuote | null }>(resolve => {
    setTimeout(() => {
      resolve({ data: getMockQuoteDetail(id) });
    }, 200);
  });
}

/** 保存报价 */
export function saveQuote(data: CrmQuoteSaveParams) {
  if (!demoMode.value) return crmPending({ id: '', success: false }, NOTE);
  return new Promise<{ data: { id: string; success: boolean } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { id: data.id || `qt_${Date.now()}`, success: true } });
    }, 300);
  });
}

/** 删除报价 */
export function deleteQuote(_id: string) {
  if (!demoMode.value) return crmPending({ success: false }, NOTE);
  return new Promise<{ data: { success: boolean } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { success: true } });
    }, 200);
  });
}

/** 获取报价统计 */
export function fetchQuoteStatistics() {
  if (!demoMode.value) return crmPending(ZERO_STATISTICS, NOTE);
  return new Promise<{ data: CrmQuoteStatistics }>(resolve => {
    setTimeout(() => {
      resolve({ data: getMockQuoteStatistics() });
    }, 200);
  });
}

/** 发送报价 */
export function sendQuote(_id: string) {
  if (!demoMode.value) return crmPending({ success: false }, NOTE);
  return new Promise<{ data: { success: boolean } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { success: true } });
    }, 300);
  });
}

/** 报价响应 */
export function respondQuote(_params: CrmQuoteResponseParams) {
  if (!demoMode.value) return crmPending({ success: false }, NOTE);
  return new Promise<{ data: { success: boolean } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { success: true } });
    }, 300);
  });
}

/** 转合同 */
export function convertToContract(_id: string) {
  if (!demoMode.value) return crmPending({ success: false, contractId: '' }, NOTE);
  return new Promise<{ data: { success: boolean; contractId: string } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { success: true, contractId: `ct_${Date.now()}` } });
    }, 500);
  });
}

/** 导出报价 */
export function exportQuotes(_params?: CrmQuoteQuery) {
  if (!demoMode.value) return crmPending({ success: false, url: '' }, NOTE);
  return new Promise<{ data: { success: boolean; url: string } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { success: true, url: '/temp/quote_export.xlsx' } });
    }, 500);
  });
}

/** 复制报价 */
export function copyQuote(_id: string) {
  if (!demoMode.value) return crmPending({ id: '', success: false }, NOTE);
  return new Promise<{ data: { id: string; success: boolean } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { id: `qt_${Date.now()}`, success: true } });
    }, 300);
  });
}
