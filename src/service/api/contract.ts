/**
 * 合同管理 API
 * @author chenweihua
 */

import { request } from '@/service/request';
import { uploadFile } from '@/service/api/system/personal-setting';

/** 合同主体 */
export interface Contract {
  id?: number;
  contractNo?: string;
  contractName?: string;
  contractType?: string;
  amount?: number;
  receivedAmount?: number;
  paidAmount?: number;
  signingDate?: string;
  startDate?: string;
  endDate?: string;
  status?: string;
  partyA?: string;
  partyAContact?: string;
  partyAPhone?: string;
  partyB?: string;
  partyBContact?: string;
  partyBPhone?: string;
  principalId?: number;
  principalName?: string;
  deptId?: number;
  deptName?: string;
  content?: string;
  remark?: string;
  createBy?: string;
  createTime?: string;
  updateBy?: string;
  updateTime?: string;
}

/** 合同成员 */
export interface ContractMember {
  id?: number;
  contractId?: number;
  userId?: number;
  userName?: string;
  deptId?: number;
  deptName?: string;
  role?: string;
  permissionType?: string;
  joinTime?: string;
  remark?: string;
}

/** 合同查询参数 */
export interface ContractQuery {
  keyword?: string;
  contractType?: string;
  status?: string;
  principalId?: number;
  deptId?: number;
  startDate?: string;
  endDate?: string;
  pageNum?: number;
  pageSize?: number;
}

// ==================== 合同 API ====================

/** 获取合同列表 */
export function fetchContractList(params?: ContractQuery) {
  return request<Contract[]>({ url: '/system/contract/list', method: 'get', params });
}

/** 获取合同详情 */
export function fetchContractDetail(id: number) {
  return request<Contract>({ url: `/system/contract/${id}`, method: 'get' });
}

/** 保存合同 */
export function saveContract(data: Contract) {
  return request<void>({ url: '/system/contract', method: data.id ? 'put' : 'post', data });
}

/** 删除合同 */
export function deleteContract(id: number) {
  return request<void>({ url: `/system/contract/${id}`, method: 'delete' });
}

/** 生成合同编号 */
export function generateContractNo() {
  return request<string>({ url: '/system/contract/generateNo', method: 'get' });
}

// ==================== 合同成员 API ====================

/** 获取合同成员列表 */
export function fetchContractMembers(contractId: number) {
  return request<ContractMember[]>({ url: `/system/contract/${contractId}/members`, method: 'get' });
}

/** 添加合同成员 */
export function addContractMember(data: ContractMember) {
  return request<void>({ url: '/system/contract/member', method: 'post', data });
}

/** 删除合同成员 */
export function deleteContractMember(id: number) {
  return request<void>({ url: `/system/contract/member/${id}`, method: 'delete' });
}

// ==================== 合同统计 API ====================

/** 获取合同统计 */
export function fetchContractStatistics() {
  return request<{
    totalCount?: number;
    activeCount?: number;
    expiredCount?: number;
    totalAmount?: number;
    receivedAmount?: number;
    pendingAmount?: number;
  }>({ url: '/system/contract/statistics', method: 'get' });
}

// ==================== 合同附件 API ====================

/**
 * 上传合同附件
 *
 * 20261123-chenweihua：文件本体统一走 /admin/file_upload/direct，这里只做业务登记。
 */
export async function uploadContractFile(contractId: number, formData: FormData) {
  const file = formData.get('file') as File;
  const info: any = await uploadFile(file, 'contract');
  return request<{ fileId: number; fileName: string; filePath: string }>({
    url: `/system/contract/file/upload`,
    method: 'post',
    params: {
      fileName: info?.fileName || file?.name,
      fileHref: info?.fileHref,
      contractId: contractId || undefined
    }
  });
}

/** 删除合同附件 */
export function deleteContractFile(fileId: number) {
  return request<void>({ url: `/system/contract/file/${fileId}`, method: 'delete' });
}

/** 获取合同附件列表 */
export function fetchContractFiles(contractId: number) {
  return request<{ id: number; fileName: string; filePath: string; fileSize: number; uploadTime: string }[]>({
    url: `/system/contract/${contractId}/files`,
    method: 'get'
  });
}

// ==================== 合同提醒 API ====================

/** 合同提醒设置 */
export function saveContractReminder(
  contractId: number,
  data: {
    reminderDays?: number;
    reminderEnabled?: boolean;
    reminderEmail?: string;
  }
) {
  return request<void>({ url: `/system/contract/reminder/${contractId}`, method: 'post', data });
}

// ==================== 合同日志 API ====================

/** 获取合同日志 */
export function fetchContractLogs(contractId: number) {
  return request<
    {
      id: number;
      operation: string;
      operator: string;
      operateTime: string;
      details: string;
    }[]
  >({ url: `/system/contract/${contractId}/logs`, method: 'get' });
}
