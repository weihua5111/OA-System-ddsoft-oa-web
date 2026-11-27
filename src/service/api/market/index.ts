/**
 * 集市应用 + 表单/流程/云市场 + 百科 + 模块管理 API
 * 对应后端 Market/Wiki/Module API 模块
 * @author chenweihua
 * @version 1.0.0
 */

import { request } from '@/service/request';
import type {
  MarketFormTemplate,
  MarketFormTemplateListResp,
  MarketFormTemplateQuery,
  MarketProcessTemplate,
  MarketProcessTemplateListResp,
  MarketProcessTemplateQuery
} from './types';

// 表单市场 API

/** 获取表单模板列表 */
export function fetchFormTemplateList(params?: MarketFormTemplateQuery) {
  return request<MarketFormTemplateListResp>({
    url: '/market/form/template/list',
    method: 'get',
    params: {
      pageNo: 1,
      pageSize: 20,
      ...params
    }
  });
}

/** 获取表单模板详情 */
export function fetchFormTemplateDetail(id: string | number) {
  return request<MarketFormTemplate>({
    url: `/market/form/template/detail/${id}`,
    method: 'get'
  });
}

/** 使用表单模板 */
export function fetchFormTemplateUse(id: string | number) {
  return request<string>({
    url: `/market/form/template/use/${id}`,
    method: 'post'
  });
}

/** 收藏表单模板 */
export function fetchFormTemplateFavorite(id: string | number) {
  return request<void>({
    url: `/market/form/template/favorite/${id}`,
    method: 'post'
  });
}

// 流程市场 API

/** 获取流程模板列表 */
export function fetchProcessTemplateList(params?: MarketProcessTemplateQuery) {
  return request<MarketProcessTemplateListResp>({
    url: '/market/process/template/list',
    method: 'get',
    params: {
      pageNo: 1,
      pageSize: 20,
      ...params
    }
  });
}

/** 获取流程模板详情 */
export function fetchProcessTemplateDetail(id: string | number) {
  return request<MarketProcessTemplate>({
    url: `/market/process/template/detail/${id}`,
    method: 'get'
  });
}

/** 使用流程模板 */
export function fetchProcessTemplateUse(id: string | number) {
  return request<string>({
    url: `/market/process/template/use/${id}`,
    method: 'post'
  });
}

/** 收藏流程模板 */
export function fetchProcessTemplateFavorite(id: string | number) {
  return request<void>({
    url: `/market/process/template/favorite/${id}`,
    method: 'post'
  });
}

// 模块管理 API

/** 获取模块统计信息 */
export function fetchModuleStatistics() {
  return request<{
    courseCount: number;
    questionCount: number;
    entryCount: number;
    forumCount: number;
  }>({
    url: '/module/statistics',
    method: 'get'
  });
}

/** 删除课程 */
export function fetchModuleCourseDelete(id: string | number) {
  return request<void>({
    url: `/module/course/delete/${id}`,
    method: 'delete'
  });
}

/** 审核论坛 */
export function fetchModuleQuestionAudit(id: string | number, status: string) {
  return request<void>({
    url: '/module/question/audit',
    method: 'post',
    params: { id, status }
  });
}

/** 删除论坛 */
export function fetchModuleQuestionDelete(id: string | number) {
  return request<void>({
    url: `/module/question/delete/${id}`,
    method: 'delete'
  });
}

/** 审核词条 */
export function fetchModuleEntryAudit(id: string | number, status: string) {
  return request<void>({
    url: '/module/entry/audit',
    method: 'post',
    params: { id, status }
  });
}

/** 删除词条 */
export function fetchModuleEntryDelete(id: string | number) {
  return request<void>({
    url: `/module/entry/delete/${id}`,
    method: 'delete'
  });
}

/** 审核帖子 */
export function fetchModuleForumAudit(id: string | number, status: string) {
  return request<void>({
    url: '/module/forum/audit',
    method: 'post',
    params: { id, status }
  });
}

/** 删除帖子 */
export function fetchModuleForumDelete(id: string | number) {
  return request<void>({
    url: `/module/forum/delete/${id}`,
    method: 'delete'
  });
}

// 聚合云（HHY）市场 API

/** 获取 HHY 应用市场列表 */
export function fetchHhyMarketAppList(params?: {
  keyword?: string;
  categoryId?: string;
  appType?: string;
  sortBy?: string;
  pageNo?: number;
  pageSize?: number;
}) {
  return request<{ records: Record<string, unknown>[]; total: number; pages: number }>({
    url: '/hhy/app/list',
    method: 'get',
    params
  });
}

/** 获取 HHY 应用详情 */
export function fetchHhyMarketAppDetail(id: string | number) {
  return request<Record<string, unknown>>({
    url: `/hhy/app/detail/${id}`,
    method: 'get'
  });
}

/** 应用市场排行榜 */
export function fetchAppRanking(params: { type: string; pageSize?: number }) {
  return request<{ list: Record<string, unknown>[] }>({
    url: '/hhy/app/ranking',
    method: 'get',
    params
  });
}

/** 获取应用分类列表 */
export function fetchAppCategoryList() {
  return request<{ data: Record<string, unknown>[] }>({
    url: '/hhy/app/category/list',
    method: 'get'
  });
}

/** 获取表单市场列表 */
export function fetchFormMarketList(params?: {
  keyword?: string;
  categoryId?: string;
  pageNo?: number;
  pageSize?: number;
}) {
  return request<{ records: Record<string, unknown>[]; total: number; pages: number }>({
    url: '/hhy/form/list',
    method: 'get',
    params
  });
}

/** 获取表单模板详情 */
export function fetchFormMarketDetail(id: string | number) {
  return request<Record<string, unknown>>({
    url: `/hhy/form/detail/${id}`,
    method: 'get'
  });
}

/** 获取流程市场列表 */
export function fetchProcessMarketList(params?: {
  keyword?: string;
  categoryId?: string;
  pageNo?: number;
  pageSize?: number;
}) {
  return request<{ records: Record<string, unknown>[]; total: number; pages: number }>({
    url: '/hhy/process/list',
    method: 'get',
    params
  });
}

/** 获取流程模板详情 */
export function fetchProcessMarketDetail(id: string | number) {
  return request<Record<string, unknown>>({
    url: `/hhy/process/detail/${id}`,
    method: 'get'
  });
}

/** 获取栏列表（流程栅格） */
export function fetchLineTableList(params?: { keyword?: string; pageNo?: number; pageSize?: number }) {
  return request<{ records: Record<string, unknown>[]; total: number }>({
    url: '/hhy/linetable/list',
    method: 'get',
    params
  });
}

/** 获取栏表配置详情 */
export function fetchLineTableConfig(id: string | number) {
  return request<Record<string, unknown>>({
    url: `/hhy/linetable/config/${id}`,
    method: 'get'
  });
}

/** 获取移动端配置 */
export function fetchMobileDeployConfig() {
  return request<Record<string, unknown>>({
    url: '/hhy/mobile/deploy/config',
    method: 'get'
  });
}

/** 获取 PC 端IM 配置 */
export function fetchPcImConfig() {
  return request<Record<string, unknown>>({
    url: '/hhy/pcim/config',
    method: 'get'
  });
}

/** 获取报表系统数据 */
export function fetchReportingList(params?: { keyword?: string; pageNo?: number; pageSize?: number }) {
  return request<{ records: Record<string, unknown>[]; total: number }>({
    url: '/hhy/reporting/list',
    method: 'get',
    params
  });
}
