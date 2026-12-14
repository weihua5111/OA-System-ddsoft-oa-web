/**
 * 20260916-chenweihua
 * Studio 模块的模块级常量与界面枚举：路由标识、存储键、面板页签。
 *
 * 依赖：无
 * 被依赖：index.vue（列表页）、editor/index.vue、components/、stores/prefs.ts
 * 约束：路由名必须与 router/routes/index.ts 中 customRoutes 的 name 字面量一致，
 *       改这里就要同步改那里，否则 router.push({ name }) 会静默失败。
 */

/**
 * 模块根路由名。
 * 该路由只承担 BlankLayout 包装，本身不挂视图 ——
 * 视图下沉到两个子路由（studio_home / studio_editor），
 * 否则子路由会因为没有 <router-view> 而无处渲染。
 */
export const STUDIO_PATH = '/studio';
export const STUDIO_ROUTE_NAME = 'studio';

/** 首页（项目列表）路径与路由名。首页就是模块根路径，不再多一层 /home 代理段 */
export const STUDIO_HOME_PATH = '/studio';
export const STUDIO_HOME_ROUTE_NAME = 'studio_home';

/** 编辑器路径前缀与路由名。带 :projectId，因此跳转一律走 studioEditorPath() 拼路径 */
export const STUDIO_EDITOR_PATH = '/studio/editor';
export const STUDIO_EDITOR_ROUTE_NAME = 'studio_editor';

/** 拼出某个项目的编辑器地址 */
export function studioEditorPath(projectId: string): string {
  return `${STUDIO_EDITOR_PATH}/${projectId}`;
}

/** 站内只读预览（P1-T27-01）；高并发读路径，无编辑壳 */
export const STUDIO_PREVIEW_PATH = '/studio/preview';
export const STUDIO_PREVIEW_ROUTE_NAME = 'studio_preview';

/**
 * 拼预览地址。带 pageId 时为页面永久链（可配菜单）；
 * 仅 projectId 时预览文档默认页（分享链接兼容）。
 * 20260923-chenweihua
 */
export function studioPreviewPath(projectId: string, pageId?: string): string {
  const pid = encodeURIComponent(projectId);
  const base = `${STUDIO_PREVIEW_PATH}/${pid}`;
  if (!pageId) return base;
  return `${base}/${encodeURIComponent(pageId)}`;
}

/** 绝对 URL，供复制 / 外链菜单 */
export function studioPreviewHref(
  projectId: string,
  pageId: string,
  origin = typeof window !== 'undefined' ? window.location.origin : ''
): string {
  return `${origin}${studioPreviewPath(projectId, pageId)}`;
}

/**
 * 20261214：当前 pathname 是不是 Studio 只读预览深链。
 *
 * 启动期（main.ts / App.vue / 空闲预热调度器）要在路由尚未注册时判断「这一屏是不是只读预览」，
 * 因此只能按 pathname 判定，不能用 route.name / to.meta（冷启动首帧它们还是 undefined）。
 * 语义与 router/guard/route.ts 的 isStudioPreviewPath 保持一致。
 */
export function isStudioPreviewPathname(path: string): boolean {
  return path === STUDIO_PREVIEW_PATH || path.startsWith(`${STUDIO_PREVIEW_PATH}/`);
}

/** 页签与菜单标题 */
export const STUDIO_TITLE = 'Studio 综合设计工具';

/**
 * localStorage 键前缀。
 * 20261001-chenweihua: 偏好已后台化——recentColors/recentCommands/share 等走 /studio/preference 接口
 * （repository/remote/studioPreferenceHttp.ts），本地键仍作兜底与瞬态缓存使用。
 */
export const STUDIO_LS_PREFIX = 'studio.';

/** 主题偏好：auto | light | dark */
export const LS_THEME = `${STUDIO_LS_PREFIX}theme`;

/** 网格与吸附偏好（是否显示网格、网格间距、吸附开关） */
export const LS_PREFS = `${STUDIO_LS_PREFIX}prefs`;

/** 最近使用的颜色，取色器面板首屏展示 */
export const LS_RECENT_COLORS = `${STUDIO_LS_PREFIX}recent-colors`;

/** 命令面板最近使用的命令 id 列表 */
export const LS_RECENT_COMMANDS = `${STUDIO_LS_PREFIX}recent-commands`;

/** 主题模式取值范围。auto 表示跟随系统 */
export type ThemeMode = 'auto' | 'light' | 'dark';

/** 解析后的实际主题（auto 已折算为具体值） */
export type ResolvedTheme = 'light' | 'dark';

/**
 * 设计 / 原型 / 白板不再是可切换的模式（2026-09-17 由用户更正）。
 *
 * 三者融合为同一个统一工具：同一张画布、同一份节点数据，
 * 设计组件、原型交互、白板便签/形状可以随时混用，不存在「先切到白板才能画便签」的门禁。
 * 因此这里没有 StudioSurface 之类的模式枚举 —— 模式枚举的每一次出现，
 * 都会诱导出「按模式过滤素材」「按模式切渲染内核」这类与融合口径相悖的代码。
 *
 * 数据层的 StudioMode（types/schema.ts）仍然存在，但它只描述
 * 「文档创建时的起始倾向」，用于决定默认画布背景与首屏素材分类，不做任何能力限制。
 */

/**
 * 左面板页签。structure=文档17结构导航器（内含页面/图层）；素材默认；ai=AI 助手。
 * 20261001-chenweihua：去掉 components / variables 两个页签 —— 它们分别只渲染
 * ComponentLibraryPanel / TokenLibraryPanel，与「资产」页签里的「组件 / 变量 / 样式」
 * 是同一批面板，且资产页还多一个统一搜索框，属于重复入口。
 */
/**
 * 左栏页签取值。
 *
 * 数组是唯一真源，类型由它派生 —— 避免「类型加了值、运行时校验数组忘了加」的漂移。
 * 20261006-chenweihua：偏好校验（stores/prefs.ts 的 leftTab）需要运行时取值列表，故导出常量。
 */
export const LEFT_PANEL_TABS = [
  'structure',
  'materials',
  'assets',
  'plugins',
  'ai',
  'templates',
  'comments',
  'versions'
] as const;

export type LeftPanelTab = (typeof LEFT_PANEL_TABS)[number];

/*
 * 这里没有右面板页签类型：右面板是单一纵向属性面板，不分「设计 / 原型」形态。
 * 设计、原型、白板共用同一份属性面板，共用属性恒显示，
 * 组件特有属性由选中对象的「能力」决定（core/capabilities.ts），
 * 详见文档 10 §3.3 / §4.3 / §10.1。任何按形态拆分右栏的枚举都不要加回来。
 */
