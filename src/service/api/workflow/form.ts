/**
 * 工作流表单API
 * 
 * API前缀: /flow/form
 */
import { request } from '@/service/request';

// ==================== 类型定义 ====================

/** 表单记录 */
export interface FormRecord {
  id: number;
  name: string;
  code: string;
  version: number;
  status: number;
  json?: string;
  remark?: string;
  createBy?: number;
  createByName?: string;
  createTime?: string;
  updateTime?: string;
}

/** 表单版本 */
export interface FormVersion {
  id: number;
  version: number;
  json?: string;
  remark?: string;
  createTime?: string;
  isCurrent?: boolean;
}

/** 表单分类 */
export interface FormCategory {
  id: number;
  name: string;
  code?: string;
  parentId?: number;
  sort?: number;
}

/** 保存表单请求 */
export interface SaveFormRequest {
  id?: number;
  name: string;
  code: string;
  json: string;
  remark?: string;
}

/** 导入表单请求 */
export interface ImportFormRequest {
  name: string;
  code: string;
  json: string;
  remark?: string;
}

// ==================== 表单管理 API ====================

/**
 * 获取表单列表
 * @description 分页获取表单列表
 */
export function getFormList(params?: {
  name?: string;
  status?: number;
  page?: number;
  size?: number;
}) {
  return request<{
    list: FormRecord[];
    total: number;
  }>({
    url: '/flow/form/list',
    method: 'get',
    params,
  });
}

/**
 * 获取表单详情
 * @description 获取单个表单的详细信息
 */
export function getFormDetail(id: number) {
  return request<FormRecord>({
    url: `/flow/form/${id}`,
    method: 'get',
  });
}

/**
 * 获取表单JSON
 * @description 获取表单的设计JSON配置
 */
export function getFormJson(id: number) {
  return request<{ json: string }>({
    url: `/flow/form/${id}/json`,
    method: 'get',
  });
}

/**
 * 保存表单
 * @description 保存或更新表单
 */
export function saveForm(data: SaveFormRequest) {
  return request<number>({
    url: '/flow/form/save',
    method: 'post',
    data,
  });
}

/**
 * 保存为新版本
 * @description 将表单保存为新版本
 */
export function saveFormNewVersion(data: SaveFormRequest) {
  return request<number>({
    url: '/flow/form/saveVersion',
    method: 'post',
    data,
  });
}

/**
 * 删除表单
 * @description 删除指定的表单
 */
export function deleteForm(id: number) {
  return request({
    url: `/flow/form/${id}`,
    method: 'delete',
  });
}

/**
 * 部署表单
 * @description 部署表单使其可用
 */
export function deployForm(id: number) {
  return request({
    url: `/flow/form/${id}/deploy`,
    method: 'post',
  });
}

/**
 * 获取表单版本历史
 * @description 获取表单的所有版本记录
 */
export function getFormVersions(id: number) {
  return request<FormVersion[]>({
    url: `/flow/form/${id}/versions`,
    method: 'get',
  });
}

/**
 * 获取已部署表单列表
 * @description 获取所有已部署的表单
 */
export function getDeployedFormList() {
  return request<FormRecord[]>({
    url: '/flow/form/deployed',
    method: 'get',
  });
}

/**
 * 获取所有表单编码
 * @description 获取所有表单的编码列表
 */
export function getFormCodes() {
  return request<{ code: string; name: string }[]>({
    url: '/flow/form/codes',
    method: 'get',
  });
}

/**
 * 检查编码唯一性
 * @description 检查表单编码是否已存在
 */
export function checkFormCode(code: string, excludeId?: number) {
  return request<boolean>({
    url: '/flow/form/checkCode',
    method: 'get',
    params: { code, excludeId },
  });
}

/**
 * 导出表单JSON
 * @description 导出表单的JSON配置文件
 */
export async function exportFormJson(id: number, filename?: string) {
  const res = await request({
    url: `/flow/form/${id}/export`,
    method: 'get',
    responseType: 'blob',
  }) as unknown as Blob;
  
  const url = window.URL.createObjectURL(res);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filename || 'form'}.json`;
  link.click();
  window.URL.revokeObjectURL(url);
}

/**
 * 导入表单
 * @description 从JSON导入表单
 */
export function importForm(data: ImportFormRequest) {
  return request<number>({
    url: '/flow/form/import',
    method: 'post',
    data,
  });
}

/**
 * 预览表单
 * @description 预览表单在不同模式下的效果
 */
export function previewForm(id: number, mode: 'add' | 'edit' | 'view' = 'edit') {
  return request<string>({
    url: `/flow/form/preview/${id}`,
    method: 'get',
    params: { mode },
  });
}

// ==================== 流程定义 API ====================

/**
 * 获取流程分类列表
 * @description 获取所有流程分类
 */
export function getCategoryList() {
  return request<FormCategory[]>({
    url: '/flow/definition/category/list',
    method: 'get',
  });
}

/**
 * 获取流程定义列表
 * @description 分页获取流程定义列表
 */
export function getProcessList(params?: {
  name?: string;
  key?: string;
  categoryId?: number;
  page?: number;
  size?: number;
}) {
  return request<{
    list: FormRecord[];
    total: number;
  }>({
    url: '/flow/definition/list',
    method: 'get',
    params,
  });
}

/**
 * 获取流程定义详情
 * @description 获取流程定义的详细信息
 */
export function getProcessDetail(id: string) {
  return request({
    url: `/flow/definition/${id}`,
    method: 'get',
  });
}

/**
 * 获取流程XML
 * @description 获取流程定义的XML文件
 */
export function getProcessXml(id: string) {
  return request<string>({
    url: `/flow/definition/${id}/xml`,
    method: 'get',
  });
}

/**
 * 挂起流程
 * @description 挂起指定的流程定义
 */
export function suspendProcess(id: string) {
  return request({
    url: `/flow/definition/${id}/suspend`,
    method: 'put',
  });
}

/**
 * 激活流程
 * @description 激活已挂起的流程定义
 */
export function activateProcess(id: string) {
  return request({
    url: `/flow/definition/${id}/activate`,
    method: 'put',
  });
}

// ==================== 流程实例 API ====================

/**
 * 获取我的流程列表
 * @description 分页获取当前用户发起的流程列表
 */
export function getMyProcessList(params?: {
  name?: string;
  sn?: string;
  fromdate?: string;
  todate?: string;
  page?: number;
  size?: number;
}) {
  return request<{
    list: Record<string, unknown>[];
    total: number;
  }>({
    url: '/flow/instance/my',
    method: 'get',
    params,
  });
}

/**
 * 启动流程
 * @description 启动一个新的流程实例
 */
export function startProcess(data: {
  processKey: string;
  businessKey?: string;
  variables?: Record<string, any>;
  formData?: Record<string, any>;
}) {
  return request<string>({
    url: '/flow/instance/start',
    method: 'post',
    data,
  });
}

/**
 * 获取流程实例详情
 * @description 获取流程实例的详细信息
 */
export function getProcessInstance(id: string) {
  return request({
    url: `/flow/instance/${id}`,
    method: 'get',
  });
}

/**
 * 取消流程
 * @description 取消指定的流程实例
 */
export function cancelProcess(id: string, reason?: string) {
  return request({
    url: `/flow/instance/${id}/cancel`,
    method: 'delete',
    data: { reason },
  });
}

/**
 * 获取流程追溯
 * @description 获取流程实例的追溯信息（时间线）
 */
export function getProcessTrace(id: string) {
  return request({
    url: `/flow/instance/${id}/trace`,
    method: 'get',
  });
}

/**
 * 获取发起表单
 * @description 根据流程Key获取发起表单配置
 */
export function getStartForm(processKey: string) {
  return request<string>({
    url: `/flow/instance/start/form/${processKey}`,
    method: 'get',
  });
}

// ==================== 导出 ====================

export const formApi = {
  // 表单
  getFormList,
  getFormDetail,
  getFormJson,
  saveForm,
  saveFormNewVersion,
  deleteForm,
  deployForm,
  getFormVersions,
  getDeployedFormList,
  getFormCodes,
  checkFormCode,
  exportFormJson,
  importForm,
  previewForm,
  
  // 流程定义
  getCategoryList,
  getProcessList,
  getProcessDetail,
  getProcessXml,
  suspendProcess,
  activateProcess,
  
  // 流程实例
  getMyProcessList,
  startProcess,
  getProcessInstance,
  cancelProcess,
  getProcessTrace,
  getStartForm,
};

export default formApi;
