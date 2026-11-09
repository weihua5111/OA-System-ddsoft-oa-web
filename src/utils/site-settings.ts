/**
 * 站点设置 - 持久化与 DOM 应用工具
 *
 * 20261002-改造：数据仅通过后端 API 持久化（权威源），彻底移除 localStorage。
 *   - 后端：唯一权威数据源，所有设置的读写位置。
 *   - Loading 屏文字由 applySiteSettingsDom() 在 JS 运行期应用。
 *
 * 20261109-chenweihua：不再用系统标题覆盖浏览器标签标题。
 *   标签标题只由「当前页面」决定（路由 meta 标题 / 页面业务标题 / 应用窗口锁定的应用名）；
 *   站点标题登录后异步返回，若在这里再写一次 document.title，用户会看到
 *   DDSoft → 思软OA办公系统 → 页面标题 这样反复跳变，故这里只应用 Loading 屏文字。
 */

export interface SiteSettings {
  /** 系统标题：应用于侧栏/顶栏 h2 标题（浏览器标签标题由路由与页面决定） */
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

/** 将站点设置应用到页面 DOM（仅 Loading 屏文字；浏览器标题交给路由/页面统一管理） */
export function applySiteSettingsDom(settings: SiteSettings): void {
  const loadingTitle = document.querySelector<HTMLElement>('.loading-title');
  if (loadingTitle) {
    loadingTitle.textContent = settings.loadingText || DEFAULTS.loadingText;
  }
}
