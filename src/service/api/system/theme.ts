/**
 * 主题配置 API - Theme Configuration API
 *
 * 对应后端： D:\20250122\oa\flowengine-reborn\RuoYi-Vue-Plus-5.X
 * 后端接口: /system/theme
 *
 * 技术栈：Vue 3 Composition API + TypeScript
 */
import { request } from '@/service/request';

// ==================== 类型定义 ====================

/** 主题配置实体 */
export interface SysThemeOption {
  /** 主题ID */
  id?: number;
  /** 主题名称 */
  name?: string;
  /** 主题标识 */
  code?: string;
  /** 是否默认 */
  isDefault?: number;
  /** 主题类型 (light/dark/custom) */
  themeType?: string;
  /** 主题颜色配置JSON */
  colors?: string;
  /** 字体配置JSON */
  fonts?: string;
  /** 布局配置JSON */
  layout?: string;
  /** 背景配置JSON */
  background?: string;
  /** 边框配置JSON */
  border?: string;
  /** 动画配置JSON */
  animation?: string;
  /** 创建者 */
  createBy?: string;
  /** 创建时间 */
  createTime?: string;
  /** 更新者 */
  updateBy?: string;
  /** 更新时间 */
  updateTime?: string;
  /** 备注 */
  remark?: string;
}

/** 主题颜色配置 */
export interface ThemeColors {
  /** 主色 */
  primaryColor?: string;
  /** 成功色 */
  successColor?: string;
  /** 警告色 */
  warningColor?: string;
  /** 危险色 */
  errorColor?: string;
  /** 信息色 */
  infoColor?: string;
  /** 背景色 */
  backgroundColor?: string;
  /** 文字色 */
  textColor?: string;
  /** 边框色 */
  borderColor?: string;
  /** 悬停色 */
  hoverColor?: string;
  /** 选中色 */
  activeColor?: string;
}

/** 主题查询参数 */
export interface ThemeQuery {
  /** 主题名称 */
  name?: string;
  /** 主题类型 */
  themeType?: string;
  /** 是否默认 */
  isDefault?: number;
  /** 用户ID */
  userId?: number;
}

// ==================== API 函数 ====================

/**
 * 获取主题列表
 */
export function fetchThemeList(params?: ThemeQuery) {
  return request<SysThemeOption[]>({
    url: '/system/theme/list',
    method: 'get',
    params
  });
}

/**
 * 获取主题详情
 */
export function fetchThemeDetail(id: number) {
  return request<SysThemeOption>({
    url: `/system/theme/${id}`,
    method: 'get'
  });
}

/**
 * 获取当前用户主题
 */
export function fetchCurrentTheme(userId?: number) {
  return request<SysThemeOption>({
    url: '/system/theme/list',
    method: 'get',
    params: userId ? { userId } : undefined
  });
}

/**
 * 保存主题（新增/编辑）
 */
export function saveTheme(data: SysThemeOption) {
  return request<void>({
    url: '/system/theme',
    method: data.id ? 'put' : 'post',
    data
  });
}

/**
 * 删除主题
 */
export function deleteTheme(id: number) {
  return request<void>({
    url: `/system/theme/${id}`,
    method: 'delete'
  });
}

/**
 * 设置默认主题
 */
export function setDefaultTheme(id: number) {
  return request<void>({
    url: `/system/theme/default/${id}`,
    method: 'put'
  });
}

/**
 * 重置主题
 */
export function resetTheme() {
  return request<void>({
    url: '/system/theme/reset',
    method: 'post'
  });
}

/**
 * 获取预设主题列表
 */
export function fetchPresetThemes() {
  return request<SysThemeOption[]>({
    url: '/system/theme/presets',
    method: 'get'
  });
}

/**
 * 导入主题
 */
export function importTheme(data: SysThemeOption) {
  return request<void>({
    url: '/system/theme/import',
    method: 'post',
    data
  });
}

/**
 * 导出主题
 */
export function exportTheme(id: number) {
  return request<SysThemeOption>({
    url: `/system/theme/export/${id}`,
    method: 'get'
  });
}

/**
 * 主题预览
 */
export function previewTheme(colors: ThemeColors) {
  return request<void>({
    url: '/system/theme/preview',
    method: 'post',
    data: { colors }
  });
}
