/**
 * CRM付款管理模块 - API服务层
 * @author chenweihua
 * @date 2026-04-23
 *
 * 20261123-chenweihua：演示/后台分流。付款域尚无对应契约，后台态返回空数据并提示。
 */
import { demoMode } from '../demo/mode';
import { crmPending } from '../demo/source';
import { getMockPaymentDetail, getMockPaymentList, getMockPaymentStatistics } from './mockData';
import type {
  CrmPayment,
  CrmPaymentApproveParams,
  CrmPaymentQuery,
  CrmPaymentSaveParams,
  CrmPaymentStatistics
} from './types';

const NOTE = '付款管理尚未接入后台接口';
const ZERO_STATISTICS: CrmPaymentStatistics = {
  totalCount: 0,
  totalAmount: 0,
  pendingApprovalAmount: 0,
  pendingPaymentAmount: 0,
  paidAmount: 0,
  todayPayment: 0,
  todayCount: 0
};

/** 获取付款列表 */
export function fetchPaymentList(params: CrmPaymentQuery) {
  if (!demoMode.value) return crmPending<{ rows: CrmPayment[]; total: number }>({ rows: [], total: 0 }, NOTE);
  return new Promise<{ data: { rows: CrmPayment[]; total: number } }>(resolve => {
    setTimeout(() => {
      resolve({ data: getMockPaymentList(params) });
    }, 300);
  });
}

/** 获取付款详情 */
export function fetchPaymentDetail(id: string) {
  if (!demoMode.value) return crmPending<CrmPayment | null>(null, NOTE);
  return new Promise<{ data: CrmPayment | null }>(resolve => {
    setTimeout(() => {
      resolve({ data: getMockPaymentDetail(id) });
    }, 200);
  });
}

/** 保存付款记录 */
export function savePayment(data: CrmPaymentSaveParams) {
  if (!demoMode.value) return crmPending({ id: '', success: false }, NOTE);
  return new Promise<{ data: { id: string; success: boolean } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { id: data.id || `pay_${Date.now()}`, success: true } });
    }, 300);
  });
}

/** 删除付款记录 */
export function deletePayment(_id: string) {
  if (!demoMode.value) return crmPending({ success: false }, NOTE);
  return new Promise<{ data: { success: boolean } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { success: true } });
    }, 200);
  });
}

/** 获取付款统计 */
export function fetchPaymentStatistics() {
  if (!demoMode.value) return crmPending(ZERO_STATISTICS, NOTE);
  return new Promise<{ data: CrmPaymentStatistics }>(resolve => {
    setTimeout(() => {
      resolve({ data: getMockPaymentStatistics() });
    }, 200);
  });
}

/** 审批付款 */
export function approvePayment(_params: CrmPaymentApproveParams) {
  if (!demoMode.value) return crmPending({ success: false }, NOTE);
  return new Promise<{ data: { success: boolean } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { success: true } });
    }, 300);
  });
}

/** 导出付款记录 */
export function exportPayments(_params?: CrmPaymentQuery) {
  if (!demoMode.value) return crmPending({ success: false, url: '' }, NOTE);
  return new Promise<{ data: { success: boolean; url: string } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { success: true, url: '/temp/payment_export.xlsx' } });
    }, 500);
  });
}
