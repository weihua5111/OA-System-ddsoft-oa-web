import { request } from '@/service/request';
import { assertUploadableFile } from '@/utils/upload-guard';

/** 获取文件管理列表 */
export function fetchGetOssList(params?: Api.System.OssSearchParams) {
  return request<Api.System.OssList>({
    url: '/resource/oss/list',
    method: 'get',
    params
  });
}

/** 批量删除文件管理 */
export function fetchBatchDeleteOss(ossIds: CommonType.IdType[]) {
  return request<boolean>({
    url: `/resource/oss/${ossIds.join(',')}`,
    method: 'delete'
  });
}

/** 查询OSS对象基于id列表 */
export function fetchGetOssListByIds(ossIds: CommonType.IdType[]) {
  return request<Api.System.Oss[]>({
    url: `/resource/oss/listByIds/${ossIds.join(',')}`,
    method: 'get'
  });
}

/** 上传文件 */
export function fetchUploadFile(file: File, timeout = 60 * 1000) {
  // 20261126-chenweihua：上传前拦截可执行/脚本类文件
  assertUploadableFile(file);
  const formData = new FormData();
  formData.append('file', file);
  return request<Api.System.Oss>({
    url: '/resource/oss/upload',
    method: 'post',
    data: formData,
    headers: {
      'Content-Type': 'multipart/form-data'
    },
    timeout
  });
}

/** 20260629-陈伟华-自定义 URL 上传文件（用于 Umo Editor 等第三方组件接入项目 OSS）
 * @param file 上传的文件
 * @param uploadUrl 自定义上传接口路径（如 '/dev-api/admin/oss/upload'）
 * @param fieldName FormData 字段名，默认 'file'
 * @returns 返回与 fetchUploadFile 一致的 Oss 结构 */
export function fetchUploadFileToUrl(file: File, uploadUrl: string, fieldName = 'file') {
  // 20261126-chenweihua：自定义 URL 直传（Umo Editor 等）同样拦截可执行文件
  assertUploadableFile(file);
  const formData = new FormData();
  formData.append(fieldName, file);
  return request<Api.System.Oss>({
    url: uploadUrl,
    method: 'post',
    data: formData,
    headers: {
      'Content-Type': 'multipart/form-data'
    }
  });
}
