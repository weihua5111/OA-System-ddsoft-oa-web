import type { AxiosPromise } from 'axios';
import request from '@/views/design/utils/request';
import type { UploadResult } from './types';

/**
 * 上传文件
 *
 * @param image
 */
export function uploadImage(image: File, type?: string): AxiosPromise<UploadResult> {
  const formData = new FormData();
  formData.append('image', image);
  return request({
    url: '/api/design/matting/file',
    method: 'post',
    data: formData,
    headers: {
      'Content-Type': 'multipart/form-data'
    }
  });
}

/**
 * 上传URL
 *
 * @param image
 */
/**
 * 20260810-陈伟华-修复：DesignFileController 的 matting 接口真实路径是 /api/design/matting/url，
 * （@RequestMapping("/api/design") + @PostMapping("/matting/url")）。
 * 前端历史写的是 /api/matting/url，后端不存在该路径 → 404。
 */
export function uploadURL(image: string): AxiosPromise<UploadResult> {
  return request({
    url: '/api/design/matting/url',
    method: 'post',
    data: { image }
  });
}
