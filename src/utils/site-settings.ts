/**
 * 站点设置 - 持久化与 DOM 应用工具
 *
 * 20261002-改造：数据仅通过后端 API 持久化（权威源），彻底移除 localStorage。
 *   - 后端：唯一权威数据源，所有设置的读写位置。
 *   - 浏览器标题与 Loading 屏文字由 applySiteSettingsDom() 在 JS 运行期应用。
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

/** 获取默认站点设置 */
export function getSiteSettings(): SiteSettings {
  return { ...DEFAULTS };
}

/** 将站点设置应用到页面 DOM（含正在显示的内嵌 Loading 屏与浏览器标题） */
export function applySiteSettingsDom(settings: SiteSettings): void {
  document.title = settings.title;
  const loadingTitle = document.querySelector<HTMLElement>('.loading-title');
  if (loadingTitle) {
    loadingTitle.textContent = settings.loadingText || DEFAULTS.loadingText;
  }
}
