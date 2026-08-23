/**
 * 表单分组 API
 * @author chenweihua
 */
import type { FormGroup, FormGroupTreeNode, FormGroupPageResult } from './types';
import { request } from '@/service/request';

export enum ApiCode {
  SUCCESS = 0
}

/**
 * 获取分组列表
 */
export function fetchFormGroupList(params: {
  pageNum?: number;
  pageSize?: number;
  groupName?: string;
  source?: string;
  typeStatus?: string;
}) {
  return request<{ data: FormGroupPageResult }>({
    url: '/onlineform/formGroup/list',
    method: 'get',
    params
  });
}

/**
 * 获取分组树形结构
 */
export function fetchFormGroupTree(params?: {
  groupName?: string;
  source?: string;
  typeStatus?: string;
}) {
  return request<{ data: FormGroupTreeNode[] }>({
    url: '/onlineform/formGroup/treeData',
    method: 'get',
    params
  });
}

/**
 * 获取分组详情
 */
export function fetchFormGroupDetail(id: string) {
  return request<{ data: FormGroup }>({
    url: `/onlineform/formGroup/${id}`,
    method: 'get'
  });
}

/**
 * 创建分组
 */
export function createFormGroup(data: Partial<FormGroup>) {
  return request<{ data: FormGroup }>({
    url: '/onlineform/formGroup',
    method: 'post',
    data
  });
}

/**
 * 更新分组
 */
export function updateFormGroup(id: string, data: Partial<FormGroup>) {
  return request<{ data: FormGroup }>({
    url: `/onlineform/formGroup/${id}`,
    method: 'put',
    data
  });
}

/**
 * 删除分组
 */
export function deleteFormGroup(id: string) {
  return request({
    url: `/onlineform/formGroup/${id}`,
    method: 'delete'
  });
}
