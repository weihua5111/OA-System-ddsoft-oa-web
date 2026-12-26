/**
 * 表单版本管理 API
 * 模块: flowengine-onlineform
 * 功能: 版本对比、版本锁定、版本标签管理
 */
import type { FlatResponseData } from '@sa/axios';
import { request } from '@/service/request';

// 类型定义

/** 版本历史记录 */
export interface VersionHistoryRecord {
  id: string;
  formId: string;
  versionNo: number;
  formContent?: string;
  versionNote?: string;
  createBy?: string;
  createByName?: string;
  createTime?: string;
  isCurrent?: boolean;
  isLocked?: boolean;
  lockedBy?: string;
  lockedByName?: string;
  lockedTime?: string;
  lockExpireTime?: string;
  tags?: VersionTag[];
  contentSize?: number;
  fieldCount?: number;
  backupId?: number;
}

/** 版本标签 */
export interface VersionTag {
  id?: number;
  formId: string;
  versionNo: number;
  tagName: string;
  tagColor?: string;
  description?: string;
  createBy?: string;
  createByName?: string;
  createTime?: string;
  updateBy?: string;
  updateTime?: string;
}

/** 版本锁定信息 */
export interface VersionLockInfo {
  formId: string;
  versionNo: number;
  locked: boolean;
  lockedBy?: string;
  lockedByName?: string;
  lockedTime?: string;
  lockExpireTime?: string;
  canUnlock?: boolean;
  lockReason?: string;
}

/** 字段差异 */
export interface FieldDiff {
  fieldId: string;
  fieldName?: string;
  fieldLabel?: string;
  fieldType?: string;
  diffType: 'ADD' | 'REMOVE' | 'MODIFY' | 'UNCHANGED';
  oldConfig?: any;
  newConfig?: any;
  changeDescription?: string;
}

/** 差异统计 */
export interface DiffStatistics {
  addedCount: number;
  removedCount: number;
  modifiedCount: number;
  unchangedCount: number;
  totalChange: number;
}

/** 版本对比结果 */
export interface VersionDiffResult {
  formId?: string;
  versionFrom?: number;
  versionTo?: number;
  addedFields: FieldDiff[];
  removedFields: FieldDiff[];
  modifiedFields: FieldDiff[];
  unchangedFields: FieldDiff[];
  statistics: DiffStatistics;
}

/** 版本对比请求 */
export interface VersionDiffRequest {
  formId: string;
  versionFrom: number;
  versionTo: number;
  saveHistory?: boolean;
}

/** 版本对比历史 */
export interface VersionDiffHistory {
  id: number;
  formId: string;
  versionFrom?: number;
  versionTo?: number;
  diffData?: string;
  summary?: string;
  createBy?: string;
  createByName?: string;
  createTime?: string;
}

/** 分页结果 */
export interface PageResult<T> {
  records: T[];
  total: number;
  pageNo: number;
  pageSize: number;
  pages?: number;
}

/** 预设标签颜色 */
export const TAG_COLORS = [
  { label: '蓝色', value: '#1890ff' },
  { label: '绿色', value: '#52c41a' },
  { label: '红色', value: '#ff4d4f' },
  { label: '橙色', value: '#faad14' },
  { label: '紫色', value: '#722ed1' },
  { label: '粉色', value: '#eb2f96' },
  { label: '青色', value: '#13c2c2' },
  { label: '灰色', value: '#8c8c8c' }
];

// API 函数

/**
 * 获取版本历史列表
 */
export async function getVersionHistory(
  formId: string,
  pageNo: number = 1,
  pageSize: number = 10
): Promise<FlatResponseData<unknown, PageResult<VersionHistoryRecord>>> {
  return request<PageResult<VersionHistoryRecord>>({
    url: `/formVersion/${formId}/history`,
    method: 'get',
    params: { pageNo, pageSize }
  });
}

/**
 * 获取版本详情
 */
export async function getVersionDetail(
  formId: string,
  versionNo: number
): Promise<FlatResponseData<unknown, VersionHistoryRecord>> {
  return request<VersionHistoryRecord>({
    url: `/formVersion/${formId}/detail`,
    method: 'get',
    params: { versionNo }
  });
}

/**
 * 对比两个版本
 */
export async function compareVersions(
  data: VersionDiffRequest
): Promise<FlatResponseData<unknown, VersionDiffResult>> {
  return request<VersionDiffResult>({
    url: '/formVersion/diff',
    method: 'post',
    data
  });
}

/**
 * 获取对比历史
 */
export async function getDiffHistory(
  formId: string,
  pageNo: number = 1,
  pageSize: number = 10
): Promise<FlatResponseData<unknown, PageResult<VersionDiffHistory>>> {
  return request<PageResult<VersionDiffHistory>>({
    url: `/formVersion/${formId}/diffHistory`,
    method: 'get',
    params: { pageNo, pageSize }
  });
}

/**
 * 预览版本差异高亮
 */
export async function previewVersionDiff(formId: string, versionNo: number, compareVersion?: number): Promise<any> {
  return request({
    url: `/formVersion/${formId}/previewDiff`,
    method: 'get',
    params: { versionNo, compareVersion }
  });
}

/**
 * 恢复版本
 */
export async function restoreVersion(formId: string, versionNo: number): Promise<FlatResponseData<unknown, number>> {
  return request<number>({
    url: `/formVersion/${formId}/restore`,
    method: 'post',
    params: { versionNo }
  });
}

/**
 * 批量删除版本
 */
export async function batchDeleteVersions(formId: string, versionNos: number[]): Promise<FlatResponseData<unknown, number>> {
  return request<number>({
    url: `/formVersion/${formId}/batch`,
    method: 'delete',
    data: versionNos
  });
}

// 锁定相关 API

/**
 * 锁定版本
 */
export async function lockVersion(formId: string, versionNo: number, reason?: string): Promise<FlatResponseData<unknown, unknown>> {
  return request({
    url: `/formVersion/${formId}/lock`,
    method: 'post',
    params: { versionNo, reason }
  });
}

/**
 * 解锁版本
 */
export async function unlockVersion(formId: string, versionNo: number): Promise<FlatResponseData<unknown, unknown>> {
  return request({
    url: `/formVersion/${formId}/unlock`,
    method: 'post',
    params: { versionNo }
  });
}

/**
 * 获取版本锁定信息
 */
export async function getLockInfo(
  formId: string,
  versionNo: number
): Promise<FlatResponseData<unknown, VersionLockInfo>> {
  return request<VersionLockInfo>({
    url: `/formVersion/${formId}/lockInfo`,
    method: 'get',
    params: { versionNo }
  });
}

// 标签相关 API

/**
 * 添加版本标签
 */
export async function addVersionTag(data: VersionTag): Promise<FlatResponseData<unknown, number>> {
  return request<number>({
    url: '/formVersion/tag',
    method: 'post',
    data
  });
}

/**
 * 删除版本标签
 */
export async function removeVersionTag(tagId: number): Promise<FlatResponseData<unknown, unknown>> {
  return request({
    url: `/formVersion/tag/${tagId}`,
    method: 'delete'
  });
}

/**
 * 更新版本标签
 */
export async function updateVersionTag(data: VersionTag): Promise<FlatResponseData<unknown, unknown>> {
  return request({
    url: '/formVersion/tag',
    method: 'put',
    data
  });
}

/**
 * 获取版本的所有标签
 */
export async function getVersionTags(formId: string, versionNo: number): Promise<FlatResponseData<unknown, VersionTag[]>> {
  return request<VersionTag[]>({
    url: `/formVersion/${formId}/tags`,
    method: 'get',
    params: { versionNo }
  });
}

/**
 * 获取表单的所有标签
 */
export async function getAllVersionTags(formId: string): Promise<FlatResponseData<unknown, VersionTag[]>> {
  return request<VersionTag[]>({
    url: `/formVersion/${formId}/allTags`,
    method: 'get'
  });
}

// 导出

export const formVersionApi = {
  // 版本历史
  getVersionHistory,
  getVersionDetail,
  compareVersions,
  getDiffHistory,
  previewVersionDiff,
  restoreVersion,
  batchDeleteVersions,

  // 锁定
  lockVersion,
  unlockVersion,
  getLockInfo,

  // 标签
  addVersionTag,
  removeVersionTag,
  updateVersionTag,
  getVersionTags,
  getAllVersionTags
};

export default formVersionApi;
