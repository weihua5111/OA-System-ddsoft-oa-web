/**
 * 表单分类 API - TypeScript版本
 *
 * 从j前端迁移并适配到新前端(ruoyi-plus-soybean-master)
 * API接口保持原有路径，后端对接 admin/formDesign/group/*
 *
 * @迁移日期 2026-05-28
 * @适配说明 从axios迁移到新前端的request封装
 */

import type { FlatResponseData } from '@sa/axios';
import { request } from '@/service/request';
import type { PageResult } from '@/service/api/types';

/**
 * 表单分类查询参数
 */
export interface FormGroupQuery {
  pageNo?: number;
  pageSize?: number;
  name?: string;
  parentId?: string | number;
}

/**
 * 表单分类 VO
 */
export interface FormGroupVo {
  id?: string | number;
  name?: string;
  parentId?: string | number;
  parentName?: string;
  parentNames?: string;
  sortNo?: number;
  typeStatus?: string;
  source?: string;
}

/**
 * 表单分类树节点
 */
export interface FormGroupTreeNode {
  id?: string | number;
  name?: string;
  groupName?: string;
  children?: FormGroupTreeNode[];
  typeStatus?: string;
  source?: string;
}

/**
 * 表单分类分页结果
 */
export type FormGroupPageResult = PageResult<FormGroupVo>;

/**
 * 保存表单分类
 * @param data 分类数据
 */
export function saveFormGroup(data: Partial<FormGroupVo>): Promise<FlatResponseData<unknown,void>> {
  return request.post('/admin/formDesign/group/save', data);
}

/**
 * 获取表单分类树结构
 */
export function getTreeData(): Promise<FlatResponseData<unknown,FormGroupTreeNode[]>> {
  return request.get('/admin/formDesign/group/treeData');
}

/**
 * 获取表单分类列表（分页）
 * @param params 查询参数
 */
export function getFormGroupPage(params?: FormGroupQuery): Promise<FlatResponseData<unknown,FormGroupPageResult>> {
  return request.get('/admin/formDesign/group/findPage', { params });
}

/**
 * 删除表单分类
 * @param params 分类ID
 */
export function deleteGroup(params: { id: string | number }): Promise<FlatResponseData<unknown,void>> {
  return request.delete('/admin/formDesign/group/delete', { params });
}

/**
 * 获取指标分类树结构
 */
export function getTargetTreeData(): Promise<FlatResponseData<unknown,FormGroupTreeNode[]>> {
  return request.get('/admin/formDesign/group/treeIndexData');
}

/**
 * 导出默认对象
 */
export const formDesignGroupApi = {
  saveFormGroup,
  getTreeData,
  getFormGroupPage,
  deleteGroup,
  getTargetTreeData
};

export default formDesignGroupApi;
