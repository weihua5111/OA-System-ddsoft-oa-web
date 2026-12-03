import type { UploadProgressEvent, UploadRequestOptions } from 'element-plus';
import { type FileInfo, uploadFile } from '@/service/api/system/personal-setting';

/**
 * 20261109-chenweihua-FormCreate 运行时附件统一走 /admin/file_upload/direct。
 * 模块固定 form：后端 WebMvcConfig 只为 form / onlineform 注册了静态资源映射，
 * 换其它模块会让上传后的 fileHref 无法直接访问。
 */
export const FORM_CREATE_UPLOAD_MODULE = 'form';

export interface FormCreateFileInfo {
  fileHref: string;
  fileName: string;
  fileSize: number;
}

/** 上传单个文件，返回可直接入库、直接用于 <img> 的相对路径 */
export async function uploadFormCreateFile(
  file: File,
  onProgress?: (percent: number) => void
): Promise<FormCreateFileInfo> {
  const uploaded = await uploadFile(file, FORM_CREATE_UPLOAD_MODULE, onProgress);
  const info = (Array.isArray(uploaded) ? uploaded[0] : uploaded) as Partial<FileInfo> | undefined;
  if (!info?.fileHref) throw new Error('上传未返回文件地址');
  return {
    fileHref: info.fileHref,
    fileName: info.fileName || file.name,
    fileSize: info.fileSize ?? file.size
  };
}

/**
 * 生成 ElUpload 的 http-request 处理器。
 * 成功时把统一口径的 FileInfo 交给 :on-success，失败交给 :on-error；
 * 组件侧不再解析 data.url / relativeUrl 这类历史返回值。
 */
export function createElUploadRequest() {
  return async (options: UploadRequestOptions) => {
    try {
      // 20261202-chenweihua：只返回结果，不在内部调 onSuccess —— ElUpload 的 upload-content
      // 在 httpRequest 返回的 Promise resolve 后已用 (res, rawFile) 调一次；内部再调一次会让
      // 组件的 onSuccess 收到 undefined，回写 fileHref 时抛 TypeError，文件项地址丢失。
      // 进度透传给 ElUpload：把 0-100 的百分数包装成 UploadProgressEvent（ElUpload 读 evt.percent）。
      return await uploadFormCreateFile(options.file, percent => {
        options.onProgress?.({ percent } as UploadProgressEvent);
      });
    } catch (error) {
      // 20261109-chenweihua-ElUpload 的 onError 收 UploadAjaxError（需带 status/method/url），
      // 普通 Error 不满足；按它的结构补齐，组件才会把文件标为失败并触发 :on-error。
      // 20261202-chenweihua：改为抛出，由 ElUpload 的 request.then(_, onError) 统一触发，
      // 与成功路径对称；内部再调一次 onError 会重复弹错误提示。
      throw Object.assign(new Error(error instanceof Error ? error.message : String(error)), {
        name: 'UploadAjaxError',
        status: 0,
        method: options.method,
        url: options.action
      });
    }
  };
}
