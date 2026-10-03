/**
 * 20260109-陈伟华-用户模板API
 * 用于与后端交互，保存和获取用户模板
 */

import request from '@/views/design/utils/request';
import { DEFAULT_TEMPLATE_CATEGORY } from '@/views/design/configs/templateCategories';
import { isBizSuccess } from '@/views/design/utils/apiResponse';

/**
 * 保存模板
 */
export function saveUserTemplate(data: {
  id?: string;
  name: string;
  description?: string;
  preview?: string;
  data: string;
  isPublic?: string;
  category?: string;
  /** JSON 字符串字段：introImages、brief、attachments */
  extraJson?: string;
}) {
  return request({
    url: '/api/design/template/save',
    method: 'post',
    data,
    withCredentials: true
  });
}

/**
 * 获取当前用户的模板列表
 */
export function getUserTemplateList() {
  return request({
    url: '/api/design/template/list',
    method: 'get',
    withCredentials: true
  });
}

/**
 * 获取公开模板列表
 */
export function getPublicTemplateList() {
  return request({
    url: '/api/design/template/public',
    method: 'get',
    withCredentials: true
  });
}

/**
 * 获取模板详情（包含完整数据）
 */
export function getUserTemplateDetail(id: string) {
  return request({
    url: '/api/design/template/get',
    method: 'get',
    params: { id },
    withCredentials: true
  });
}

/**
 * 删除模板
 */
export function deleteUserTemplate(id: string) {
  return request({
    url: '/api/design/template/delete',
    method: 'post',
    params: { id },
    withCredentials: true
  });
}

/**
 * 收藏/取消收藏模板
 */
export function collectUserTemplate(id: string, collected: string) {
  return request({
    url: '/api/design/template/collect',
    method: 'post',
    params: { id, collected },
    withCredentials: true
  });
}

/**
 * 获取收藏的模板列表
 */
export function getCollectedTemplateList() {
  return request({
    url: '/api/design/template/collected',
    method: 'get',
    withCredentials: true
  });
}

/**
 * 复制用户模板为后端新记录（无 id 保存）
 */
export async function duplicateUserTemplate(id: string) {
  const res: any = await getUserTemplateDetail(id);
  if (!isBizSuccess(res) || !res.data) {
    throw new Error((res && res.message) || '获取模板失败');
  }
  const full = res.data;
  const baseName = (full.name || '模板').trim();
  const ex = (full as any).extraJson ?? (full as any).extra_json;
  return saveUserTemplate({
    name: `${baseName} 副本`,
    description: full.description || '',
    preview: full.preview || '',
    data: typeof full.data === 'string' ? full.data : JSON.stringify(full.data || {}),
    isPublic: full.isPublic != null ? String(full.isPublic) : '0',
    category: full.category || DEFAULT_TEMPLATE_CATEGORY,
    extraJson: typeof ex === 'string' && ex.trim() ? ex : undefined
  });
}
