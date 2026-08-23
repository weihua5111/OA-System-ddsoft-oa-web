import { request } from '@/service/request';

/** 菜单扩展配置接口 */
export interface MenuExtendConfig {
  /** 菜单ID */
  menuId: number;
  // ========== 样式配置 ==========
  /** 选中颜色 */
  selectedColor?: string;
  /** 字体大小 */
  selectedFontSize?: number;
  /** 背景颜色 */
  backgroundColor?: string;
  // ========== 验证配置 ==========
  /** 验证类型: 0-不验证 1-密码验证 2-用户验证 3-部门验证 4-角色验证 */
  verifyType?: number;
  /** 验证密码 */
  verifyPassword?: string;
  /** 验证用户ID列表 */
  verifyUsers?: number[];
  /** 验证部门ID列表 */
  verifyDepts?: number[];
  /** 验证角色ID列表 */
  verifyRoles?: number[];
  // ========== 红标配置 ==========
  /** 红标开启 */
  badgeEnabled?: boolean;
  /** 红标URL */
  badgeUrl?: string;
  /** 刷新间隔(秒) */
  badgeRefreshInterval?: number;
  /** 红标格式 */
  badgeFormat?: string;
  // ========== 快捷菜单 ==========
  /** 快捷菜单ID */
  contextMenuId?: number;
  // ========== 更多菜单 ==========
  /** 更多菜单开启 */
  moreEnabled?: boolean;
  /** 更多样式: 0-默认 1-自定义 */
  moreStyle?: number;
}

/** 获取菜单扩展配置 */
export function fetchGetMenuExtendConfig(menuId: number) {
  return request<MenuExtendConfig>({
    url: `/system/menu/verify/config/${menuId}`,
    method: 'get'
  });
}

/** 保存菜单扩展配置 */
export function fetchSaveMenuExtendConfig(data: MenuExtendConfig) {
  return request<boolean>({
    url: '/system/menu/verify/config',
    method: 'post',
    data
  });
}
