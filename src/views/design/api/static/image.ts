import type { AxiosPromise } from 'axios';
import request from '@/views/design/utils/request';
import type { ImageCategoryResult, ImagePageResult, QueryCategory, QueryPgaes } from './types';

export function getImagePages(params?: QueryPgaes): AxiosPromise<ImagePageResult> {
  return request({
    url: '/api/design/image/page',
    method: 'get',
    params
  });
}

export function getImageCategory(params?: QueryCategory): AxiosPromise<ImageCategoryResult> {
  return request({
    url: '/api/design/image/category',
    method: 'get',
    params
  });
}

export function getIllustrationPages(params?: QueryPgaes): AxiosPromise<ImagePageResult> {
  return request({
    url: '/api/design/illustration/page',
    method: 'get',
    params
  });
}

export function getIllustrationCategory(params?: QueryCategory): AxiosPromise<ImageCategoryResult> {
  return request({
    url: '/api/design/illustration/category',
    method: 'get',
    params
  });
}
