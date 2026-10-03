import type { AxiosPromise } from 'axios';
import request from '@/views/design/utils/request';
import type { FontInfoResult, QueryFont } from './types';

export const getFontInfo = (params?: QueryFont): AxiosPromise<FontInfoResult> => {
  return request({
    url: '/api/design/font/info',
    method: 'get',
    params
  });
};
