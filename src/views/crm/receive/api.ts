/**
 * CRM收款管理模块 - API服务层
 * @author chenweihua
 * @date 2026-04-23
 */
import type {
  CrmReceive,
  CrmReceiveQuery,
  CrmReceiveStatistics,
  CrmReceiveSaveParams,
  CrmReceiveConfirmParams
} from './types';
import {
  getMockReceiveList,
  getMockReceiveDetail,
  getMockReceiveStatistics
} from './mockData';

/** 获取收款列表 */
export function fetchReceiveList(params: CrmReceiveQuery) {
  return new Promise<{ data: { rows: CrmReceive[]; total: number } }>((resolve) => {
    setTimeout(() => {
      resolve({ data: getMockReceiveList(params) });
    }, 300);
  });
}

/** 获取收款详情 */
export function fetchReceiveDetail(id: string) {
  return new Promise<{ data: CrmReceive | null }>((resolve) => {
    setTimeout(() => {
      resolve({ data: getMockReceiveDetail(id) });
    }, 200);
  });
}

/** 保存收款记录 */
export function saveReceive(data: CrmReceiveSaveParams) {
  return new Promise<{ data: { id: string; success: boolean } }>((resolve) => {
    setTimeout(() => {
      resolve({ data: { id: data.id || 'recv_' + Date.now(), success: true } });
    }, 300);
  });
}

/** 删除收款记录 */
export function deleteReceive(id: string) {
  return new Promise<{ data: { success: boolean } }>((resolve) => {
    setTimeout(() => {
      resolve({ data: { success: true } });
    }, 200);
  });
}

/** 获取收款统计 */
export function fetchReceiveStatistics() {
  return new Promise<{ data: CrmReceiveStatistics }>((resolve) => {
    setTimeout(() => {
      resolve({ data: getMockReceiveStatistics() });
    }, 200);
  });
}

/** 确认收款 */
export function confirmReceive(params: CrmReceiveConfirmParams) {
  return new Promise<{ data: { success: boolean } }>((resolve) => {
    setTimeout(() => {
      resolve({ data: { success: true } });
    }, 300);
  });
}

/** 导出收款记录 */
export function exportReceives(params?: CrmReceiveQuery) {
  return new Promise<{ data: { success: boolean; url: string } }>((resolve) => {
    setTimeout(() => {
      resolve({ data: { success: true, url: '/temp/receive_export.xlsx' } });
    }, 500);
  });
}
