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
 *
 * 20261110-chenweihua：站点设置改为「本地缓存优先，后台同步」。
 *   实测 GET /system/user-config/site 服务端耗时中位数约 17ms（表内仅十余行，走唯一索引），
 *   SQL 本身不是瓶颈；真正让用户觉得慢的是：store 初始化只拿到内置默认值，
 *   标题/Logo 必须等这次网络请求回来才生效，新开的应用窗口还要先换发一次令牌。
 *   因此缓存最后一次成功同步的结果（localStorage），启动时同步读取、首帧即可用，
 *   网络请求退化为后台校准 —— 后端仍是唯一权威源，缓存只做「上一次已知值」的快速呈现，
 *   同步成功后立即覆盖；清缓存/换账号最多只是首帧回落到默认值，不影响正确性。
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

/** 本地缓存键：最近一次从后端成功同步的站点设置 */
const CACHE_KEY = 'oa-site-settings';

/**
 * 读取本地缓存。
 * 任一字段类型不符就回落到默认值，避免历史脏数据（或人为改 localStorage）把界面渲染成空白。
 */
function readCache(): SiteSettings | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as Partial<SiteSettings> | null;
    if (!data || typeof data !== 'object') return null;
    return {
      title: typeof data.title === 'string' && data.title ? data.title : DEFAULTS.title,
      loadingText: typeof data.loadingText === 'string' && data.loadingText ? data.loadingText : DEFAULTS.loadingText,
      // Logo 允许空串（空串表示使用默认 SystemLogo），只校验类型
      logoUrl: typeof data.logoUrl === 'string' ? data.logoUrl : DEFAULTS.logoUrl
    };
  } catch {
    // JSON 损坏或 localStorage 不可用（隐私模式）：当作没有缓存
    return null;
  }
}

/** 获取站点设置：优先使用本地缓存，首次访问（无缓存）时返回内置默认值 */
export function getSiteSettings(): SiteSettings {
  return readCache() ?? { ...DEFAULTS };
}

/** 同步站点设置到本地缓存（供后台同步成功、用户保存后调用） */
export function saveSiteSettingsCache(settings: SiteSettings): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(settings));
  } catch {
    // 存储已满或被禁用：写缓存失败不影响功能，后端同步照常进行
  }
}

/** 将站点设置应用到页面 DOM（仅 Loading 屏文字；浏览器标题交给路由/页面统一管理） */
export function applySiteSettingsDom(settings: SiteSettings): void {
  const loadingTitle = document.querySelector<HTMLElement>('.loading-title');
  if (loadingTitle) {
    loadingTitle.textContent = settings.loadingText || DEFAULTS.loadingText;
  }
}
