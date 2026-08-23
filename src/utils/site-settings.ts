/**
 * 站点设置 - 持久化与 DOM 应用工具
 *
 * 20260821-重构：数据通过后端 API 持久化，同时写入 localStorage 作为加载屏缓存。
 *   - 后端：权威数据源，所有设置的首选读写位置。
 *   - localStorage（key: site_settings_v1）：仅用于 index.html 内联同步脚本，
 *     在浏览器首帧前读取，使加载屏立即显示用户配置的文字，避免 JS 加载完成前的闪烁。
 * 调用方（store / main.ts）只需调用 saveSiteSettingsToLocal() 即可同步缓存。
 */

export interface SiteSettings {
  /** 系统标题：应用于浏览器标题(document.title)与侧栏/顶栏 h2 标题 */
  title: string;
  /** 刷新/加载页显示的文字 */
  loadingText: string;
  /** 系统 Logo 图片地址（DataURL 或 URL，空字符串则使用默认 SystemLogo SVG） */
  logoUrl: string;
}

export const DEFAULTS: SiteSettings = {
  title: '思软OA办公系统',
  loadingText: '正在加载应用',
  logoUrl: ''
};

/** localStorage 缓存键名，须与 index.html 内联脚本中的 STORAGE_KEY 保持一致 */
const STORAGE_KEY = 'site_settings_v1';

/** 获取默认站点设置 */
export function getSiteSettings(): SiteSettings {
  return { ...DEFAULTS };
}

/** 将站点设置写入 localStorage（供 index.html 内联脚本在浏览器首帧前读取） */
export function saveSiteSettingsToLocal(settings: SiteSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // localStorage 写入失败（如隐私模式）不影响主流程
  }
}

/** 将站点设置应用到页面 DOM（含正在显示的内嵌 Loading 屏与浏览器标题） */
export function applySiteSettingsDom(settings: SiteSettings): void {
  document.title = settings.title;
  const loadingTitle = document.querySelector<HTMLElement>('.loading-title');
  if (loadingTitle) {
    loadingTitle.textContent = settings.loadingText || DEFAULTS.loadingText;
  }
}