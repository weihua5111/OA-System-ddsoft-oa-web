import type { AxiosPromise } from 'axios';
import request from '@/views/design/utils/request';
import type { PageParams, TemplateInfo, TemplateResult } from './types';
import { infoParams } from './types';

// 20260109-陈伟华-改为从后端获取公开模板列表
export const getTemplateInfoPages = (params: PageParams): AxiosPromise<TemplateResult> => {
  return request({
    url: '/api/design/template/public',
    method: 'get',
    params,
    withCredentials: true
  });
};

export const getTemplateDetailPages = (params: PageParams): AxiosPromise<TemplateResult> => {
  return request({
    url: '/api/design/template/detail/pages',
    method: 'get',
    params
  });
};

export const getTemplateData = (pk: number): AxiosPromise<TemplateInfo> => {
  return request({
    url: `/api/design/template/data/${pk}`,
    method: 'get'
  });
};
