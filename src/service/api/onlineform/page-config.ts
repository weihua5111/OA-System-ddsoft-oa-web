/**
 * 页面配置模块 API
 * @description 提供页面配置和组件模板的 CRUD 功能
 */
import { request } from '@/service/request';
import type {
  PageConfig,
  PageConfigQuery,
  PageConfigPageResult,
  PageComponentTemplate,
  ComponentTree
} from './page-config-types';

// ============================================================
// 页面配置管理
// ============================================================

/** 查询页面配置列表 */
export function fetchPageConfigList(params?: PageConfigQuery) {
  return request<PageConfig[]>({
    url: '/fe/pageConfig/list',
    method: 'get',
    params
  });
}

/** 获取页面配置详情 */
export function fetchPageConfigDetail(id: string) {
  return request<PageConfig>({
    url: `/fe/pageConfig/${id}`,
    method: 'get'
  });
}

/** 分页查询页面配置 */
export function fetchPageConfigPage(params: PageConfigQuery) {
  return request<PageConfigPageResult>({
    url: '/fe/pageConfig/page',
    method: 'post',
    data: params
  });
}

/** 根据页面编码获取配置 */
export function fetchPageConfigByCode(pageCode: string) {
  return request<PageConfig>({
    url: `/fe/pageConfig/page/${pageCode}`,
    method: 'get'
  });
}

/** 创建页面配置 */
export function createPageConfig(data: PageConfig) {
  return request<PageConfig>({
    url: '/fe/pageConfig',
    method: 'post',
    data
  });
}

/** 更新页面配置 */
export function updatePageConfig(data: PageConfig) {
  return request<PageConfig>({
    url: `/fe/pageConfig/${data.id}`,
    method: 'put',
    data
  });
}

/** 删除页面配置 */
export function deletePageConfig(id: string) {
  return request<void>({
    url: `/fe/pageConfig/${id}`,
    method: 'delete'
  });
}

/** 批量删除页面配置 */
export function deletePageConfigBatch(ids: string[]) {
  return request<void>({
    url: '/fe/pageConfig/batchDelete',
    method: 'post',
    data: ids
  });
}

/** 保存页面组件配置 */
export function savePageComponents(pageCode: string, configData: Record<string, unknown>) {
  return request<PageConfig>({
    url: `/fe/pageConfig/page/${pageCode}`,
    method: 'post',
    data: { configData }
  });
}

/** 复制页面配置 */
export function copyPageConfig(id: string, newPageCode: string, newPageName: string) {
  return request<PageConfig>({
    url: `/fe/pageConfig/copy/${id}`,
    method: 'post',
    data: { pageCode: newPageCode, pageName: newPageName }
  });
}

// ============================================================
// 组件模板管理
// ============================================================

/** 查询组件模板列表 */
export function fetchComponentTemplateList(params?: Partial<PageComponentTemplate>) {
  return request<PageComponentTemplate[]>({
    url: '/fe/pageComponentTemplate/list',
    method: 'get',
    params
  });
}

/** 获取组件模板详情 */
export function fetchComponentTemplateDetail(id: string) {
  return request<PageComponentTemplate>({
    url: `/fe/pageComponentTemplate/${id}`,
    method: 'get'
  });
}

/** 根据组件编码获取模板 */
export function fetchComponentTemplateByCode(componentCode: string) {
  return request<PageComponentTemplate>({
    url: `/fe/pageComponentTemplate/code/${componentCode}`,
    method: 'get'
  });
}

/** 根据分类获取组件列表 */
export function fetchComponentTemplatesByCategory(category: string) {
  return request<PageComponentTemplate[]>({
    url: `/fe/pageComponentTemplate/category/${category}`,
    method: 'get'
  });
}

/** 获取组件树形结构 */
export function fetchComponentTree() {
  return request<Record<string, PageComponentTemplate[]>>({
    url: '/fe/pageComponentTemplate/tree',
    method: 'get'
  });
}

/** 创建组件模板 */
export function createComponentTemplate(data: PageComponentTemplate) {
  return request<PageComponentTemplate>({
    url: '/fe/pageComponentTemplate',
    method: 'post',
    data
  });
}

/** 更新组件模板 */
export function updateComponentTemplate(data: PageComponentTemplate) {
  return request<PageComponentTemplate>({
    url: `/fe/pageComponentTemplate/${data.id}`,
    method: 'put',
    data
  });
}

/** 删除组件模板 */
export function deleteComponentTemplate(id: string) {
  return request<void>({
    url: `/fe/pageComponentTemplate/${id}`,
    method: 'delete'
  });
}

/** 批量删除组件模板 */
export function deleteComponentTemplateBatch(ids: string[]) {
  return request<void>({
    url: '/fe/pageComponentTemplate/batchDelete',
    method: 'post',
    data: ids
  });
}

/** 更新组件排序 */
export function updateComponentTemplateSortNo(params: { ids: string[]; sortNos: number[] }) {
  return request<void>({
    url: '/fe/pageComponentTemplate/updateSortNo',
    method: 'post',
    data: params
  });
}
