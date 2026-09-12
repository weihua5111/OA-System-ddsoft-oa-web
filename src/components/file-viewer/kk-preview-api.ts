import { filePreview } from '@/service/api/filemanager';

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
        return { ok: false, message: res.msg || res.message || '获取预览地址失败' };
      }
      // code 成功但还带着 data：优先解 data
      if (res.data && (res.data.url || res.data.mode || res.data.type || res.data.previewUrl)) {
        return normalizePayload(res.data);
      }
      // 仅有成功码、无预览体
      if (res.data === null || res.data === undefined) {
        return { ok: false, message: res.msg || res.message || '未返回预览地址' };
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

  // 后端明确要求下载 / 前端自预览 → 对宿主视为 kk 不通，进入降级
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

  return { ok: false, message: payload.message || payload.msg || '未返回预览地址' };
}
