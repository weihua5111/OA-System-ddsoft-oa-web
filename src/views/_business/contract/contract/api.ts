/**
 * 合同管理模块 API 服务
 * Contract 模块
 *
 * 对接新后端: /system/contract (FlowEngine RuoYi-Vue-Plus-5.X)
 * @author chenweihua - 20260413 对接新后端
 */
import { request } from '@/service/request';
import type { ApiResult, PageResult } from '@/types/api/project';
import type {
  ChangeDiff,
  ChangeItem,
  ContractDashboardStatistics,
  ContractDetail,
  ContractFile,
  ContractMember,
  ContractQuery,
  ContractSettlementItem,
  ContractSettlementStats,
  ContractStatistics,
  ContractStatusItem,
  HealthIndicator,
  InvoiceItem,
  PaymentPlanItem,
  PaymentRecord,
  TaskComment,
  TaskItem,
  WorkOrderItem,
  YearContractData
} from './types';
import { mapBackendToContractDetail } from './types';

// API基础路径 - 对接新后端 /system/contract
const BASE_URL = '/system/contract';

/** ========== 合同管理接口 ========== */

/**
 * 获取合同列表（分页）
 * 新后端返回分页对象 { rows: [], total: number }
 */
export function fetchContractList(params: ContractQuery): Promise<ApiResult<ContractDetail[]>> {
  return request({
    url: `${BASE_URL}/list`,
    method: 'get',
    params: {
      ...params,
      pageNum: params.pageNum || params.pageNo,
      pageSize: params.pageSize
    }
  });
}

/**
 * 获取合同列表（带分页信息）
 */
export function fetchContractListWithPage(params: ContractQuery): Promise<ApiResult<PageResult<ContractDetail>>> {
  return request({
    url: `${BASE_URL}/list`,
    method: 'get',
    params: {
      ...params,
      pageNum: params.pageNum || params.pageNo,
      pageSize: params.pageSize
    }
  });
}

/**
 * 获取合同详情
 */
export function fetchContractDetail(id: string): Promise<ApiResult<ContractDetail>> {
  return request({
    url: `${BASE_URL}/${id}`,
    method: 'get'
  });
}

/**
 * 保存合同（新增/编辑）
 * 新后端: POST 新增, PUT 更新
 */
export function saveContract(data: Record<string, unknown>): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}`,
    method: data.id ? 'put' : 'post',
    data
  });
}

/**
 * 删除合同
 */
export function deleteContract(id: string): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/${id}`,
    method: 'delete'
  });
}

/**
 * 批量删除合同
 */
export function batchDeleteContract(ids: string): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/${ids}`,
    method: 'delete'
  });
}

/**
 * 获取合同编号 - 新后端 /system/contract/generateNo
 */
export function fetchContractNo(): Promise<ApiResult<string>> {
  return request({
    url: `${BASE_URL}/generateNo`,
    method: 'get'
  });
}

/** ========== 合同首页接口 ========== */

/**
 * 获取合同首页统计数据
 */
export function fetchContractDashboard(): Promise<ApiResult<ContractDashboardStatistics>> {
  return request({
    url: `${BASE_URL}/statistics`,
    method: 'get'
  });
}

/**
 * 获取合同财务数据（按季度）
 */
export function fetchContractPrice(quarter?: number): Promise<ApiResult<ContractStatistics>> {
  return request({
    url: `${BASE_URL}/statistics/price`,
    method: 'get',
    params: { quarter }
  });
}

/**
 * 获取年度合同量
 */
export function fetchYearContractCount(year?: string): Promise<ApiResult<YearContractData>> {
  return request({
    url: `${BASE_URL}/statistics/yearCount`,
    method: 'get',
    params: { year }
  });
}

/**
 * 获取合同健康度指标
 */
export function fetchHealthIndicator(year?: string): Promise<ApiResult<HealthIndicator[]>> {
  return request({
    url: `${BASE_URL}/statistics/health`,
    method: 'get',
    params: { year }
  });
}

/**
 * 获取合同状态统计列表
 */
export function fetchContractStatusList(): Promise<ApiResult<ContractStatusItem[]>> {
  return request({
    url: `${BASE_URL}/statistics/status`,
    method: 'get'
  });
}

/** ========== 付款计划接口 ========== */

/**
 * 获取付款计划列表
 */
export function fetchPaymentPlanList(contractId: string): Promise<ApiResult<PaymentPlanItem[]>> {
  return request({
    url: `${BASE_URL}/paymentPlan/${contractId}`,
    method: 'get'
  });
}

/**
 * 保存付款计划
 */
export function savePaymentPlan(data: PaymentPlanItem & { contractId: string }): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/paymentPlan/${data.contractId}`,
    method: 'post',
    data
  });
}

/**
 * 删除付款计划
 */
export function deletePaymentPlan(id: string): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/paymentPlan/${id}`,
    method: 'delete'
  });
}

/** ========== 付款记录接口 ========== */

/**
 * 获取付款记录列表
 */
export function fetchPaymentRecordList(contractId: string): Promise<ApiResult<PaymentRecord[]>> {
  return request({
    url: `${BASE_URL}/paymentRecord/${contractId}`,
    method: 'get'
  });
}

/**
 * 添加付款记录
 */
export function addPaymentRecord(data: PaymentRecord): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/paymentRecord`,
    method: 'post',
    data
  });
}

/**
 * 删除付款记录
 */
export function deletePaymentRecord(id: string): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/paymentRecord/${id}`,
    method: 'delete'
  });
}

/** ========== 文件上传接口 ========== */

/**
 * 上传合同附件
 */
export function uploadContractFile(
  file: File,
  contractId?: string
): Promise<
  ApiResult<{
    name: string;
    url: string;
    relativeUrl: string;
  }>
> {
  const formData = new FormData();
  formData.append('file', file);
  if (contractId) {
    formData.append('contractId', contractId);
  }
  formData.append('direName', 'contract');

  return request({
    url: `${BASE_URL}/file/upload`,
    method: 'post',
    data: formData,
    headers: {
      'Content-Type': 'multipart/form-data'
    }
  });
}

/**
 * 删除合同附件
 */
export function deleteContractFile(fileId: string): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/file/${fileId}`,
    method: 'delete'
  });
}

/** ========== 项目相关接口 ========== */

/**
 * 获取项目列表（用于合同关联项目）
 */
export function fetchProjectList(): Promise<ApiResult<Array<{ id: string; name: string }>>> {
  return request({
    url: '/oa/project/list',
    method: 'get'
  });
}

/** ========== 合同列表接口 ========== */

/**
 * 获取合同列表（简单列表，用于下拉选择）
 */
export function fetchSimpleContractList(): Promise<ApiResult<ContractDetail[]>> {
  return request({
    url: `${BASE_URL}/list`,
    method: 'get',
    params: { pageSize: 100 }
  });
}

/** ========== 发票管理接口 ========== */

/**
 * 获取发票列表
 */
export function fetchInvoiceList(contractId: string): Promise<ApiResult<InvoiceItem[]>> {
  return request({
    url: `${BASE_URL}/invoice/${contractId}`,
    method: 'get'
  });
}

/**
 * 保存发票
 */
export function saveInvoice(data: InvoiceItem): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/invoice`,
    method: 'post',
    data
  });
}

/**
 * 删除发票
 */
export function deleteInvoice(id: string): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/invoice/${id}`,
    method: 'delete'
  });
}

/** ========== 合同任务接口 ========== */

/**
 * 获取任务列表
 */
export function fetchTaskList(contractId: string): Promise<ApiResult<TaskItem[]>> {
  return request({
    url: `${BASE_URL}/task/${contractId}`,
    method: 'get'
  });
}

/**
 * 保存任务
 */
export function saveTask(data: TaskItem): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/task`,
    method: 'post',
    data
  });
}

/**
 * 删除任务
 */
export function deleteTask(id: string): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/task/${id}`,
    method: 'delete'
  });
}

/**
 * 更新任务状态
 */
export function updateTaskStatus(id: string, status: string): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/task/${id}/status`,
    method: 'put',
    data: { status }
  });
}

/**
 * 获取任务评论列表
 */
export function fetchTaskCommentList(taskId: string): Promise<ApiResult<TaskComment[]>> {
  return request({
    url: `${BASE_URL}/task/${taskId}/comment`,
    method: 'get'
  });
}

/**
 * 添加任务评论
 */
export function addTaskComment(data: TaskComment): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/task/${data.taskId}/comment`,
    method: 'post',
    data
  });
}

/** ========== 合同工单接口 ========== */

/**
 * 获取工单列表
 */
export function fetchWorkOrderList(contractId: string): Promise<ApiResult<WorkOrderItem[]>> {
  return request({
    url: `${BASE_URL}/workOrder/${contractId}`,
    method: 'get'
  });
}

/**
 * 保存工单
 */
export function saveWorkOrder(data: WorkOrderItem): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/workOrder`,
    method: 'post',
    data
  });
}

/**
 * 删除工单
 */
export function deleteWorkOrder(id: string): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/workOrder/${id}`,
    method: 'delete'
  });
}

/**
 * 评价工单
 */
export function evaluateWorkOrder(id: string, score: number, comment: string): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/workOrder/${id}/evaluate`,
    method: 'post',
    data: { score, comment }
  });
}

/** ========== 合同变更接口 ========== */

/**
 * 获取变更列表
 */
export function fetchChangeList(contractId: string): Promise<ApiResult<ChangeItem[]>> {
  return request({
    url: `${BASE_URL}/change/${contractId}`,
    method: 'get'
  });
}

/**
 * 获取变更详情
 */
export function fetchChangeDetail(id: string): Promise<ApiResult<ChangeItem & { diffList: ChangeDiff[] }>> {
  return request({
    url: `${BASE_URL}/change/detail/${id}`,
    method: 'get'
  });
}

/**
 * 保存变更
 */
export function saveChange(data: ChangeItem): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/change`,
    method: 'post',
    data
  });
}

/**
 * 删除变更
 */
export function deleteChange(id: string): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/change/${id}`,
    method: 'delete'
  });
}

/**
 * 提交变更
 */
export function submitChange(id: string): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/change/${id}/submit`,
    method: 'post'
  });
}

/**
 * 审批变更
 */
export function approveChange(id: string, approved: boolean, comment: string): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/change/${id}/approve`,
    method: 'post',
    data: { approved, comment }
  });
}

/** ========== 合同结算接口（扩展）========== */

/**
 * 获取结算列表
 */
export function fetchSettlementList(contractId: string): Promise<ApiResult<ContractSettlementItem[]>> {
  return request({
    url: `${BASE_URL}/settlement/${contractId}`,
    method: 'get'
  });
}

/**
 * 获取结算统计数据
 */
export function fetchSettlementStats(contractId: string): Promise<ApiResult<ContractSettlementStats>> {
  return request({
    url: `${BASE_URL}/settlement/${contractId}/stats`,
    method: 'get'
  });
}

/**
 * 保存结算
 */
export function saveSettlement(data: ContractSettlementItem): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/settlement`,
    method: 'post',
    data
  });
}

/**
 * 删除结算
 */
export function deleteSettlement(id: string): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/settlement/${id}`,
    method: 'delete'
  });
}

/**
 * 提交结算
 */
export function submitSettlement(id: string): Promise<ApiResult<void>> {
  return request({
    url: `${BASE_URL}/settlement/${id}/submit`,
    method: 'post'
  });
}
