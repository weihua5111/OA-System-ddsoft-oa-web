/**
 * CRM收款管理模块 - API服务层
 * @author chenweihua
 * @date 2026-04-23
 *
 * 20261123-chenweihua：演示/后台分流。CRM 回款单契约（/crm/payment）与旧收款模型未对齐，
 * 后台态返回空数据并提示，避免把旧字段硬映射到回款单上造成错账。
 */
import { demoMode } from '../demo/mode';
import { crmPending } from '../demo/source';
import { getMockReceiveDetail, getMockReceiveList, getMockReceiveStatistics } from './mockData';
import type {
  CrmReceive,
  CrmReceiveConfirmParams,
  CrmReceiveQuery,
  CrmReceiveSaveParams,
  CrmReceiveStatistics
} from './types';

const NOTE = '收款管理尚未接入后台接口';
const ZERO_STATISTICS: CrmReceiveStatistics = {
  totalCount: 0,
  totalAmount: 0,
  pendingAmount: 0,
  receivedAmount: 0,
  confirmedAmount: 0,
  todayReceived: 0,
  todayCount: 0
};

/** 获取收款列表 */
export function fetchReceiveList(params: CrmReceiveQuery) {
  if (!demoMode.value) return crmPending<{ rows: CrmReceive[]; total: number }>({ rows: [], total: 0 }, NOTE);
  return new Promise<{ data: { rows: CrmReceive[]; total: number } }>(resolve => {
    setTimeout(() => {
      resolve({ data: getMockReceiveList(params) });
    }, 300);
  });
}

/** 获取收款详情 */
export function fetchReceiveDetail(id: string) {
  if (!demoMode.value) return crmPending<CrmReceive | null>(null, NOTE);
  return new Promise<{ data: CrmReceive | null }>(resolve => {
    setTimeout(() => {
      resolve({ data: getMockReceiveDetail(id) });
    }, 200);
  });
}

/** 保存收款记录 */
export function saveReceive(data: CrmReceiveSaveParams) {
  if (!demoMode.value) return crmPending({ id: '', success: false }, NOTE);
  return new Promise<{ data: { id: string; success: boolean } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { id: data.id || `recv_${Date.now()}`, success: true } });
    }, 300);
  });
}

/** 删除收款记录 */
export function deleteReceive(_id: string) {
  if (!demoMode.value) return crmPending({ success: false }, NOTE);
  return new Promise<{ data: { success: boolean } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { success: true } });
    }, 200);
  });
}

/** 获取收款统计 */
export function fetchReceiveStatistics() {
  if (!demoMode.value) return crmPending(ZERO_STATISTICS, NOTE);
  return new Promise<{ data: CrmReceiveStatistics }>(resolve => {
    setTimeout(() => {
      resolve({ data: getMockReceiveStatistics() });
    }, 200);
  });
}

/** 确认收款 */
export function confirmReceive(_params: CrmReceiveConfirmParams) {
  if (!demoMode.value) return crmPending({ success: false }, NOTE);
  return new Promise<{ data: { success: boolean } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { success: true } });
    }, 300);
  });
}

/** 导出收款记录 */
export function exportReceives(_params?: CrmReceiveQuery) {
  if (!demoMode.value) return crmPending({ success: false, url: '' }, NOTE);
  return new Promise<{ data: { success: boolean; url: string } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { success: true, url: '/temp/receive_export.xlsx' } });
    }, 500);
  });
}
