/**
 * CRM报价管理模块 - API服务层
 * @author chenweihua
 * @date 2026-04-23
 */
import type {
  CrmQuote,
  CrmQuoteQuery,
  CrmQuoteStatistics,
  CrmQuoteSaveParams,
  CrmQuoteResponseParams
} from './types';
import {
  getMockQuoteList,
  getMockQuoteDetail,
  getMockQuoteStatistics
} from './mockData';

/** 获取报价列表 */
export function fetchQuoteList(params: CrmQuoteQuery) {
  return new Promise<{ data: { rows: CrmQuote[]; total: number } }>((resolve) => {
    setTimeout(() => {
      resolve({ data: getMockQuoteList(params) });
    }, 300);
  });
}

/** 获取报价详情 */
export function fetchQuoteDetail(id: string) {
  return new Promise<{ data: CrmQuote | null }>((resolve) => {
    setTimeout(() => {
      resolve({ data: getMockQuoteDetail(id) });
    }, 200);
  });
}

/** 保存报价 */
export function saveQuote(data: CrmQuoteSaveParams) {
  return new Promise<{ data: { id: string; success: boolean } }>((resolve) => {
    setTimeout(() => {
      resolve({ data: { id: data.id || 'qt_' + Date.now(), success: true } });
    }, 300);
  });
}

/** 删除报价 */
export function deleteQuote(id: string) {
  return new Promise<{ data: { success: boolean } }>((resolve) => {
    setTimeout(() => {
      resolve({ data: { success: true } });
    }, 200);
  });
}

/** 获取报价统计 */
export function fetchQuoteStatistics() {
  return new Promise<{ data: CrmQuoteStatistics }>((resolve) => {
    setTimeout(() => {
      resolve({ data: getMockQuoteStatistics() });
    }, 200);
  });
}

/** 发送报价 */
export function sendQuote(id: string) {
  return new Promise<{ data: { success: boolean } }>((resolve) => {
    setTimeout(() => {
      resolve({ data: { success: true } });
    }, 300);
  });
}

/** 报价响应 */
export function respondQuote(params: CrmQuoteResponseParams) {
  return new Promise<{ data: { success: boolean } }>((resolve) => {
    setTimeout(() => {
      resolve({ data: { success: true } });
    }, 300);
  });
}

/** 转合同 */
export function convertToContract(id: string) {
  return new Promise<{ data: { success: boolean; contractId: string } }>((resolve) => {
    setTimeout(() => {
      resolve({ data: { success: true, contractId: 'ct_' + Date.now() } });
    }, 500);
  });
}

/** 导出报价 */
export function exportQuotes(params?: CrmQuoteQuery) {
  return new Promise<{ data: { success: boolean; url: string } }>((resolve) => {
    setTimeout(() => {
      resolve({ data: { success: true, url: '/temp/quote_export.xlsx' } });
    }, 500);
  });
}

/** 复制报价 */
export function copyQuote(id: string) {
  return new Promise<{ data: { id: string; success: boolean } }>((resolve) => {
    setTimeout(() => {
      resolve({ data: { id: 'qt_' + Date.now(), success: true } });
    }, 300);
  });
}
