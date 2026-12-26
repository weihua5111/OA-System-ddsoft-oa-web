import type { FlatResponseData } from '@sa/axios';
import { request } from '@/service/request';

/**
 * 登录配置相关 API
 * 对齐trunk /src/api/login.js
 */

// 登录配置 API

/** 登录配置聚合载荷（/admin/loginConfig/form） */
export interface LoginConfigResult {
  config: {
    accountFlag: number;
    mobileFlag: number;
    wxLogin: number;
    qqLogin: number;
  };
  styleList: LoginStyle[];
}

/**
 * 新增/更新登录模式配置
 * trunk: login.js saveLoginConfig
 */
export function saveLoginConfig(data: {
  accountFlag?: number;
  mobileFlag?: number;
  wxLogin?: number;
  qqLogin?: number;
}): Promise<FlatResponseData<unknown, void>> {
  return request<void>({
    url: '/admin/loginConfig/saveConfig',
    method: 'post',
    data
  });
}

/**
 * 获取登录配置(所有)
 * trunk: login.js getLoginConfig
 */
export function getLoginConfig(): Promise<FlatResponseData<unknown, LoginConfigResult>> {
  return request<LoginConfigResult>({
    url: '/admin/loginConfig/form',
    method: 'get'
  });
}

/**
 * 保存登录样式配置
 * trunk: login.js saveLoginStyle
 */
export function saveLoginStyle(data: LoginStyle): Promise<FlatResponseData<unknown, void>> {
  return request<void>({
    url: '/admin/loginConfig/saveStyle',
    method: 'post',
    data
  });
}

/**
 * 样式生效
 * trunk: login.js toStyleWork
 */
export function toStyleWork(params: { id: string | number }): Promise<FlatResponseData<unknown, void>> {
  return request<void>({
    url: '/admin/loginConfig/styleWork',
    method: 'get',
    params
  });
}

/**
 * 获取生效的登录配置
 * trunk: login.js getInWorkConfig
 */
export function getInWorkConfig(): Promise<FlatResponseData<unknown, any>> {
  return request<any>({
    url: '/admin/loginConfig/getInWorkConfig',
    method: 'get'
  });
}

// 类型定义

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
