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

/**
 * 20261019-chenweihua：登录页「全内容可配置」整改。
 *
 * 原配置只覆盖了 logo / 背景图 / 欢迎语 / 占位符 / 按钮等主要字段，
 * 各模板里仍有不少写死文案（表单标题「登录到您的账户」、副标题后缀
 * 「，请输入您的账户信息」、品牌标语「· 高效协同 · 智能办公」、
 * 「还没有账号？」、「技术支持」、第三方按钮文字、京东版的扫码/tab 文案等）。
 * 现按「不能有任何一处写死」的要求补齐为完整字段集：
 *   - 所有字符串字段都允许置空；为空时该处不渲染（而不是回退默认值），
 *     这样管理员删掉【欢迎语】后，副标题位只会显示自己填的文字。
 *   - 后台 merge 只对「字段缺失（旧数据没有该键）」补默认值，
 *     已保存的空字符串会原样保留，保证「清空」操作可持久化。
 */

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
  /** 无 logo 图片时占位块显示的文字（默认 SOFT/S，按模板不同） */
  logoText: string;

  // —— 背景与配图 ——
  /** 登录页背景图 URL */
  backgroundImageUrl: string;
  /** 装饰插画 URL（系统当前版左侧插画；空则用模板内置默认插画） */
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

  // —— 表单区标题（系统当前版 / 渐变玻璃版等有独立标题位的模板）——
  /** 表单主标题，如「登录到您的账户」 */
  formTitle: string;
  /**
   * 表单副标题。语义按模板：
   *   - 系统当前版：拼在欢迎语之后（`{欢迎语}{副标题}`），欢迎语为空时单独显示并自动剥掉前导标点
   *   - 现代分栏版：拼在系统名之后（`{系统名}{副标题}`），默认「 · 登录」
   *   - 极简白色版 / 渐变玻璃版：独立一行，默认「请输入您的账户信息继续」/「请输入您的账号信息」
   * 留空 = 不渲染该行。
   */
  formSubtitle: string;
  /** 品牌区标语后缀，拼在系统名之后（`{系统名} · {标语}`），默认「高效协同 · 智能办公」 */
  brandTagline: string;
  /** 品牌区描述（支持 \n 换行），现代分栏版 / 渐变玻璃版左侧展示 */
  heroDesc: string;
  /** 品牌区特性列表，现代分栏版 / 渐变玻璃版左侧展示；空数组 = 不渲染该区块 */
  featureItems: string[];
  /** 用户名输入框上方标签文字（有标签位的模板，默认「用户名」） */
  usernameLabel: string;
  /** 密码输入框上方标签文字（默认「密码」） */
  passwordLabel: string;
  /** 注册行前缀文字，如「还没有账号？」 */
  registerPrefix: string;

  // —— 第三方登录 ——
  /** 「其他登录方式」标题 */
  thirdPartyTitle: string;
  /** 微信登录启用 */
  wechatEnabled: boolean;
  /** 微信图标 URL（空则用默认 SVG） */
  wechatIcon: string;
  /** 微信登录跳转链接 */
  wechatLink: string;
  /** 微信登录按钮/链接显示文字，默认「微信登录」 */
  wechatText: string;
  /** QQ 登录启用 */
  qqEnabled: boolean;
  /** QQ 图标 URL */
  qqIcon: string;
  /** QQ 登录跳转链接 */
  qqLink: string;
  /** QQ 登录按钮/链接显示文字，默认「QQ登录」 */
  qqText: string;
  /** 微博登录启用 */
  weiboEnabled: boolean;
  /** 微博图标 URL */
  weiboIcon: string;
  /** 微博登录跳转链接 */
  weiboLink: string;
  /** 微博登录按钮/链接显示文字，默认「微博登录」 */
  weiboText: string;

  // —— 页脚 ——
  /** 页脚文字 */
  footerText: string;
  /** 页脚链接列表（支持多个链接） */
  footerLinks: FooterLinkItem[];
  /**
   * @deprecated 仅用于兼容历史配置与后端旧返回，界面已不再读取本字段。
   *
   * 【许可强制标识 · LICENSE 第 2 条】入口文案与点击绑定已改为硬编码，
   * 见 templates/render-utils.ts 的 techSupportHtml() 与各模板页脚。
   * 保留本字段是为了让旧版 localStorage / 后端数据仍能通过类型校验，
   * 任何渲染路径都不得重新引用它——重新引用等于恢复「可配置删除」，构成许可绕过。
   */
  techSupportText?: string;
  /**
   * @deprecated 同 techSupportText。入口点击统一弹出说明对话框，不再使用跳转链接。
   */
  techSupportLink?: string;

  // —— 主题色覆盖 ——
  /** 主题色（空字符串=跟随系统主题色） */
  primaryColor: string;

  // —— 京东风格版（templateId === 'darktech'）专属文案 ——
  /** 页眉右侧帮助文字，默认「登录页，快速建议」 */
  helpText: string;
  /** 「密码登录」页签文字 */
  tabPasswordText: string;
  /** 「短信登录」页签文字 */
  tabSmsText: string;
  /** 扫码区标题，默认「{systemName}APP扫码登录」（{systemName} 自动替换为系统名称） */
  qrTitle: string;
  /** 扫码区描述，默认「打开{systemName}APP，点击右上角扫一扫」 */
  qrDesc: string;
  /** 扫码区底部提示，默认「请使用APP扫码登录」 */
  qrTip: string;
  /** 扫码区二维码图片 URL（空则用模板内置占位图案） */
  qrImageUrl: string;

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
