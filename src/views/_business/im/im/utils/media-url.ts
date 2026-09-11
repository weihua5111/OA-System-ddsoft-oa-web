/**
 * IM 静态媒体 URL 归一化（统一附件规范）
 *
 * 上传返回的 fileHref 形如 `/im/yyyy-MM/xxx`，应走静态资源映射。
 * 禁止拼 `/api`：Vite `/api` 代理不剥前缀，后端会按 `api/im/...` 找静态资源并 404/返回 JSON 错误体。
 * 开发环境统一走 `/dev-api` 代理；兼容历史错误前缀 `/api/im`、`/api/files`、`/api/upload`。
 */
export function resolveImStaticUrl(raw?: string | null): string {
  if (raw == null) return '';
  let url = String(raw).trim();
  if (!url || url === 'blob:' || url === '/api') return '';
  if (url.startsWith('data:') || url.startsWith('blob:')) return url;

  if (/^https?:\/\//i.test(url)) {
    try {
      const parsed = new URL(url);
      let pathname = parsed.pathname;
      if (
        pathname.startsWith('/api/im/') ||
        pathname.startsWith('/api/files/') ||
        pathname.startsWith('/api/upload/')
      ) {
        pathname = pathname.slice(4);
      }
      if (
        pathname.startsWith('/files/') ||
        pathname.startsWith('/upload/') ||
        pathname.startsWith('/im/')
      ) {
        return `/dev-api${pathname}${parsed.search}`;
      }
      return pathname.startsWith('/api') || pathname.startsWith('/dev-api') ? pathname : url;
    } catch {
      return '';
    }
  }

  if (
    url.startsWith('/api/im/') ||
    url.startsWith('/api/files/') ||
    url.startsWith('/api/upload/')
  ) {
    url = url.slice(4);
  }
  if (url.startsWith('/dev-api') || url.startsWith('/prod-api') || url.startsWith('/test-api')) {
    return url;
  }
  if (url.startsWith('/files/') || url.startsWith('/upload/') || url.startsWith('/im/')) {
    return `/dev-api${url}`;
  }
  if (url.startsWith('/api')) return url;
  return url.startsWith('/') ? url : `/dev-api/files/im/${url}`;
}
