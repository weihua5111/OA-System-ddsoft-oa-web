import { request } from '@/service/request';
import type { ApiResult } from '../types';

/**
 * 登录配置相关 API
 * 对齐trunk /src/api/login.js
 */

// ==================== 登录配置 API ====================

/**
 * 新增/更新登录模式配置
 * trunk: login.js saveLoginConfig
 */
export function saveLoginConfig(data: {
  accountFlag?: number;
  mobileFlag?: number;
  wxLogin?: number;
  qqLogin?: number;
}): Promise<ApiResult<void>> {
  return request({
    url: '/admin/loginConfig/saveConfig',
    method: 'post',
    data
  });
}

/**
 * 获取登录配置(所有)
 * trunk: login.js getLoginConfig
 */
export function getLoginConfig(): Promise<
  ApiResult<{
    config: {
      accountFlag: number;
      mobileFlag: number;
      wxLogin: number;
      qqLogin: number;
    };
    styleList: LoginStyle[];
  }>
> {
  return request({
    url: '/admin/loginConfig/form',
    method: 'get'
  });
}

/**
 * 保存登录样式配置
 * trunk: login.js saveLoginStyle
 */
export function saveLoginStyle(data: LoginStyle): Promise<ApiResult<void>> {
  return request({
    url: '/admin/loginConfig/saveStyle',
    method: 'post',
    data
  });
}

/**
 * 样式生效
 * trunk: login.js toStyleWork
 */
export function toStyleWork(params: { id: string | number }): Promise<ApiResult<void>> {
  return request({
    url: '/admin/loginConfig/styleWork',
    method: 'get',
    params
  });
}

/**
 * 获取生效的登录配置
 * trunk: login.js getInWorkConfig
 */
export function getInWorkConfig(): Promise<ApiResult<any>> {
  return request({
    url: '/admin/loginConfig/getInWorkConfig',
    method: 'get'
  });
}

// ==================== 类型定义 ====================

/**
 * 登录样式
 */
export interface LoginStyle {
  id?: string;
  sort: number | string;
  title1?: string;
  title2?: string;
  title3?: string;
  bgColor?: string;
  bgColorRight?: string;
  color1?: string;
  color2?: string;
  color3?: string;
  backGroundPicture?: string;
  smallPicture?: string;
  logo?: string;
  status?: string;
  accountFlag?: number;
  mobileFlag?: number;
  wxLogin?: number;
  qqLogin?: number;
  isPreview?: boolean;
  position?: string;
  positionTwo?: string;
}
