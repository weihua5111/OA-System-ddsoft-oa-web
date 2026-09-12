/**
 * IM / 统一附件静态资源 URL 归一化
 *
 * 上传返回的 fileHref 形如 `/im/yyyy-MM/xxx`、`/avatar/yyyy-MM/xxx`，应走静态资源映射。
 * 禁止拼 `/api`：Vite `/api` 代理不剥前缀，后端会按 `api/im/...` 找静态资源并 404/返回 JSON 错误体。
 * 开发环境走 VITE_APP_BASE_API（默认 /dev-api）；兼容历史错误前缀 `/api/{module}/...`。
 */

/** 与 vite.config.mts staticModules、后端 WebMvcConfig 对齐 */
const STATIC_MODULES = [
  'im',
  'files',
  'upload',
  'avatar',
  'filemanager',
  'workflow',
  'pdf',
  'carousel',
  'form',
  'onlineform',
  'community',
  'personnel',
  'app',
  'wiki',
  'meeting',
  'oaproject',
  'ebook',
  'newscollect',
  'questionnaire',
  'vote',
  'home',
  'panel',
  'report',
  'library',
  'attendance',
  'cms',
  'note',
  'common'
] as const;

const API_PROXY_PREFIX = String(import.meta.env.VITE_APP_BASE_API || '/dev-api').replace(/\/$/, '') || '/dev-api';

function isStaticModulePath(pathname: string): boolean {
  return STATIC_MODULES.some(m => pathname === `/${m}` || pathname.startsWith(`/${m}/`));
}

function stripMistakenApiPrefix(pathname: string): string {
  if (!pathname.startsWith('/api/')) return pathname;
  const withoutApi = pathname.slice(4);
  return isStaticModulePath(withoutApi) ? withoutApi : pathname;
}

function withProxyPrefix(pathname: string, search = ''): string {
  return `${API_PROXY_PREFIX}${pathname}${search}`;
}

/**
 * 将相对/绝对媒体路径转为可访问 URL（聊天图片、文件、语音、视频、头像、应用图标等）。
 */
export function resolveImStaticUrl(raw?: string | null): string {
  if (raw == null) return '';
  let url = String(raw).trim();
  if (!url || url === 'blob:' || url === '/api') return '';
  if (url.startsWith('data:') || url.startsWith('blob:')) return url;

  if (/^https?:\/\//i.test(url)) {
    try {
      const parsed = new URL(url);
      const pathname = stripMistakenApiPrefix(parsed.pathname);
      if (isStaticModulePath(pathname)) {
        return withProxyPrefix(pathname, parsed.search);
      }
      return pathname.startsWith('/api') || pathname.startsWith('/dev-api') || pathname.startsWith('/prod-api')
        ? pathname
        : url;
    } catch {
      return '';
    }
  }

  url = stripMistakenApiPrefix(url);
  if (url.startsWith('/dev-api') || url.startsWith('/prod-api') || url.startsWith('/test-api')) {
    return url;
  }
  if (url.startsWith(`${API_PROXY_PREFIX}/`)) {
    return url;
  }
  if (isStaticModulePath(url)) {
    return withProxyPrefix(url);
  }
  if (url.startsWith('/api')) return url;
  // 无模块前缀的相对文件名：按 IM 历史通道兜底
  return url.startsWith('/') ? url : withProxyPrefix(`/files/im/${url}`);
}

/**
 * 兼容函数：头像URL解析（别名）
 * @deprecated 请使用 resolveImStaticUrl
 */
export function resolveImAvatarUrl(raw?: string | null): string {
  return resolveImStaticUrl(raw);
}
