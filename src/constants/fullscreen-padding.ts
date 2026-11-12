/**
 * 20260819-全屏模式下不加内容边距的路径前缀（全屏设计页名单，唯一维护入口）
 *
 * 通用边距规则：
 *  - 框架模式（菜单/标签导航）：布局统一注入 16px 内容边距（GlobalContent 的 p-16px）
 *  - 全屏模式（地址栏直接访问/新窗口/独立访问页）：
 *      · 本名单内的"全屏设计页"（外壳/设计器/登录/错误页）自身铺满全屏，不加边距
 *      · 其余业务页面同样注入 16px 边距，保证直接访问与框架访问视觉一致
 *
 * 本名单由 blank-layout 与 base-layout 共用，新增全屏设计页时只需在此追加前缀。
 * 注意：独立访问页（门户/大厅/表单市场等，路由 meta.standalone）由 base-layout 的
 * fullscreenShowPadding 单独判断，无需重复加入本名单。
 */
export const FULLSCREEN_NO_PADDING_PREFIXES = [
  '/workflow/workflow/hall-config', // 使用帮助配置 + 预览（复刻大厅详情页，内容需铺满页面宽度）
  '/wecom', // 企业微信主页外壳（不加边距）；/wecom/xxx 业务子页按常规页面处理
  '/home', // 首页外壳
  '/design', // 页面设计器
  '/studio', // Studio 综合设计工具（编辑器三栏铺满视口，加边距会挤压画布并撑出滚动条）
  '/rili-calendar', // 腾讯日历「日程管理」复刻页（1:1 复刻参考页，四周留白会破坏对照）
  // 帮文库：整屏独立站点，自带吸顶白底顶栏。布局注入的 16px 边距会让顶栏四周露出背景条，
  // 下拉时两侧形成明显的竖向空白带，故豁免边距，由页面自身的 max-w-[1440px] mx-auto 控制留白。
  '/help-docs',
  '/svc/login-editor', // 登录页设计编辑器（全屏拖拽）
  '/workflow/workflow/simple-flow-editor', // 极简流程图画布（贴边铺满，留白会挤小可画区域）
  '/login', // 登录
  '/social-callback', // 第三方回调
  '/404', // 错误页
  '/403',
  '/500'
];
