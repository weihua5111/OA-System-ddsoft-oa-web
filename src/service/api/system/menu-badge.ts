import { request } from '@/service/request';

/**
 * 红标数量响应
 */
export interface BadgeCount {
  /** 菜单ID */
  menuId: number;
  /** 红标数量 */
  count: number;
  /** 是否有新数据 */
  hasNew: boolean;
  /** 最后更新时间 */
  lastUpdate: string;
}

/**
 * 红标配置
 */
export interface BadgeConfig {
  /** 菜单ID */
  menuId: number;
  /** 是否启用 */
  isEnabled: boolean;
  /** 红标数据URL */
  badgeUrl?: string;
  /** 刷新间隔(秒) */
  refreshInterval?: number;
  /** 红标格式：number-数字 dot-红点 custom-自定义 */
  badgeFormat?: 'number' | 'dot' | 'custom';
  /** 自定义红标文本 */
  customText?: string;
  /** 最大显示数量 */
  maxCount?: number;
}

/**
 * 红标数据
 */
export interface BadgeData {
  /** 菜单ID */
  menuId: number;
  /** 红标数量 */
  count: number;
  /** 是否有新数据 */
  hasNew: boolean;
  /** 过期时间 */
  expireTime?: string;
}

/**
 * 批量获取红标数量
 * @param menuIds 菜单ID列表
 */
export function fetchBatchGetBadgeCount(menuIds: number[]) {
  return request<BadgeCount[]>({
    url: '/system/menu/badge/count',
    method: 'post',
    data: menuIds
  });
}

/**
 * 刷新单个红标
 * @param menuId 菜单ID
 */
export function fetchRefreshBadge(menuId: number) {
  return request<BadgeCount>({
    url: `/system/menu/badge/refresh/${menuId}`,
    method: 'post'
  });
}

/**
 * 批量刷新红标
 * @param menuIds 菜单ID列表
 */
export function fetchBatchRefreshBadge(menuIds: number[]) {
  return request<BadgeCount[]>({
    url: '/system/menu/badge/refresh-batch',
    method: 'post',
    data: menuIds
  });
}

/**
 * 清除单个红标缓存
 * @param menuId 菜单ID
 */
export function fetchClearBadgeCache(menuId: number) {
  return request({
    url: `/system/menu/badge/cache/${menuId}`,
    method: 'delete'
  });
}

/**
 * 批量清除红标缓存
 * @param menuIds 菜单ID列表
 */
export function fetchClearAllBadgeCache(menuIds: number[]) {
  return request({
    url: '/system/menu/badge/cache/batch',
    method: 'delete',
    data: menuIds
  });
}

/**
 * 更新红标配置
 * @param data 红标配置
 */
export function fetchUpdateBadgeConfig(data: BadgeConfig) {
  return request({
    url: '/system/menu/badge/config',
    method: 'put',
    data
  });
}

/**
 * 获取红标配置
 * @param menuId 菜单ID
 */
export function fetchGetBadgeConfig(menuId: number) {
  return request<BadgeConfig>({
    url: `/system/menu/badge/config/${menuId}`,
    method: 'get'
  });
}
