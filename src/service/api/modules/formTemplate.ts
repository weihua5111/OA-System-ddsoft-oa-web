/**
 * 表单模板管理 API 服务
 * FlowEngine 社区 OA 模块 - 表单模板管理
 * 基于前端 formDesign.js + formDesignGroup.js API 设计
 * 生成时间: 2026-04-02
 */
import { request } from '@/service/request';
import type {
  FormTemplateItem,
  FormTemplateDetail,
  FormTemplateQuery,
  FormTemplateSaveParams,
  FormCategoryItem,
  FormCategoryTreeNode,
  FormCategorySaveParams,
  FormField,
  FormVersionHistory,
  FormDataRecord,
} from '@/types/api/formTemplate';

/**
 * ========== 表单模板（Form Template）API ==========
 */

/**
 * 分页查询表单模板
 */
export function fetchFormTemplatePage(params?: FormTemplateQuery) {
  return request<{ data: FormTemplateItem[]; totalCount: number }>({
    url: '/community/oa/formTemplate/page',
    method: 'post',
    data: params
  });
}

/**
 * 获取表单模板详情
 */
export function fetchFormTemplateDetail(formId: string) {
  return request<FormTemplateDetail>({
    url: `/community/oa/formTemplate/${formId}`,
    method: 'get'
  });
}

/**
 * 保存表单模板（新增或更新）
 */
export function saveFormTemplate(data: FormTemplateSaveParams) {
  return request<string>({
    url: '/community/oa/formTemplate',
    method: 'post',
    data
  });
}

/**
 * 删除表单模板
 */
export function deleteFormTemplate(formId: string) {
  return request<void>({
    url: `/community/oa/formTemplate/${formId}`,
    method: 'delete'
  });
}

/**
 * 获取表单内容（设计JSON）
 */
export function fetchFormContent(formId: string) {
  return request<{ content: string }>({
    url: `/community/oa/formTemplate/${formId}/content`,
    method: 'get'
  });
}

/**
 * 保存表单内容
 */
export function saveFormContent(formId: string, data: { content: string }) {
  return request<void>({
    url: `/community/oa/formTemplate/${formId}/content`,
    method: 'put',
    data
  });
}

/**
 * 获取表单字段列表
 */
export function fetchFormFields(formId: string) {
  return request<FormField[]>({
    url: `/community/oa/formTemplate/${formId}/fields`,
    method: 'get'
  });
}

/**
 * ========== 表单分类（Form Category）API ==========
 */

/**
 * 获取表单分类树
 */
export function fetchFormCategoryTree() {
  return request<FormCategoryTreeNode[]>({
    url: '/community/oa/formTemplate/category/tree',
    method: 'get'
  });
}

/**
 * 分页查询表单分类
 */
export function fetchFormCategoryPage(params?: {
  pageNum?: number;
  pageSize?: number;
  name?: string;
  parentId?: string;
}) {
  return request<{ data: FormCategoryItem[]; totalCount: number }>({
    url: '/community/oa/formTemplate/category/page',
    method: 'get',
    params
  });
}

/**
 * 保存表单分类（新增或更新）
 */
export function saveFormCategory(data: FormCategorySaveParams) {
  return request<string>({
    url: '/community/oa/formTemplate/category',
    method: 'post',
    data
  });
}

/**
 * 删除表单分类
 */
export function deleteFormCategory(id: string) {
  return request<void>({
    url: `/community/oa/formTemplate/category/${id}`,
    method: 'delete'
  });
}

/**
 * ========== 表单版本历史 API ==========
 */

/**
 * 获取表单版本历史
 */
export function fetchFormVersionHistory(formId: string) {
  return request<FormVersionHistory[]>({
    url: `/community/oa/formTemplate/${formId}/version-history`,
    method: 'get'
  });
}

/**
 * ========== 表单数据 API ==========
 */

/**
 * 分页查询表单数据
 */
export function fetchFormDataPage(params: {
  pageNum?: number;
  pageSize?: number;
  formId: string;
  keyword?: string;
}) {
  return request<{ data: FormDataRecord[]; totalCount: number }>({
    url: '/community/oa/formTemplate/data/page',
    method: 'post',
    data: params
  });
}

/**
 * 获取表单数据详情
 */
export function fetchFormDataDetail(seqId: string) {
  return request<FormDataRecord>({
    url: `/community/oa/formTemplate/data/${seqId}`,
    method: 'get'
  });
}
