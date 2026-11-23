/**
 * CRM合同管理模块 - API服务层
 * @author chenweihua
 * @date 2026-04-22
 *
 * 20261123-chenweihua：增加演示/后台分流。合同域尚无 /crm/** 契约（合同主数据在合同系统），
 * 后台态一律返回空数据并提示，不回退演示数据；接入时替换 crmPending 为真实接口即可。
 */
import { demoMode } from '../demo/mode';
import { crmPending } from '../demo/source';
import { getMockContractDetail, getMockContractList, getMockContractStatistics } from './mockData';
import type { CrmContract, CrmContractQuery, CrmContractSaveParams, CrmContractStatistics } from './types';

const NOTE = '合同管理（CRM合同域）尚未接入后台接口';
const ZERO_STATISTICS: CrmContractStatistics = {
  totalCount: 0,
  totalAmount: 0,
  receivedAmount: 0,
  unreceivedAmount: 0,
  overdueAmount: 0,
  effectiveCount: 0,
  expiredCount: 0,
  pendingCount: 0
};

/** 获取合同列表 */
export function fetchContractList(params: CrmContractQuery) {
  if (!demoMode.value) return crmPending<{ rows: CrmContract[]; total: number }>({ rows: [], total: 0 }, NOTE);
  return new Promise<{ data: { rows: CrmContract[]; total: number } }>(resolve => {
    setTimeout(() => {
      resolve({ data: getMockContractList(params) });
    }, 300);
  });
}

/** 获取合同详情 */
export function fetchContractDetail(id: string) {
  if (!demoMode.value) return crmPending<CrmContract | null>(null, NOTE);
  return new Promise<{ data: CrmContract | null }>(resolve => {
    setTimeout(() => {
      resolve({ data: getMockContractDetail(id) });
    }, 200);
  });
}

/** 保存合同 */
export function saveContract(data: CrmContractSaveParams) {
  if (!demoMode.value) return crmPending({ id: '', success: false }, NOTE);
  return new Promise<{ data: { id: string; success: boolean } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { id: data.id || `contract_${Date.now()}`, success: true } });
    }, 300);
  });
}

/** 删除合同 */
export function deleteContract(_id: string) {
  if (!demoMode.value) return crmPending({ success: false }, NOTE);
  return new Promise<{ data: { success: boolean } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { success: true } });
    }, 200);
  });
}

/** 获取合同统计 */
export function fetchContractStatistics() {
  if (!demoMode.value) return crmPending(ZERO_STATISTICS, NOTE);
  return new Promise<{ data: CrmContractStatistics }>(resolve => {
    setTimeout(() => {
      resolve({ data: getMockContractStatistics() });
    }, 200);
  });
}

/** 添加催收记录 */
export function addCollectionRecord(_contractId: string, _data: any) {
  if (!demoMode.value) return crmPending({ id: '', success: false }, NOTE);
  return new Promise<{ data: { id: string; success: boolean } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { id: `col_${Date.now()}`, success: true } });
    }, 300);
  });
}

/** 添加发票记录 */
export function addInvoiceRecord(_contractId: string, _data: any) {
  if (!demoMode.value) return crmPending({ id: '', success: false }, NOTE);
  return new Promise<{ data: { id: string; success: boolean } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { id: `inv_${Date.now()}`, success: true } });
    }, 300);
  });
}

/** 导出合同 */
export function exportContracts(_params?: CrmContractQuery) {
  if (!demoMode.value) return crmPending({ success: false, url: '' }, NOTE);
  return new Promise<{ data: { success: boolean; url: string } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { success: true, url: '/temp/contract_export.xlsx' } });
    }, 500);
  });
}
