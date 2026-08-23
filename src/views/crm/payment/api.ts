/**
 * CRM付款管理模块 - API服务层
 * @author chenweihua
 * @date 2026-04-23
 */
import type {
  CrmPayment,
  CrmPaymentQuery,
  CrmPaymentStatistics,
  CrmPaymentSaveParams,
  CrmPaymentApproveParams
} from './types';
import {
  getMockPaymentList,
  getMockPaymentDetail,
  getMockPaymentStatistics
} from './mockData';

/** 获取付款列表 */
export function fetchPaymentList(params: CrmPaymentQuery) {
  return new Promise<{ data: { rows: CrmPayment[]; total: number } }>((resolve) => {
    setTimeout(() => {
      resolve({ data: getMockPaymentList(params) });
    }, 300);
  });
}

/** 获取付款详情 */
export function fetchPaymentDetail(id: string) {
  return new Promise<{ data: CrmPayment | null }>((resolve) => {
    setTimeout(() => {
      resolve({ data: getMockPaymentDetail(id) });
    }, 200);
  });
}

/** 保存付款记录 */
export function savePayment(data: CrmPaymentSaveParams) {
  return new Promise<{ data: { id: string; success: boolean } }>((resolve) => {
    setTimeout(() => {
      resolve({ data: { id: data.id || 'pay_' + Date.now(), success: true } });
    }, 300);
  });
}

/** 删除付款记录 */
export function deletePayment(id: string) {
  return new Promise<{ data: { success: boolean } }>((resolve) => {
    setTimeout(() => {
      resolve({ data: { success: true } });
    }, 200);
  });
}

/** 获取付款统计 */
export function fetchPaymentStatistics() {
  return new Promise<{ data: CrmPaymentStatistics }>((resolve) => {
    setTimeout(() => {
      resolve({ data: getMockPaymentStatistics() });
    }, 200);
  });
}

/** 审批付款 */
export function approvePayment(params: CrmPaymentApproveParams) {
  return new Promise<{ data: { success: boolean } }>((resolve) => {
    setTimeout(() => {
      resolve({ data: { success: true } });
    }, 300);
  });
}

/** 导出付款记录 */
export function exportPayments(params?: CrmPaymentQuery) {
  return new Promise<{ data: { success: boolean; url: string } }>((resolve) => {
    setTimeout(() => {
      resolve({ data: { success: true, url: '/temp/payment_export.xlsx' } });
    }, 500);
  });
}
