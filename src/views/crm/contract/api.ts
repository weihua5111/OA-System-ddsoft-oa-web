/**
 * CRM合同管理模块 - API服务层
 * @author chenweihua
 * @date 2026-04-22
 */
import type {
  CrmContract,
  CrmContractQuery,
  CrmContractStatistics,
  CrmContractSaveParams
} from './types';
import {
  getMockContractList,
  getMockContractDetail,
  getMockContractStatistics
} from './mockData';

/** 获取合同列表 */
export function fetchContractList(params: CrmContractQuery) {
  return new Promise<{ data: { rows: CrmContract[]; total: number } }>((resolve) => {
    setTimeout(() => {
      resolve({ data: getMockContractList(params) });
    }, 300);
  });
}

/** 获取合同详情 */
export function fetchContractDetail(id: string) {
  return new Promise<{ data: CrmContract | null }>((resolve) => {
    setTimeout(() => {
      resolve({ data: getMockContractDetail(id) });
    }, 200);
  });
}

/** 保存合同 */
export function saveContract(data: CrmContractSaveParams) {
  return new Promise<{ data: { id: string; success: boolean } }>((resolve) => {
    setTimeout(() => {
      resolve({ data: { id: data.id || 'contract_' + Date.now(), success: true } });
    }, 300);
  });
}

/** 删除合同 */
export function deleteContract(id: string) {
  return new Promise<{ data: { success: boolean } }>((resolve) => {
    setTimeout(() => {
      resolve({ data: { success: true } });
    }, 200);
  });
}

/** 获取合同统计 */
export function fetchContractStatistics() {
  return new Promise<{ data: CrmContractStatistics }>((resolve) => {
    setTimeout(() => {
      resolve({ data: getMockContractStatistics() });
    }, 200);
  });
}

/** 添加催收记录 */
export function addCollectionRecord(contractId: string, data: any) {
  return new Promise<{ data: { id: string; success: boolean } }>((resolve) => {
    setTimeout(() => {
      resolve({ data: { id: 'col_' + Date.now(), success: true } });
    }, 300);
  });
}

/** 添加发票记录 */
export function addInvoiceRecord(contractId: string, data: any) {
  return new Promise<{ data: { id: string; success: boolean } }>((resolve) => {
    setTimeout(() => {
      resolve({ data: { id: 'inv_' + Date.now(), success: true } });
    }, 300);
  });
}

/** 导出合同 */
export function exportContracts(params?: CrmContractQuery) {
  return new Promise<{ data: { success: boolean; url: string } }>((resolve) => {
    setTimeout(() => {
      resolve({ data: { success: true, url: '/temp/contract_export.xlsx' } });
    }, 500);
  });
}
