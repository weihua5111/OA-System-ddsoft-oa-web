/**
 * 设计模板 API - 对接 flowengine-onlineform 后端
 * 后端路径: /designTemplate/*
 */
import { request } from '@/service/request';

// ==================== 类型定义 ====================

export interface DesignTemplate {
  id?: string;
  templateName: string;
  templateCode?: string;
  description?: string;
  category?: string;
  categoryName?: string;
  previewImages?: string;
  templateData: string;
  extraConfig?: string;
  isPublic?: string;
  isSystem?: string;
  useCount?: number;
  collectCount?: number;
  score?: number;
  status?: string;
  sourceFormId?: string;
  userId?: string;
  userName?: string;
  tenantId?: string;
  createBy?: string;
  createTime?: string;
  updateBy?: string;
  updateTime?: string;
  collected?: boolean;
}

export interface DesignTemplateQuery {
  templateName?: string;
  category?: string;
  isPublic?: string;
  status?: string;
  pageNo?: number;
  pageSize?: number;
}

export interface DesignTemplateCategory {
  id: string;
  categoryCode: string;
  categoryName: string;
  icon?: string;
  sortNo?: number;
}

export interface DesignTemplateSaveRequest {
  id?: string;
  templateName: string;
  templateCode?: string;
  description?: string;
  category?: string;
  previewImages?: string;
  templateData: string;
  extraConfig?: string;
  isPublic?: string;
  sourceFormId?: string;
}

export interface PageResult<T> {
  records: T[];
  total: number;
  pageNo: number;
  pageSize: number;
}

// ==================== API 函数 ====================

/**
 * 保存模板
 */
export async function saveTemplate(data: DesignTemplateSaveRequest) {
  return request<DesignTemplate>({
    url: '/designTemplate',
    method: 'post',
    data,
  });
}

/**
 * 获取我的模板列表
 */
export async function getMyTemplates() {
  return request<DesignTemplate[]>({
    url: '/designTemplate/list',
    method: 'get',
  });
}

/**
 * 获取公开模板列表
 */
export async function getPublicTemplates(params?: DesignTemplateQuery) {
  return request<DesignTemplate[]>({
    url: '/designTemplate/public',
    method: 'get',
    params,
  });
}

/**
 * 获取模板详情
 */
export async function getTemplateDetail(id: string) {
  return request<DesignTemplate>({
    url: `/designTemplate/${id}`,
    method: 'get',
  });
}

/**
 * 删除模板
 */
export async function deleteTemplate(id: string) {
  return request<void>({
    url: `/designTemplate/${id}`,
    method: 'delete',
  });
}

/**
 * 收藏/取消收藏模板
 */
export async function toggleCollect(id: string, isCollect: boolean) {
  return request<void>({
    url: '/designTemplate/collect',
    method: 'post',
    params: { id, isCollect },
  });
}

/**
 * 获取收藏的模板 */
export async function getCollectedTemplates() {
  return request<DesignTemplate[]>({
    url: '/designTemplate/collected',
    method: 'get',
  });
}

/**
 * 获取模板分类列表
 */
export async function getCategories() {
  return request<DesignTemplateCategory[]>({
    url: '/designTemplate/categories',
    method: 'get',
  });
}

/**
 * 分页查询模板
 */
export async function getTemplatePage(params: DesignTemplateQuery) {
  return request<PageResult<DesignTemplate>>({
    url: '/designTemplate/page',
    method: 'post',
    data: params,
  });
}

/**
 * 使用模板
 */
export async function useTemplate(id: string) {
  return request<DesignTemplate>({
    url: `/designTemplate/${id}/use`,
    method: 'post',
  });
}
