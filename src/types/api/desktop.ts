/**
 * 桌面配置类型定义
 * FlowEngine 工具与配置模块 * 生成时间：2026-04-02
 */

/**
 * 快捷方式项 */
export interface ShortcutItem {
  id?: number;
  name: string;
  icon?: string;
  url?: string;
  sortOrder?: number;
}

/**
 * 桌面配置
 */
export interface DesktopConfig {
  id?: number;
  userId?: string;
  configType: number;
  configName: string;
  configData?: string;
  shortcuts?: ShortcutItem[];
  isDefault?: number;
  sortOrder?: number;
  status?: number;
  createBy?: string;
  createTime?: string;
  updateBy?: string;
  updateTime?: string;
}

/**
 * 桌面配置保存参数
 */
export interface DesktopConfigSaveDTO {
  id?: number;
  configType: number;
  configName: string;
  configData?: string;
  isDefault?: number;
  sortOrder?: number;
}

/**
 * 配置类型枚举
 */
export const CONFIG_TYPE = {
  SHORTCUT: 1,
  LAYOUT: 2,
  THEME: 3
} as const;

export const CONFIG_TYPE_OPTIONS = [
  { value: 1, label: '快捷方式' },
  { value: 2, label: '组件布局' },
  { value: 3, label: '主题配置' }
] as const;

/**
 * 默认快捷方式
 */
export const DEFAULT_SHORTCUTS: ShortcutItem[] = [
  { name: '工作流申请', icon: 'i-carbon-document-signed', url: '/workflow/apply' },
  { name: '我的申请', icon: 'i-carbon-task-complete', url: '/workflow/my-apply' },
  { name: '我的待办', icon: 'i-carbon-task-view', url: '/workflow/my-todo' },
  { name: '我的已办', icon: 'i-carbon-task-view', url: '/workflow/my-done' },
  // 20261206-chenweihua：carbon 图标集没有 monitor，改用等义的 view（监控/查看），
  // 否则 UnoCSS preset-icons 会打印 failed to load icon 告警且该入口没有图标。
  { name: '流程监控', icon: 'i-carbon-view', url: '/workflow/monitor' },
  { name: '表单设计', icon: 'i-carbon-data-structured', url: '/form/design' }
];
