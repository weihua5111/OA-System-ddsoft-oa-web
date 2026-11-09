import type { UploadCustomRequestOptions } from 'naive-ui';
import { type FileInfo, uploadFile } from '@/service/api/system/personal-setting';

// 20261109-chenweihua-后端 WebMvcConfig 只为 form 注册了静态映射，换其它模块会导致上传后的图片 404
export const FORM_UPLOAD_MODULE = 'form';

/** 上传表单图片并返回可直接入库、直接用于 <img> 的相对路径 */
export async function uploadFormImage(rawFile: File): Promise<string> {
  const uploaded = await uploadFile(rawFile, FORM_UPLOAD_MODULE);
  const info = (Array.isArray(uploaded) ? uploaded[0] : uploaded) as Partial<FileInfo> | undefined;
  if (!info?.fileHref) throw new Error('上传未返回文件地址');
  return info.fileHref;
}

/**
 * 生成 NUpload 的 custom-request 处理器。
 * 失败提示交给调用方，是为了让各弹窗使用自己的 message 实例而不是依赖全局单例。
 */
export function createFormImageUploadHandler(onDone: (fileHref: string) => void, onFail: (message: string) => void) {
  return async ({ file, onFinish, onError }: UploadCustomRequestOptions) => {
    if (!file.file) {
      onError();
      onFail('未获取到文件');
      return;
    }
    try {
      onDone(await uploadFormImage(file.file));
      onFinish();
    } catch (error) {
      onError();
      onFail(error instanceof Error ? error.message : '未知错误');
    }
  };
}
