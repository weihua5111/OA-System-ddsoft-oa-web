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
 *   1. 本组件**只是一个登录框**（20261008 按需求收窄）：不含左侧品牌区（logo / 系统名 /
 *      插画 / 波浪 / 标语），也不含卡片下方的页脚（版权与页脚链接）。
 *      整页背景与配图归画布背景层，主题色跟随画布与全局主题。
 *   2. 默认值必须是「系统当前版」登录框的真实默认值：设置面板与画布渲染共读本文件的
 *      DEFAULT_LOGIN_PAGE_CONFIG，两处各写一份必然出现「拖进来一套文案、面板回显另一套」。
 *   3. 字段一律可选（渲染侧全部走 `?? 默认值` 兜底），老数据缺字段不会渲染成空白。
 */

import type { BusinessComponentConfig } from './index';

/**
 * 登录框样式。
 * 与「登录页面设置」（/svc/login-settings）的 7 套模板一一对应 ——
 * 那边是整页模板（含左侧品牌区/整页背景），这里只取各自的**登录框视觉**：
 * 卡片底色/圆角/阴影、输入框形态、按钮形态、第三方图标形态。
 * 20261008-chenweihua
 */
export type LoginPageStyle = 'system' | 'default' | 'feishu' | 'modern' | 'darktech' | 'minimal' | 'gradient';

/** 登录页面配置（仅登录框范围内的可配置项） */
export interface LoginPageConfig extends BusinessComponentConfig {
  type: 'loginPage';
  /** 登录框样式（默认 system = 系统当前版） */
  loginStyle?: LoginPageStyle;
  /**
   * 输入框之间的上下间距（px）。
   * 默认 12，与原系统当前版手感的紧致度一致；0 表示贴合。
   * 渲染侧与设置面板都会按 LOGIN_PAGE_FORM_GAP_MIN / MAX 夹紧，防止手填离谱值撑破卡片。
   */
  formGap?: number;
  /** 欢迎语（表单副标题前缀：`{欢迎语}，请输入您的账户信息`） */
  welcomeText?: string;
  /** 用户名输入框占位文字 */
  usernamePlaceholder?: string;
  /** 密码输入框占位文字 */
  passwordPlaceholder?: string;
  /** 登录按钮文字 */
  loginButtonText?: string;
  /** 登录标题（标题栏第一行，默认「登录到您的账户」） */
  loginTitle?: string;
  /** 登录副标题（标题栏第二行，默认「请输入您的账户信息」；留空回退欢迎语拼接） */
  loginSubtitle?: string;
  /** 自定义登录按钮背景色（十六进制，如 #0e42d2；空 = 跟随样式默认色） */
  loginButtonColor?: string;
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
  /** 微信登录跳转链接 */
  wechatLink?: string;
  /** 微信登录按钮文字（默认「微信登录」） */
  wechatText?: string;
  /** QQ 登录启用 */
  qqEnabled?: boolean;
  /** QQ 登录跳转链接 */
  qqLink?: string;
  /** QQ 登录按钮文字（默认「QQ登录」） */
  qqText?: string;
  /** 微博登录启用 */
  weiboEnabled?: boolean;
  /** 微博登录跳转链接 */
  weiboLink?: string;
  /** 微博登录按钮文字（默认「微博登录」） */
  weiboText?: string;
}

/** 输入框上下间距的默认值与可调范围（px）。设置面板与渲染侧共用，避免两处各写一份 */
export const LOGIN_PAGE_FORM_GAP_DEFAULT = 12;
export const LOGIN_PAGE_FORM_GAP_MIN = 0;
export const LOGIN_PAGE_FORM_GAP_MAX = 40;

/** 系统当前版登录框的默认配置（与 svc-login-settings 的 defaultConfigOfSystem 同值） */
export const DEFAULT_LOGIN_PAGE_CONFIG: LoginPageConfig = {
  type: 'loginPage',
  loginStyle: 'system',
  formGap: LOGIN_PAGE_FORM_GAP_DEFAULT,
  welcomeText: '欢迎回来',
  usernamePlaceholder: '请输入用户名',
  passwordPlaceholder: '请输入密码',
  loginButtonText: '登 录',
  loginTitle: '登录到您的账户',
  loginSubtitle: '请输入您的账户信息',
  loginButtonColor: '',
  rememberMeText: '记住我',
  forgetPasswordText: '忘记密码？',
  forgetPasswordLink: '/reset-pwd',
  registerText: '注册账号',
  registerLink: '/register',
  thirdPartyTitle: '其他登录方式',
  wechatEnabled: true,
  wechatLink: '#',
  // 20261019-chenweihua：第三方按钮文字原为 PwdLogin 内写死，改为跟随配置
  wechatText: '微信登录',
  qqEnabled: true,
  qqLink: '#',
  qqText: 'QQ登录',
  weiboEnabled: false,
  weiboLink: '#',
  weiboText: '微博登录'
};
