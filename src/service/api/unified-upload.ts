/**
 * 20261123-chenweihua：页面级上传适配器
 *
 * <p>背景：页面里散着 30 余处 {@code <NUpload action="/api/...">} 直传，其中
 * {@code /api/file/upload}、{@code /api/admin/common/upload}、{@code /api/upload}、
 * {@code /api/upload/image} 后端从来没有这些路由，一直是 404。</p>
 *
 * <p>收敛口径见《docs/20260812-统一附件上传使用指南.md》§6：全系统只有一个写盘入口
 * {@code POST /admin/file_upload/direct}。页面不要再拼 action，统一用
 * {@link createUploadRequest} 交给 naive-ui 的 {@code :custom-request}。</p>
 *
 * <p>为什么不保留 {@code action}：统一入口的响应是 {@code {data:[{fileHref,...}]}}，
 * naive-ui 的 action 模式只会把原始响应塞进 event，页面各自解析一遍（而且解析的是
 * {@code data.url}，拿到的是数组），结果"上传成功但拿不到地址"。custom-request
 * 在这里统一解析、统一取 {@code fileHref}，页面只关心"拿到地址后做什么"。</p>
 */
import type { UploadCustomRequestOptions } from 'naive-ui';
import { uploadFile } from '@/service/api/system/personal-setting';
import { getServiceBaseURL } from '@/utils/service';

/** 统一入口路径（不含服务基址；需要给第三方组件传 URL 时用 {@link unifiedUploadUrl}） */
export const UNIFIED_UPLOAD_PATH = '/admin/file_upload/direct';

/** 统一入口的绝对地址，供必须传 URL 字符串的第三方控件使用 */
export function unifiedUploadUrl(module?: string) {
  // 与 service 层同一口径：dev 走代理前缀，生产走 VITE_SERVICE_BASE_URL
  const { baseURL } = getServiceBaseURL(import.meta.env as unknown as Env.ImportMeta);
  const query = module ? `?type=${encodeURIComponent(module)}` : '';
  return `${baseURL}${UNIFIED_UPLOAD_PATH}${query}`;
}

/** 统一入口返回的文件信息（fileHref 为相对访问路径，可直接当链接用） */
export interface UnifiedUploadedFile {
  id?: number | string;
  fileName: string;
  fileSize: number;
  fileHref: string;
}

/**
 * 调统一入口上传，并把各种响应形状摊平成单一文件信息。
 *
 * @param file   浏览器 File 对象
 * @param module 模块标识（决定存储目录与静态映射，见指南「模块标识列表」）
 */
export async function uploadToHref(file: File, module = 'common'): Promise<UnifiedUploadedFile> {
  const raw: any = await uploadFile(file, module);

  // uploadFile 的返回可能是：FileInfo / FileInfo[] / {data: FileInfo|FileInfo[]}
  let payload: any = raw;
  if (Array.isArray(payload)) {
    payload = payload[0];
  } else if (payload && Array.isArray(payload.data)) {
    payload = payload.data[0];
  } else if (payload && payload.data && typeof payload.data === 'object') {
    payload = payload.data;
  }

  const fileHref: string = payload?.fileHref || payload?.url || payload?.relativePath || '';
  if (!fileHref) {
    throw new Error('上传成功但响应缺少 fileHref');
  }

  return {
    id: payload?.id,
    fileName: payload?.fileName || payload?.name || file.name,
    fileSize: Number(payload?.fileSize ?? payload?.size ?? file.size) || 0,
    fileHref
  };
}

/**
 * 生成 naive-ui {@code <NUpload :custom-request>} 处理器。
 *
 * @param module    模块标识
 * @param onSuccess 拿到统一入口结果后的业务动作（写表单字段、入库、刷新列表等）
 */
export function createUploadRequest(
  module: string,
  onSuccess: (result: UnifiedUploadedFile, file: File) => void | Promise<void>
) {
  return async function customRequest(options: UploadCustomRequestOptions) {
    const { file, onProgress, onFinish, onError } = options;
    const raw = (file as any)?.file as File | undefined;
    if (!raw) {
      onError();
      return;
    }
    try {
      onProgress?.({ percent: 30 });
      const result = await uploadToHref(raw, module);
      onProgress?.({ percent: 100 });
      await onSuccess(result, raw);
      onFinish();
    } catch (error) {
      console.error('[unified-upload] 上传失败:', error);
      window.$message?.error((error as Error)?.message || '上传失败');
      onError();
    }
  };
}
