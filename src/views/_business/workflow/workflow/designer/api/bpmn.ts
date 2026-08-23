/**
 * BPMN 设计器 API
 */
import { request } from '@/service/request';

// ==================== 类型定义 ====================

export interface ModelRecord {
  id: number;
  name: string;
  key: string;
  description?: string;
  version: number;
  categoryId?: number;
  categoryName?: string;
  status: number;
  deploymentId?: string;
  createBy?: number;
  createByName?: string;
  createTime?: string;
  updateTime?: string;
}

export interface ModelVersion {
  id: number;
  version: number;
  createTime?: string;
  createBy?: number;
  createByName?: string;
}

export interface CategoryRecord {
  id: number;
  name: string;
  code?: string;
  parentId?: number;
  sort?: number;
}

// ==================== API 函数 ====================

/**
 * 获取模型列表
 */
export function getModelList(params?: {
  name?: string;
  categoryId?: number;
  page?: number;
  size?: number;
}) {
  return request<{ list: ModelRecord[]; total: number }>({
    url: '/flow/model/list',
    method: 'get',
    params,
  });
}

/**
 * 获取模型详情
 */
export function getModelDetail(id: number) {
  return request<ModelRecord>({
    url: `/flow/model/${id}`,
    method: 'get',
  });
}

/**
 * 获取模型XML
 */
export function getModelXml(id: number) {
  return request<string>({
    url: `/flow/model/${id}/xml`,
    method: 'get',
  });
}

/**
 * 创建模型
 */
export function createModel(data: {
  name: string;
  key: string;
  description?: string;
  categoryId?: number;
}) {
  return request<number>({
    url: '/flow/model/create',
    method: 'post',
    data,
  });
}

/**
 * 更新模型基本信息
 */
export function updateModel(id: number, data: {
  name?: string;
  description?: string;
  categoryId?: number;
}) {
  return request({
    url: `/flow/model/${id}`,
    method: 'put',
    data,
  });
}

/**
 * 保存模型XML
 */
export function saveModelXml(id: number, xml: string) {
  return request({
    url: `/flow/model/${id}/xml`,
    method: 'put',
    data: { xml },
  });
}

/**
 * 部署模型
 */
export function deployModel(id: number) {
  return request<string>({
    url: `/flow/model/${id}/deploy`,
    method: 'post',
  });
}

/**
 * 删除模型
 */
export function deleteModel(id: number) {
  return request({
    url: `/flow/model/${id}`,
    method: 'delete',
  });
}

/**
 * 获取模型版本历史
 */
export function getModelVersions(id: number) {
  return request<ModelVersion[]>({
    url: `/flow/model/${id}/versions`,
    method: 'get',
  });
}

/**
 * 导出模型
 */
export async function exportModel(id: number, filename?: string) {
  const xml = await getModelXml(id);
  const detail = await getModelDetail(id);
  
  const blob = new Blob([xml as unknown as string], { type: 'application/xml' });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filename || (detail as any)?.data?.name || 'model'}.bpmn`;
  link.click();
  window.URL.revokeObjectURL(url);
}

/**
 * 获取分类列表
 */
export function getModelCategoryList() {
  return request<CategoryRecord[]>({
    url: '/flow/model/category/list',
    method: 'get',
  });
}

/**
 * 创建分类
 */
export function createCategory(data: {
  name: string;
  code?: string;
  parentId?: number;
  sort?: number;
}) {
  return request<number>({
    url: '/flow/model/category',
    method: 'post',
    data,
  });
}

export default {
  getModelList,
  getModelDetail,
  getModelXml,
  createModel,
  updateModel,
  saveModelXml,
  deployModel,
  deleteModel,
  getModelVersions,
  exportModel,
  getModelCategoryList,
  createCategory,
};
