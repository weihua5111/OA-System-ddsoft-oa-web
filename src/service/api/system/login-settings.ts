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
  /** 无 logo 图片时占位块显示的文字 */
  logoText?: string;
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
  /** 表单主标题 */
  formTitle?: string;
  /** 表单副标题（拼接语义见前端 types.ts） */
  formSubtitle?: string;
  /** 品牌区标语后缀（系统名 · 标语） */
  brandTagline?: string;
  /** 品牌区描述（\n 换行） */
  heroDesc?: string;
  /** 品牌区特性列表 */
  featureItems?: string[];
  /** 用户名输入框标签 */
  usernameLabel?: string;
  /** 密码输入框标签 */
  passwordLabel?: string;
  /** 注册行前缀文字 */
  registerPrefix?: string;
  thirdPartyTitle: string;
  wechatEnabled: boolean;
  wechatIcon: string;
  wechatLink: string;
  /** 微信登录按钮/链接文字 */
  wechatText?: string;
  qqEnabled: boolean;
  qqIcon: string;
  qqLink: string;
  /** QQ 登录按钮/链接文字 */
  qqText?: string;
  weiboEnabled: boolean;
  weiboIcon: string;
  weiboLink: string;
  /** 微博登录按钮/链接文字 */
  weiboText?: string;
  footerText: string;
  footerLinks: FooterLinkItemApi[];
  /** 页脚「技术支持」文字 */
  techSupportText?: string;
  /** 页脚「技术支持」链接 */
  techSupportLink?: string;
  primaryColor: string;
  /** 京东风格版：页眉帮助文字 */
  helpText?: string;
  /** 京东风格版：「密码登录」页签 */
  tabPasswordText?: string;
  /** 京东风格版：「短信登录」页签 */
  tabSmsText?: string;
  /** 京东风格版：扫码标题（{systemName} 占位符） */
  qrTitle?: string;
  /** 京东风格版：扫码描述（{systemName} 占位符） */
  qrDesc?: string;
  /** 京东风格版：扫码提示 */
  qrTip?: string;
  /** 京东风格版：二维码图片 URL */
  qrImageUrl?: string;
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
