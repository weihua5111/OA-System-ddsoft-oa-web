/**
 * 20260916-chenweihua
 * Studio 模块的模块级常量与界面枚举：路由标识、存储键、面板页签。
 *
 * 依赖：无
 * 被依赖：index.vue、components/、stores/prefs.ts
 * 约束：路由名必须与 router/routes/index.ts 中 customRoutes 的 name 字面量一致，
 *       改这里就要同步改那里，否则 router.push({ name }) 会静默失败。
 */

/** 模块根路径。视图注册、菜单跳转、原文档均引用此常量，避免字符串散落 */
export const STUDIO_PATH = '/studio';

/** 路由名。对应 customRoutes 中 name: 'studio' 的条目 */
export const STUDIO_ROUTE_NAME = 'studio';

/** 页签与菜单标题 */
export const STUDIO_TITLE = 'Studio 综合设计工具';

/**
 * localStorage 键前缀。
 * Studio 的偏好属于「本机使用习惯」，全部留在本地不落库 ——
 * 换台机器主题跟着变，比从服务器读回一个旧偏好更符合预期。
 */
export const STUDIO_LS_PREFIX = 'studio.';

/** 主题偏好：auto | light | dark */
export const LS_THEME = `${STUDIO_LS_PREFIX}theme`;

/** 网格与吸附偏好（是否显示网格、网格间距、吸附开关） */
export const LS_PREFS = `${STUDIO_LS_PREFIX}prefs`;

/** 最近使用的颜色，取色器面板首屏展示 */
export const LS_RECENT_COLORS = `${STUDIO_LS_PREFIX}recent-colors`;

/** 主题模式取值范围。auto 表示跟随系统 */
export type ThemeMode = 'auto' | 'light' | 'dark';

/** 解析后的实际主题（auto 已折算为具体值） */
export type ResolvedTheme = 'light' | 'dark';

/**
 * 顶栏的三形态切换值。
 * 比数据层的 StudioMode 多一个 prototype —— 原型是「设计模式下的一个面板页签」，
 * 与设计共用同一份节点数据，因此不进入 StudioMode（落库字段不会出现 prototype）。
 */
export type StudioSurface = 'design' | 'prototype' | 'whiteboard';

/** 左面板页签。图层树在 M7 接入，此处先把页签结构立起来 */
export type LeftPanelTab = 'layers' | 'components' | 'variables' | 'assets';

/** 右面板页签。原型交互面板在 M10 接入 */
export type RightPanelTab = 'design' | 'prototype';
