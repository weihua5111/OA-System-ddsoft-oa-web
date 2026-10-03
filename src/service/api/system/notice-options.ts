/**
 * 通知选项 API - Notice Options API
 *
 * 对接后端 D:\20250122\oa\flowengine-reborn\RuoYi-Vue-Plus-5.X
 * 后端接口: /notice/options
 *
 * 技术栈: Vue 3 Composition API + TypeScript
 */
import { request } from '@/service/request';

interface NoticeOptionsListQuery extends NoticeOptionsQuery {
  noPermissionTip?: boolean;
}

// ==================== 类型定义 ====================

/** 通知选项实体 */
export interface SysNoticeOptions {
  /** 主键ID */
  id?: string;
  /** 用户ID */
  userId?: string;
  /** 选项类型 (1: 通知偏好设置) */
  optionType?: string;
  /** 选项键 */
  optionKey?: string;
  /** 选项值 */
  optionValue?: string;
  /** 选项描述 */
  optionLabel?: string;
  /** 选项分组 */
  optionGroup?: string;
  /** 显示顺序 */
  orderNum?: number;
  /** 是否启用 */
  status?: number;
  /** 备注 */
  remark?: string;
  /** 创建人 */
  createBy?: string;
  /** 创建时间 */
  createTime?: string;
  /** 更新人 */
  updateBy?: string;
  /** 更新时间 */
  updateTime?: string;
}

/** 通知选项查询参数 */
export interface NoticeOptionsQuery {
  /** 用户ID */
  userId?: string;
  /** 选项类型 */
  optionType?: string;
  /** 选项分组 */
  optionGroup?: string;
  /** 关键字 */
  keyword?: string;
}

// ==================== API 函数 ====================

/**
 * 获取通知选项列表
 */
export function fetchNoticeOptionsList(params?: NoticeOptionsListQuery) {
  const { noPermissionTip, ...requestParams } = params || {};

  return request<SysNoticeOptions[]>({
    url: '/notice/options/list',
    method: 'get',
    params: requestParams,
    headers: noPermissionTip ? { 'no-PermissionTip': true } : undefined
  });
}

/**
 * 获取通知选项详情
 */
export function fetchNoticeOptionsDetail(id: string) {
  return request<SysNoticeOptions>({
    url: `/notice/options/${id}`,
    method: 'get'
  });
}

/**
 * 保存通知选项（新增 编辑）
 */
export function saveNoticeOptions(data: SysNoticeOptions) {
  return request<void>({
    url: '/notice/options',
    method: data.id ? 'put' : 'post',
    data
  });
}

/**
 * 删除通知选项
 */
export function deleteNoticeOptions(id: string) {
  return request<void>({
    url: `/notice/options/${id}`,
    method: 'delete'
  });
}

/**
 * 批量保存通知选项
 */
export function batchSaveNoticeOptions(dataList: SysNoticeOptions[]) {
  return request<void>({
    url: '/notice/options/batch',
    method: 'post',
    data: dataList
  });
}

/**
 * 初始化用户通知选项
 */
export function initUserNoticeOptions(userId: string, optionType?: string, createBy?: string) {
  return request<void>({
    url: '/notice/options/init',
    method: 'post',
    params: { userId, optionType, createBy }
  });
}

/**
 * 重置用户通知选项为默认
 */
export function resetNoticeOptions(userId: string) {
  return request<void>({
    url: `/notice/options/reset/${userId}`,
    method: 'post'
  });
}

/**
 * 获取通知选项分组列表
 */
export function fetchNoticeOptionGroups() {
  return request<{ label: string; value: string }[]>({
    url: '/notice/options/groups',
    method: 'get'
  });
}

/**
 * 获取用户通知偏好设置
 */
export function fetchUserNoticePreferences(userId: string) {
  return request<Record<string, string>>({
    url: `/notice/options/preferences/${userId}`,
    method: 'get'
  });
}

/**
 * 保存用户通知偏好设置
 */
export function saveUserNoticePreferences(userId: string, preferences: Record<string, string>) {
  return request<void>({
    url: `/notice/options/preferences/${userId}`,
    method: 'put',
    data: preferences
  });
}
