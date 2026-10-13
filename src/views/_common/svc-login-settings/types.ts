/**
 * 登录页面设置 - 类型定义
 *
 * 20260812-新建：定义登录页模板配置的数据结构。
 * 前端 localStorage 与后端接口共用同一结构，后端就绪后只需替换 useLoginSettings 内部实现。
 */

/**
 * 登录页模板 ID
 *
 * 20261013-chenweihua：新增 custom「全自定义」——
 * 该风格不使用内置模板渲染，而是把未登录 / 登录失效时的落地路由整体交给管理员
 * 配置的任意站内页面（典型场景：Studio 搭出来的自定义登录页）。
 */
export type LoginTemplateId =
  'system' | 'default' | 'feishu' | 'modern' | 'darktech' | 'minimal' | 'gradient' | 'custom';

/** 页脚链接项 */
export interface FooterLinkItem {
  /** 链接显示文字 */
  text: string;
  /** 链接地址 */
  link: string;
}

/** 单个登录页模板的配置 */
export interface LoginTemplateConfig {
  templateId: LoginTemplateId;

  // —— 品牌区 ——
  /** logo 图片 URL（空则使用模板默认 logo） */
  logoUrl: string;
  /** logo 点击跳转链接 */
  logoLink: string;
  /** 系统名称 */
  systemName: string;
  /** 系统名称点击跳转链接 */
  systemNameLink: string;

  // —— 背景与配图 ——
  /** 登录页背景图 URL */
  backgroundImageUrl: string;
  /** 装饰插画 URL（模板3 使用） */
  illustrationUrl: string;

  // —— 文案 ——
  /** 欢迎语 */
  welcomeText: string;
  /** 用户名输入框占位文字 */
  usernamePlaceholder: string;
  /** 密码输入框占位文字 */
  passwordPlaceholder: string;
  /** 登录按钮文字 */
  loginButtonText: string;
  /** 记住我文字 */
  rememberMeText: string;
  /** 忘记密码文字 */
  forgetPasswordText: string;
  /** 忘记密码跳转链接 */
  forgetPasswordLink: string;
  /** 注册文字 */
  registerText: string;
  /** 注册跳转链接 */
  registerLink: string;

  // —— 第三方登录 ——
  /** 「其他登录方式」标题 */
  thirdPartyTitle: string;
  /** 微信登录启用 */
  wechatEnabled: boolean;
  /** 微信图标 URL（空则用默认 SVG） */
  wechatIcon: string;
  /** 微信登录跳转链接 */
  wechatLink: string;
  /** QQ 登录启用 */
  qqEnabled: boolean;
  /** QQ 图标 URL */
  qqIcon: string;
  /** QQ 登录跳转链接 */
  qqLink: string;
  /** 微博登录启用 */
  weiboEnabled: boolean;
  /** 微博图标 URL */
  weiboIcon: string;
  /** 微博登录跳转链接 */
  weiboLink: string;

  // —— 页脚 ——
  /** 页脚文字 */
  footerText: string;
  /** 页脚链接列表（支持多个链接） */
  footerLinks: FooterLinkItem[];

  // —— 主题色覆盖 ——
  /** 主题色（空字符串=跟随系统主题色） */
  primaryColor: string;

  // —— 全自定义（templateId === 'custom' 时生效，其余模板忽略该字段）——
  /**
   * 自定义登录页路由（站内路径，如 /studio/preview/xxx/yyy）。
   * 未登录访问系统、或登录状态失效时，直接落地到该路由，不经过内置 /login。
   */
  customRoute: string;
}

/** 完整的登录页设置 */
export interface LoginSettings {
  /** 当前选中的模板 */
  activeTemplate: LoginTemplateId;
  /** 各模板的配置 */
  templates: Record<LoginTemplateId, LoginTemplateConfig>;
}

/** 模板元信息（用于设置页展示） */
export interface LoginTemplateMeta {
  id: LoginTemplateId;
  name: string;
  description: string;
}
