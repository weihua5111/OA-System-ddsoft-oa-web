/**
 * 登录页面设置 API
 * 对应后端 Controller：org.dromara.system.controller.system.SysLoginSettingsController
 *
 * 接口列表：
 *   GET    /system/loginSettings               获取当前登录页完整设置（无需鉴权）
 *   GET    /system/loginSettings/template/{id} 获取单个模板配置（无需鉴权）
 *   PUT    /system/loginSettings               保存登录页完整设置（需鉴权）
 *   PUT    /system/loginSettings/template/{id} 保存单个模板配置（需鉴权）
 *   DELETE /system/loginSettings/reset         重置为默认设置（需鉴权）
 */
import { request } from '@/service/request';

/** 页脚链接项 */
export interface FooterLinkItemApi {
  text: string;
  link: string;
}

/** 单个模板配置 */
export interface LoginTemplateConfigApi {
  templateId: string;
  logoUrl: string;
  logoLink: string;
  systemName: string;
  systemNameLink: string;
  backgroundImageUrl: string;
  illustrationUrl: string;
  welcomeText: string;
  usernamePlaceholder: string;
  passwordPlaceholder: string;
  loginButtonText: string;
  rememberMeText: string;
  forgetPasswordText: string;
  forgetPasswordLink: string;
  registerText: string;
  registerLink: string;
  thirdPartyTitle: string;
  wechatEnabled: boolean;
  wechatIcon: string;
  wechatLink: string;
  qqEnabled: boolean;
  qqIcon: string;
  qqLink: string;
  weiboEnabled: boolean;
  weiboIcon: string;
  weiboLink: string;
  footerText: string;
  footerLinks: FooterLinkItemApi[];
  primaryColor: string;
  /**
   * 自定义登录页路由（站内路径）。
   * 20261013-chenweihua：仅 templateId === 'custom' 时有意义 ——
   * 未登录 / 登录失效时直接落地到该路由，不经过内置 /login。
   */
  customRoute?: string;
}

/** 完整登录页设置 */
export interface LoginSettingsApi {
  activeTemplate: string;
  templates: Record<string, LoginTemplateConfigApi>;
}

/**
 * 获取当前登录页完整设置
 */
export function fetchGetLoginSettings() {
  return request<LoginSettingsApi>({
    url: '/system/loginSettings',
    method: 'get'
  });
}

/**
 * 获取单个模板配置
 */
export function fetchGetTemplateConfig(templateId: string) {
  return request<LoginTemplateConfigApi>({
    url: `/system/loginSettings/template/${templateId}`,
    method: 'get'
  });
}

/**
 * 保存登录页完整设置
 */
export function fetchSaveLoginSettings(data: LoginSettingsApi) {
  return request<boolean>({
    url: '/system/loginSettings',
    method: 'put',
    data
  });
}

/**
 * 保存单个模板配置
 */
export function fetchSaveTemplateConfig(templateId: string, data: LoginTemplateConfigApi) {
  return request<boolean>({
    url: `/system/loginSettings/template/${templateId}`,
    method: 'put',
    data
  });
}

/**
 * 重置为默认设置
 */
export function fetchResetLoginSettings() {
  return request<boolean>({
    url: '/system/loginSettings/reset',
    method: 'delete'
  });
}
