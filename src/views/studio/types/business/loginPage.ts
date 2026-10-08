/**
 * 20261008-chenweihua
 * 登录页面（biz-loginPage）配置类型与默认值。
 *
 * 依赖：types/business/index.ts（BusinessComponentConfig）
 * 被依赖：materials/business/index.ts（拖入时的默认 config）、
 *         components/biz/loginPage/LoginPageViewer.vue（渲染兜底）、
 *         components/panels/biz-configs/LoginPageConfigBlock.vue（设置面板回显）
 *
 * 约束：
 *   1. 字段口径对齐 _common/svc-login-settings 的 LoginTemplateConfig（系统当前版登录页），
 *      只剔除三项 —— backgroundImageUrl / illustrationUrl（整页背景与配图归画布背景层）、
 *      primaryColor（主题色跟随画布与全局主题，不做组件级覆盖）。
 *   2. 默认值必须是「系统当前版」登录页的真实默认值，不能随手写：
 *      设置面板与画布渲染共读本文件的 DEFAULT_LOGIN_PAGE_CONFIG，
 *      两处各写一份必然出现「拖进来一套文案、面板回显另一套」。
 *   3. 字段一律可选（渲染侧全部走 `?? 默认值` 兜底），
 *      这样老数据缺字段不会渲染出空白。
 */

import type { BusinessComponentConfig } from './index';

/** 页脚链接项（登录页页脚可配多个链接） */
export interface LoginPageFooterLink {
  /** 链接显示文字 */
  text: string;
  /** 链接地址 */
  link: string;
}

/** 登录页面配置 */
export interface LoginPageConfig extends BusinessComponentConfig {
  type: 'loginPage';
  /** logo 图片地址（空则用主色方块占位） */
  logoUrl?: string;
  /** logo 点击跳转链接 */
  logoLink?: string;
  /** 系统名称 */
  systemName?: string;
  /** 系统名称点击跳转链接 */
  systemNameLink?: string;
  /** 欢迎语（左侧标语 + 表单副标题前缀） */
  welcomeText?: string;
  /** 用户名输入框占位文字 */
  usernamePlaceholder?: string;
  /** 密码输入框占位文字 */
  passwordPlaceholder?: string;
  /** 登录按钮文字 */
  loginButtonText?: string;
  /** 记住我文字 */
  rememberMeText?: string;
  /** 忘记密码文字 */
  forgetPasswordText?: string;
  /** 忘记密码跳转链接（空则退回站内重置密码模块） */
  forgetPasswordLink?: string;
  /** 注册文字 */
  registerText?: string;
  /** 注册跳转链接 */
  registerLink?: string;
  /** 「其他登录方式」区域标题 */
  thirdPartyTitle?: string;
  /** 微信登录启用 */
  wechatEnabled?: boolean;
  /** 微信图标地址（空则用内置图标） */
  wechatIcon?: string;
  /** 微信登录跳转链接 */
  wechatLink?: string;
  /** QQ 登录启用 */
  qqEnabled?: boolean;
  /** QQ 图标地址（空则用内置图标） */
  qqIcon?: string;
  /** QQ 登录跳转链接 */
  qqLink?: string;
  /** 微博登录启用 */
  weiboEnabled?: boolean;
  /** 微博图标地址（空则用内置图标） */
  weiboIcon?: string;
  /** 微博登录跳转链接 */
  weiboLink?: string;
  /** 页脚文字 */
  footerText?: string;
  /** 页脚链接列表 */
  footerLinks?: LoginPageFooterLink[];
}

/** 系统当前版登录页的默认配置（与 svc-login-settings 的 defaultConfigOfSystem 同值） */
export const DEFAULT_LOGIN_PAGE_CONFIG: LoginPageConfig = {
  type: 'loginPage',
  logoUrl: '',
  logoLink: '/',
  systemName: '思软OA办公系统',
  systemNameLink: '/',
  welcomeText: '欢迎回来',
  usernamePlaceholder: '请输入用户名',
  passwordPlaceholder: '请输入密码',
  loginButtonText: '登 录',
  rememberMeText: '记住我',
  forgetPasswordText: '忘记密码？',
  forgetPasswordLink: '/reset-pwd',
  registerText: '注册账号',
  registerLink: '/register',
  thirdPartyTitle: '其他登录方式',
  wechatEnabled: true,
  wechatIcon: '',
  wechatLink: '#',
  qqEnabled: true,
  qqIcon: '',
  qqLink: '#',
  weiboEnabled: false,
  weiboIcon: '',
  weiboLink: '#',
  footerText: '© 2026 思软科技',
  footerLinks: [
    { text: '关于我们', link: '/about' },
    { text: '联系我们', link: '/contact' },
    { text: '帮助中心', link: '/help' }
  ]
};
