/**
 * 人员管理 API（新增版）
 * 对接后端: D:\20250122\oa\flowengine-reborn\RuoYi-Vue-Plus-5.X
 * FlowEngine - 员工档案 / 工资管理 / 合同管理 / 个人档案
 * @author chenweihua
 */

import { request } from '@/service/request';
import { assertUploadableFormData } from '@/utils/upload-guard';
import { uploadFile } from '@/service/api/system/personal-setting';
import type {
  ContractFilePO,
  ContractFormData,
  ContractListVO,
  ContractPO,
  ContractQuery,
  ContractStatsVO,
  EmployeeFamilyPO,
  EmployeePO,
  EmployeeQuery,
  EmployeeStatsVO,
  EmployeeWorkPO,
  ImportResult,
  PersonnelStatsVO,
  UserArchiveVO,
  WageItemPO,
  WagePO,
  WageQuery
} from '@/types/api/personnel';

/**
 * 员工教育经历 PO。
 * 全局 `@/types/api/personnel` 尚未导出该类型（该文件在本分区禁改），
 * 按同文件 EmployeeWorkPO / EmployeeFamilyPO 的契约在 service 层补齐。
 */
export interface EmployeeEducationPO {
  id?: string;
  employeeId?: string;
  /** 学校名称 */
  schoolName?: string;
  /** 专业 */
  major?: string;
  /** 学历 */
  education?: string;
  /** 学位 */
  degree?: string;
  /** 开始日期 */
  startDate?: string;
  /** 结束日期 */
  endDate?: string;
  /** 学习形式 */
  studyType?: string;
  /** 描述 */
  description?: string;
  sortOrder?: number;
  createBy?: string;
  createTime?: string;
  updateBy?: string;
  updateTime?: string;
  delFlag?: string;
  tenantCode?: string;
  [key: string]: unknown;
}

/**
 * 员工档案 API
 * 后端: /fe/personnel/employee/*
 */

export const PERSONNEL_BASE_URL = '/fe/personnel';

/** 员工档案列表（分页） */
export function fetchEmployeePage(data: EmployeeQuery) {
  return request<{
    list: EmployeePO[];
    totalCount: number;
    pageNum: number;
    pageSize: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  }>({
    url: '/fe/personnel/employee/page',
    method: 'post',
    data
  });
}

/** 员工档案列表 */
export function fetchEmployeeList(params?: EmployeeQuery) {
  return request<EmployeePO[]>({
    url: '/fe/personnel/employee/list',
    method: 'post',
    data: params
  });
}

/** 员工档案详情 */
export function fetchEmployee(id: string) {
  return request<EmployeePO>({
    url: `/fe/personnel/employee/${id}`,
    method: 'get'
  });
}

/** 员工综合档案详情 */
export function fetchEmployeeDetail(id: string) {
  return request<{
    baseInfo: EmployeePO;
    workList: EmployeeWorkPO[];
    familyList: EmployeeFamilyPO[];
    educationList: EmployeeEducationPO[];
    userId: number;
    userInfo: any;
  }>({
    url: `/fe/personnel/employee/detail/${id}`,
    method: 'get'
  });
}

/** 保存员工档案 */
export function saveEmployee(data: {
  employee: Partial<EmployeePO>;
  workList?: EmployeeWorkPO[];
  familyList?: EmployeeFamilyPO[];
}) {
  return request<void>({
    url: '/fe/personnel/employee',
    method: 'post',
    data
  });
}

/** 更新员工档案 */
export function updateEmployee(id: string, data: Partial<EmployeePO>) {
  return request<void>({
    url: `/fe/personnel/employee/${id}`,
    method: 'put',
    data
  });
}

/** 删除员工档案 */
export function deleteEmployee(id: string) {
  return request<void>({
    url: `/fe/personnel/employee/${id}`,
    method: 'delete'
  });
}

/** 批量删除员工档案 */
export function deleteEmployees(ids: string[]) {
  return request<void>({
    url: '/fe/personnel/employee/batch',
    method: 'delete',
    data: ids
  });
}

/**
 * 员工统计 API
 */

/** 员工统计 */
export function fetchEmployeeStats() {
  return request<EmployeeStatsVO>({
    url: '/fe/personnel/employee/stats',
    method: 'get'
  });
}

/** 人事统计（首頁仪表盘） */
export function fetchPersonnelStats() {
  return request<PersonnelStatsVO>({
    url: '/fe/personnel/stats',
    method: 'get'
  });
}

/**
 * 工作经历 API
 */

/** 员工工作经历列表 */
export function fetchEmployeeWork(employeeId: string) {
  return request<EmployeeWorkPO[]>({
    url: `/fe/personnel/employee/${employeeId}/work`,
    method: 'get'
  });
}

/** 保存工作经历 */
export function saveEmployeeWork(data: Partial<EmployeeWorkPO>) {
  return request<void>({
    url: '/fe/personnel/employee/work',
    method: 'post',
    data
  });
}

/** 删除工作经历 */
export function deleteEmployeeWork(id: string) {
  return request<void>({
    url: `/fe/personnel/employee/work/${id}`,
    method: 'delete'
  });
}

/**
 * 家庭成员 API
 */

/** 员工家庭成员列表 */
export function fetchEmployeeFamily(employeeId: string) {
  return request<EmployeeFamilyPO[]>({
    url: `/fe/personnel/employee/${employeeId}/family`,
    method: 'get'
  });
}

/** 保存家庭成员 */
export function saveEmployeeFamily(data: Partial<EmployeeFamilyPO>) {
  return request<void>({
    url: '/fe/personnel/employee/family',
    method: 'post',
    data
  });
}

/** 删除家庭成员 */
export function deleteEmployeeFamily(id: string) {
  return request<void>({
    url: `/fe/personnel/employee/family/${id}`,
    method: 'delete'
  });
}

/**
 * 学历信息 API
 */

/** 员工学历列表 */
export function fetchEmployeeEducation(employeeId: string) {
  return request<EmployeeEducationPO[]>({
    url: `/fe/personnel/employee/${employeeId}/education`,
    method: 'get'
  });
}

/** 学历详情 */
export function fetchEducation(id: string) {
  return request<EmployeeEducationPO>({
    url: `/fe/personnel/employee/education/${id}`,
    method: 'get'
  });
}

/** 保存学历 */
export function saveEducation(data: Partial<EmployeeEducationPO>) {
  return request<void>({
    url: '/fe/personnel/employee/education',
    method: 'post',
    data
  });
}

/** 删除学历 */
export function deleteEducation(id: string) {
  return request<void>({
    url: `/fe/personnel/employee/education/${id}`,
    method: 'delete'
  });
}

/**
 * 合同 API
 * 后端: /fe/personnel/emp-contract/*
 */

/** 合同列表（分页） */
export function fetchContractList(data: ContractQuery) {
  return request<{
    contractList: ContractPO[];
    totalCount: number;
    pageNum: number;
    pageSize: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  }>({
    url: '/fe/personnel/emp-contract/page',
    method: 'post',
    data
  });
}

/** 合同列表 */
export function fetchContractListSimple(params?: ContractQuery) {
  return request<ContractPO[]>({
    url: '/fe/personnel/emp-contract/list',
    method: 'post',
    data: params
  });
}

/** 合同统计 */
export function fetchContractStats() {
  return request<ContractStatsVO>({
    url: '/fe/personnel/emp-contract/stats',
    method: 'get'
  });
}

/** 合同详情 */
export function fetchContractDetail(id: string) {
  return request<{
    baseInfo: any;
    countdown: any;
    employeeInfo: any;
  }>({
    url: `/fe/personnel/emp-contract/${id}/detail`,
    method: 'get'
  });
}

/** 合同详情（基础） */
export function fetchContract(id: string) {
  return request<ContractPO>({
    url: `/fe/personnel/emp-contract/${id}`,
    method: 'get'
  });
}

/** 创建合同 */
export function createContract(data: Partial<ContractPO>) {
  return request<string>({
    url: '/fe/personnel/emp-contract',
    method: 'post',
    data
  });
}

/** 更新合同 */
export function updateContract(id: string, data: Partial<ContractPO>) {
  return request<void>({
    url: `/fe/personnel/emp-contract/${id}`,
    method: 'put',
    data
  });
}

/** 删除合同 */
export function deleteContract(id: string) {
  return request<void>({
    url: `/fe/personnel/emp-contract/${id}`,
    method: 'delete'
  });
}

/** 合同签订 */
export function signContract(id: string, data?: { signature?: string; signBy?: string; signByName?: string }) {
  return request<void>({
    url: `/fe/personnel/emp-contract/${id}/sign`,
    method: 'post',
    data
  });
}

/** 合同终止 */
export function terminateContract(data: {
  contractId: string;
  terminateReason: string;
  terminateBy?: string;
  terminateByName?: string;
}) {
  return request<void>({
    url: `/fe/personnel/emp-contract/${data.contractId}/terminate`,
    method: 'post',
    data
  });
}

/** 合同到期倒计时 */
export function calculateContractCountdown(endDate: string) {
  return request<{
    daysRemaining: number;
    hoursRemaining: number;
    isExpired: boolean;
    isWarning: boolean;
    warningDays: number;
    countdownText: string;
  }>({
    url: '/fe/personnel/emp-contract/countdown',
    method: 'get',
    params: { endDate }
  });
}

/** 员工合同列表 */
export function fetchEmployeeContracts(employeeId: string) {
  return request<ContractPO[]>({
    url: `/fe/personnel/employee/${employeeId}/contract/list`,
    method: 'get'
  });
}

/**
 * 合同管理 (RESTful)
 * 后端: /system/contract/*
 */

/** 合同文件列表 */
export function fetchContractFiles(contractId: string) {
  return request<ContractFilePO[]>({
    url: `/system/contract/${contractId}/files`,
    method: 'get'
  });
}

/** 上传合同文件 */
export async function uploadContractFile(contractId: string, data: FormData) {
  // 20261123-chenweihua：文件本体统一走 /admin/file_upload/direct，这里只做业务登记
  const file = data.get('file') as File;
  const info: any = await uploadFile(file, 'contract');
  return request<ContractFilePO>({
    url: `/system/contract/file/upload`,
    method: 'post',
    params: {
      fileName: info?.fileName || file?.name,
      fileHref: info?.fileHref,
      contractId: contractId || undefined
    }
  });
}

/** 删除合同文件 */
export function deleteContractFile(fileId: string) {
  return request<void>({
    url: `/system/contract/file/${fileId}`,
    method: 'delete'
  });
}

/** 合同列表（RESTful） */
export function fetchContractListRestful(params?: ContractQuery) {
  return request<ContractListVO>({
    url: '/system/contract/list',
    method: 'post',
    data: params
  });
}

/** 合同详情（RESTful） */
export function fetchContractDetailRestful(id: string) {
  return request<any>({
    url: `/system/contract/${id}`,
    method: 'get'
  });
}

/** 创建合同（RESTful） */
export function createContractRestful(data: ContractFormData) {
  return request<string>({
    url: '/system/contract',
    method: 'post',
    data
  });
}

/** 更新合同（RESTful） */
export function updateContractRestful(id: string, data: ContractFormData) {
  return request<void>({
    url: `/system/contract/${id}`,
    method: 'put',
    data
  });
}

/** 删除合同（RESTful） */
export function deleteContractRestful(id: string) {
  return request<void>({
    url: `/system/contract/${id}`,
    method: 'delete'
  });
}

/** 签订合同（RESTful） */
export function signContractRestful(id: string, data?: { signature?: string }) {
  return request<void>({
    url: `/system/contract/${id}/sign`,
    method: 'post',
    data
  });
}

/** 导出合同Excel */
export function exportContractExcel(params?: ContractQuery) {
  return request<Blob, 'blob'>({
    url: '/system/contract/export',
    method: 'post',
    data: params,
    responseType: 'blob'
  });
}

/**
 * 工资单 API
 * 后端: /fe/personnel/wage/*
 */

/** 工资单列表 */
export function fetchWageList(params?: WageQuery) {
  return request<WagePO[]>({
    url: '/fe/personnel/wage/list',
    method: 'post',
    data: params
  });
}

/** 工资单详情 */
export function fetchWage(id: string) {
  return request<WagePO>({
    url: `/fe/personnel/wage/${id}`,
    method: 'get'
  });
}

/** 保存工资单 */
export function saveWage(data: { wage: Partial<WagePO>; items?: WageItemPO[] }) {
  return request<void>({
    url: '/fe/personnel/wage',
    method: 'post',
    data
  });
}

/** 发布工资单 */
export function publishWage(id: string) {
  return request<void>({
    url: `/fe/personnel/wage/${id}/publish`,
    method: 'put'
  });
}

/** 删除工资单 */
export function deleteWage(id: string) {
  return request<void>({
    url: `/fe/personnel/wage/${id}`,
    method: 'delete'
  });
}

/** 工资单统计 */
export function fetchWageStats() {
  return request<{
    totalCount: number;
    publishedCount: number;
    draftCount: number;
    totalAmount: number;
    totalEmployeeCount: number;
  }>({
    url: '/fe/personnel/wage/stats',
    method: 'get'
  });
}

/**
 * 工资明细 API
 */

/** 工资明细列表（按工资单） */
export function fetchWageItems(wageId: string) {
  return request<WageItemPO[]>({
    url: `/fe/personnel/wage/${wageId}/item/list`,
    method: 'get'
  });
}

/** 工资明细列表（按员工） */
export function fetchEmployeeWages(employeeId: string) {
  return request<WageItemPO[]>({
    url: `/fe/personnel/employee/${employeeId}/wage/list`,
    method: 'get'
  });
}

/** 保存工资明细（批量） */
export function saveWageItems(items: Partial<WageItemPO>[]) {
  return request<void>({
    url: '/fe/personnel/wage/item/batch',
    method: 'post',
    data: { items }
  });
}

/** 保存单条工资明细 */
export function saveWageItem(data: Partial<WageItemPO>) {
  return request<void>({
    url: '/fe/personnel/wage/item',
    method: 'post',
    data
  });
}

/** 删除工资明细 */
export function deleteWageItem(id: string) {
  return request<void>({
    url: `/fe/personnel/wage/item/${id}`,
    method: 'delete'
  });
}

/**
 * 批量导入导出 API
 */

/** 批量导入员工 */
export function batchImportEmployees(data: {
  items: Array<{
    personnelName: string;
    loginName?: string;
    no?: string;
    gender?: string;
    phone?: string;
    email?: string;
    idCard?: string;
    birthday?: string;
    nation?: string;
    nativePlace?: string;
    maritalStatus?: string;
    departmentName?: string;
    postName?: string;
    entryDate?: string;
    onJobStatus?: string;
    contractType?: string;
    contractStart?: string;
    contractEnd?: string;
    salary?: number;
    education?: string;
    graduateSchool?: string;
    major?: string;
  }>;
  overwriteMode?: boolean;
  validateOnly?: boolean;
}) {
  // 20261126-chenweihua：视图层实际传 FormData（Excel 文件），上传前拦截可执行文件
  if (data instanceof FormData) {
    assertUploadableFormData(data);
  }
  return request<ImportResult>({
    url: '/fe/personnel/employee/import',
    method: 'post',
    data
  });
}

/** 导出员工Excel */
export function exportEmployees(data: EmployeeQuery) {
  return request<Blob, 'blob'>({
    url: '/fe/personnel/employee/export',
    method: 'post',
    data,
    responseType: 'blob'
  });
}

/** 下载员工导入模板 */
export function downloadEmployeeTemplate() {
  return request<Blob, 'blob'>({
    url: '/fe/personnel/employee/template',
    method: 'get',
    responseType: 'blob'
  });
}

/** 导出工资单Excel */
export function exportWage(id: string) {
  return request<Blob, 'blob'>({
    url: `/fe/personnel/wage/${id}/export`,
    method: 'get',
    responseType: 'blob'
  });
}

/** 获取工资导入模板 */
export function getWageImportTemplate() {
  return request<Blob, 'blob'>({
    url: '/fe/personnel/wage/template',
    method: 'get',
    responseType: 'blob'
  });
}

/**
 * 部门树 API
 */

/** 获取部门树（联动选择器用） */
export function fetchDeptTree(companyId?: number) {
  return request<
    Array<{
      id: number;
      name: string;
      parentId: number;
      children?: any[];
    }>
  >({
    url: '/system/dept/treeselect',
    method: 'get',
    params: { companyId }
  });
}
