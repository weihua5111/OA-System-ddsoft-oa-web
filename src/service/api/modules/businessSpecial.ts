/**
 * 业务专题 API
 * 覆盖：服务专题 / 事项专题 / 系统专题 / 登录配置
 * @author chenweihua
 */

import { request } from '@/service/request';

/** 专题实体 */
export interface SpecialDTO {
  id?: string;
  name?: string;
  title?: string;
  subTitle?: string;
  iconUrl?: string;
  coverImage?: string;
  routeUrl?: string;
  description?: string;
  content?: string;
  sortOrder?: number;
  status?: '1' | '0';
  viewCount?: number;
  likeCount?: number;
  enableAuth?: '0' | '1';
  authDeptIds?: string;
  authUserIds?: string;
  createBy?: string;
  createTime?: string;
  updateBy?: string;
  updateTime?: string;
  delFlag?: string;
  tenantCode?: string;
}

/** 登录配置实体 */
export interface LoginConfigDTO {
  id?: string;
  systemId?: string;
  configKey?: string;
  configValue?: string;
  configType?: 'login' | 'style';
  sortOrder?: number;
  status?: '1' | '0';
  createBy?: string;
  createTime?: string;
  updateBy?: string;
  updateTime?: string;
  delFlag?: string;
  tenantCode?: string;
}

/** 登录方式配置项 */
export interface LoginWayItem {
  key: string;
  label: string;
  icon: string;
  enabled: boolean;
}

// ==================== 服务专题 API ====================

export function fetchServiceSpecialList() {
  return request<SpecialDTO[]>({ url: '/market/special/service/list', method: 'get' });
}

export function fetchServiceSpecial(id: string) {
  return request<SpecialDTO>({ url: `/market/special/service/${id}`, method: 'get' });
}

export function saveServiceSpecial(data: SpecialDTO) {
  return request<void>({ url: '/market/special/service', method: 'post', data });
}

export function deleteServiceSpecial(id: string) {
  return request<void>({ url: `/market/special/service/${id}`, method: 'delete' });
}

// ==================== 事项专题 API ====================

export function fetchWorkSpecialList() {
  return request<SpecialDTO[]>({ url: '/market/special/work/list', method: 'get' });
}

export function fetchWorkSpecial(id: string) {
  return request<SpecialDTO>({ url: `/market/special/work/${id}`, method: 'get' });
}

export function saveWorkSpecial(data: SpecialDTO) {
  return request<void>({ url: '/market/special/work', method: 'post', data });
}

export function deleteWorkSpecial(id: string) {
  return request<void>({ url: `/market/special/work/${id}`, method: 'delete' });
}

// ==================== 系统专题 API ====================

export function fetchAppSpecialList() {
  return request<SpecialDTO[]>({ url: '/market/special/app/list', method: 'get' });
}

export function fetchAppSpecial(id: string) {
  return request<SpecialDTO>({ url: `/market/special/app/${id}`, method: 'get' });
}

export function saveAppSpecial(data: SpecialDTO) {
  return request<void>({ url: '/market/special/app', method: 'post', data });
}

export function deleteAppSpecial(id: string) {
  return request<void>({ url: `/market/special/app/${id}`, method: 'delete' });
}

// ==================== 登录配置 API ====================

export function fetchLoginConfigList(systemId: string, configType?: string) {
  return request<LoginConfigDTO[]>({
    url: '/market/special/login-config/list',
    method: 'get',
    params: { systemId, configType }
  });
}

export function saveLoginConfig(data: LoginConfigDTO) {
  return request<void>({ url: '/market/special/login-config', method: 'post', data });
}

export function deleteLoginConfig(id: string) {
  return request<void>({ url: `/market/special/login-config/${id}`, method: 'delete' });
}

export function chooseLoginConfig(systemId: string, configIds: string[]) {
  return request<void>({
    url: '/market/special/login-config/choose',
    method: 'post',
    params: { systemId },
    data: configIds
  });
}

/** 登录方式选项 */
export const LOGIN_WAY_OPTIONS: LoginWayItem[] = [
  { key: 'account', label: '账号密码登录', icon: 'i-ant-design-key-outlined', enabled: true },
  { key: 'sms', label: '手机验证码登录', icon: 'i-ant-design-mobile-outlined', enabled: false },
  { key: 'wechat', label: '微信登录', icon: 'i-ant-design-wechat-outlined', enabled: false },
  { key: 'qq', label: 'QQ登录', icon: 'i-ant-design-qq-outlined', enabled: false },
  { key: 'dingtalk', label: '钉钉登录', icon: 'i-ant-design-dingtalk-outlined', enabled: false },
  { key: 'feishu', label: '飞书登录', icon: 'i-ant-design-book-outlined', enabled: false }
];

/** 登录样式选项 */
export const LOGIN_STYLE_OPTIONS = [
  { value: 'default', label: '默认样式', preview: '' },
  { value: 'simple', label: '简约风格', preview: '' },
  { value: 'colorful', label: '多彩风格', preview: '' }
];
