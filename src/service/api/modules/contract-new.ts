/**
 * 合同管理 API - Contract Management API (FlowEngine 新后端)
 *
 * 对接新后端: D:\20250122\oa\flowengine-reborn\RuoYi-Vue-Plus-5.X
 * 后端接口: /system/contract
 *
 * 技术栈: Vue 3 Composition API + TypeScript
 */
import { request } from '@/service/request';
import { uploadFile } from '@/service/api/system/personal-setting';

// ==================== 类型定义 ====================

/** 合同主实体 */
export interface SysContractInfo {
  /** 主键ID */
  id?: number;
  /** 合同编号 */
  contractNo?: string;
  /** 合同名称 */
  contractName?: string;
  /** 合同类型 */
  contractType?: string;
  /** 合同金额 */
  amount?: number;
  /** 已收金额 */
  receivedAmount?: number;
  /** 已付金额 */
  paidAmount?: number;
  /** 签约日期 */
  signingDate?: string;
  /** 开始日期 */
  startDate?: string;
  /** 结束日期 */
  endDate?: string;
  /** 合同状态 */
  status?: string;
  /** 甲方 */
  partyA?: string;
  /** 甲方联系人 */
  partyAContact?: string;
  /** 甲方电话 */
  partyAPhone?: string;
  /** 乙方 */
  partyB?: string;
  /** 乙方联系人 */
  partyBContact?: string;
  /** 乙方电话 */
  partyBPhone?: string;
  /** 负责人ID */
  principalId?: number;
  /** 负责人名称 */
  principalName?: string;
  /** 部门ID */
  deptId?: number;
  /** 部门名称 */
  deptName?: string;
  /** 合同内容 */
  content?: string;
  /** 备注 */
  remark?: string;
  /** 创建人 */
  createBy?: string;
  /** 创建时间 */
  createTime?: string;
  /** 更新人 */
  updateBy?: string;
  /** 更新时间 */
  updateTime?: string;
}

/** 合同成员实体 */
export interface SysContractMember {
  /** 主键ID */
  id?: number;
  /** 合同ID */
  contractId?: number;
  /** 用户ID */
  userId?: number;
  /** 用户名称 */
  userName?: string;
  /** 部门ID */
  deptId?: number;
  /** 部门名称 */
  deptName?: string;
  /** 成员角色 */
  role?: string;
  /** 权限类型 */
  permissionType?: string;
  /** 加入时间 */
  joinTime?: string;
  /** 备注 */
  remark?: string;
}

/** 合同查询参数 */
export interface ContractQuery {
  /** 关键字 */
  keyword?: string;
  /** 合同类型 */
  contractType?: string;
  /** 合同状态 */
  status?: string;
  /** 负责人ID */
  principalId?: number;
  /** 部门ID */
  deptId?: number;
  /** 开始日期 */
  startDate?: string;
  /** 结束日期 */
  endDate?: string;
  /** 页码 */
  pageNum?: number;
  /** 每页数量 */
  pageSize?: number;
}

// ==================== API 函数 ====================

/**
 * 获取合同列表
 */
export function fetchContractList(params?: ContractQuery) {
  return request<SysContractInfo[]>({
    url: '/system/contract/list',
    method: 'get',
    params
  });
}

/**
 * 按负责人获取合同列表
 */
export function fetchContractListByPrincipal(principalId: number) {
  return request<SysContractInfo[]>({
    url: '/system/contract/listByPrincipal',
    method: 'get',
    params: { principalId }
  });
}

/**
 * 获取合同详情
 */
export function fetchContractDetail(id: number) {
  return request<SysContractInfo>({
    url: `/system/contract/${id}`,
    method: 'get'
  });
}

/**
 * 保存合同（新增或编辑）
 */
export function saveContract(data: SysContractInfo) {
  return request<string>({
    url: '/system/contract',
    method: data.id ? 'put' : 'post',
    data
  });
}

/**
 * 删除合同
 */
export function deleteContract(id: number) {
  return request<void>({
    url: `/system/contract/${id}`,
    method: 'delete'
  });
}

/**
 * 生成合同编号
 */
export function generateContractNo() {
  return request<string>({
    url: '/system/contract/generateNo',
    method: 'get'
  });
}

/**
 * 获取合同成员列表
 */
export function fetchContractMembers(contractId: number) {
  return request<SysContractMember[]>({
    url: `/system/contract/${contractId}/members`,
    method: 'get'
  });
}

/**
 * 添加合同成员
 */
export function addContractMember(data: SysContractMember) {
  return request<void>({
    url: '/system/contract/member',
    method: 'post',
    data
  });
}

/**
 * 删除合同成员
 */
export function deleteContractMember(id: number) {
  return request<void>({
    url: `/system/contract/member/${id}`,
    method: 'delete'
  });
}

/**
 * 获取合同统计
 */
export function fetchContractStatistics() {
  return request<{
    totalCount?: number;
    activeCount?: number;
    expiredCount?: number;
    totalAmount?: number;
    receivedAmount?: number;
    pendingAmount?: number;
  }>({
    url: '/system/contract/statistics',
    method: 'get'
  });
}

/**
 * 导出合同
 */
export function exportContract(params?: ContractQuery) {
  return request<Blob>({
    url: '/system/contract/export',
    method: 'post',
    data: params,
    responseType: 'blob'
  });
}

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

/**
 * 删除合同附件
 */
export function deleteContractFile(fileId: number) {
  return request<void>({
    url: `/system/contract/file/${fileId}`,
    method: 'delete'
  });
}

/**
 * 获取合同附件列表
 */
export function fetchContractFiles(contractId: number) {
  return request<
    {
      id: number;
      fileName: string;
      filePath: string;
      fileSize: number;
      uploadTime: string;
    }[]
  >({
    url: `/system/contract/${contractId}/files`,
    method: 'get'
  });
}

/**
 * 合同提醒设置 - 保存
 */
export function saveContractReminder(
  contractId: number,
  data: {
    reminderDays?: number;
    reminderEnabled?: boolean;
    reminderEmail?: string;
  }
) {
  return request<void>({
    url: `/system/contract/reminder/${contractId}`,
    method: 'post',
    data
  });
}

/**
 * 获取合同日志
 */
export function fetchContractLogs(contractId: number) {
  return request<
    {
      id: number;
      operation: string;
      operator: string;
      operateTime: string;
      details: string;
    }[]
  >({
    url: `/system/contract/${contractId}/logs`,
    method: 'get'
  });
}
