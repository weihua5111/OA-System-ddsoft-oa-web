import { filePreview } from '@/service/api/filemanager';
import { getKkServerBaseUrl, isKkLikelyAvailable } from './kk-availability';

export interface KkPreviewPayload {
  url: string;
  previewType?: string;
  mode?: string;
  options?: {
    fileUrl?: string;
    reason?: string;
  };
}

export interface KkPreviewResolveResult {
  ok: boolean;
  data?: KkPreviewPayload;
  message?: string;
}

/**
 * 将业务相对路径转为 kkFileView 可拉取的绝对 URL（直连后端静态资源，不经 /dev-api）。
 */
export function toKkAccessibleFileUrl(rawHref: string | undefined | null): string {
  let path = String(rawHref || '').trim();
  if (!path) return '';

  const base = String(import.meta.env.VITE_SERVICE_BASE_URL || '').replace(/\/$/, '');

  // 20261112-chenweihua：kk 服务端会实际拉取这个 URL——任意绝对 URL / data: 透传会把
  // kk 变成 SSRF 跳板并外带文件地址（审计 M6）。只放行后端资源源与本站源；
  // blob:/data: 对外部服务无意义且可塞大 payload，一律拒绝
  if (/^https?:/i.test(path)) {
    try {
      const target = new URL(path);
      const allowedOrigins = new Set([window.location.origin]);
      if (base) allowedOrigins.add(new URL(base, window.location.href).origin);
      return allowedOrigins.has(target.origin) ? path : '';
    } catch {
      return '';
    }
  }
  if (/^(blob:|data:)/i.test(path)) return '';

  path = path.replace(/^\/(dev-api|prod-api|test-api|api)(?=\/)/, '');
  if (!path.startsWith('/')) path = `/${path}`;

  return base ? `${base}${path}` : path;
}

/** 优先用后台同步到的 serverUrl，否则环境变量 */
export function buildKkOnlinePreviewUrl(fileUrl: string): string {
  const kkBase = getKkServerBaseUrl();
  return `${kkBase}/onlinePreview?url=${encodeURIComponent(fileUrl)}`;
}

/**
 * 无 filemanager fileId 时（如 IM `/im/...`），按源文件 URL 拼 kk 预览地址。
 * 若后台已告知 kk 不可用，直接返回 client（宿主仅落下载提示），避免拼死链。
 */
export function resolveKkPreviewBySourceUrl(sourceUrl: string): KkPreviewResolveResult {
  if (!isKkLikelyAvailable()) {
    return {
      ok: false,
      data: { url: '', mode: 'client', options: { fileUrl: sourceUrl } },
      message: 'kkFileView不可用，使用前端预览'
    };
  }

  const accessible = toKkAccessibleFileUrl(sourceUrl);
  if (!accessible) {
    return { ok: false, message: '文件地址为空' };
  }
  return {
    ok: true,
    data: {
      url: buildKkOnlinePreviewUrl(accessible),
      mode: 'kkfileview',
      options: { fileUrl: accessible }
    }
  };
}

/**
 * 统一解析 kk / 后端预览接口（兼容 filemanager 解包后的多种形态）。
 */
export async function resolveKkFilePreview(fileId: string | number): Promise<KkPreviewResolveResult> {
  try {
    const res: any = await filePreview(fileId);

    if (!res) {
      return { ok: false, message: '预览服务无响应' };
    }

    // R 失败包（兼容业务码 0 / 200）
    if (res.code !== undefined) {
      const code = String(res.code);
      if (code !== '0' && code !== '200') {
        return {
          ok: false,
          message: res.msg || res.message || '获取预览地址失败'
        };
      }
      // code 成功但还带着 data：优先解 data
      if (res.data && (res.data.url || res.data.mode || res.data.type || res.data.previewUrl)) {
        return normalizePayload(res.data);
      }
      // 仅有成功码、无预览体
      if (res.data === null || res.data === undefined) {
        return {
          ok: false,
          message: res.msg || res.message || '未返回预览地址'
        };
      }
    }

    // 常见：{ code:0|200, data:{ url, mode, ... } } 已在上面处理；此处为解包后的 PreviewResult
    if (res.data && (res.data.url || res.data.mode || res.data.type || res.data.previewUrl)) {
      return normalizePayload(res.data);
    }

    return normalizePayload(res);
  } catch (error) {
    const message = error instanceof Error ? error.message : '加载预览地址失败';
    return { ok: false, message };
  }
}

function normalizePayload(payload: any): KkPreviewResolveResult {
  if (!payload || typeof payload !== 'object') {
    return { ok: false, message: '无效预览结果' };
  }

  if (payload.success === false) {
    return { ok: false, message: payload.message || '预览失败' };
  }

  // 后端明确要求下载 / 建议客户端打开 → 宿主落下载兜底；勿误判 kk 整站不可用（大文件也会走这里）
  if (payload.type === 'fallback' && payload.fallbackConfig) {
    const { mode, options } = payload.fallbackConfig;
    if (mode === 'download') {
      return {
        ok: false,
        data: { url: '', mode: 'download', options },
        message: options?.reason || '当前文件无法通过在线预览服务打开'
      };
    }
    return {
      ok: false,
      data: { url: '', mode: 'client', options },
      message: options?.reason || '预览服务建议使用客户端预览'
    };
  }

  if (payload.mode === 'download') {
    return {
      ok: false,
      data: {
        url: '',
        mode: 'download',
        options: payload.options
      },
      message: payload.options?.reason || '当前文件无法通过在线预览服务打开'
    };
  }

  const url = payload.url || payload.previewUrl;
  if (url) {
    return {
      ok: true,
      data: {
        url: String(url),
        previewType: payload.previewType || payload.type,
        mode: payload.mode,
        options: payload.options
      }
    };
  }

  return {
    ok: false,
    message: payload.message || payload.msg || '未返回预览地址'
  };
}
