/**
 * 2026-10-06 chenweihua
 * Studio 业务组件素材注册
 *
 * 将 design/editor 的 73 个组件注册为 studio 素材
 * 支持拖入画布直接创建业务组件节点
 */

import type { MaterialItem } from '../../types/material';
import type { Paint } from '../../types/paint';
import type { ComponentSchema, ComponentType } from '../../types/schema';
import { DEFAULT_AFFAIRS_HALL_CONFIG, DEFAULT_APPS_HUB_CONFIG, DEFAULT_LOGIN_PAGE_CONFIG } from '../../types/business';
import { nextId } from '../../core/id';

/** ID 前缀 */
const BIZ_PREFIX = 'biz';

/**
 * 20261216-chenweihua（素材容器样式统一）：业务素材的 Viewer 一律不再自带卡片底色与圆角，
 * 外观完全由节点的 style 承载，右侧【样式】面板改背景 / 圆角才生效。
 * 为了「拖进来就是设计稿的样子」，原先写在组件里的圆角在这里转成素材的默认 radius；
 * 少数深色 / 渐变卡片（用户信息(一)、天气）还要配套默认 fill，否则白字会落在白底上看不见。
 */

/**
 * 20261216-chenweihua：素材的默认「卡片底色」。
 * 用户信息(一)、天气这类素材原本在 Viewer 里写死了一层紫色渐变，白色文字压在渐变上；
 * 底色属于外观，按约定改由节点 style.fill 承载（右侧【样式】面板可改），
 * Viewer 里那层渐变删掉后必须在这里等价还原，否则拖进来变成白底白字。
 * angle 直接沿用 CSS linear-gradient 的角度约定，无需换算（见 types/paint.ts）。
 */
const GRADIENT_CARD: Paint = {
  type: 'linear',
  angle: 135,
  stops: [
    { pos: 0, color: '#667eea' },
    { pos: 1, color: '#764ba2' }
  ]
};

/** 创建业务组件节点的参数 */
interface CreateBizNodeOptions {
  type: string;
  left: number;
  top: number;
  width: number;
  height: number;
  name: string;
  extra?: Record<string, unknown>;
}

/** 创建业务组件节点 */
function createBizNode(options: CreateBizNodeOptions): ComponentSchema {
  return {
    id: nextId(BIZ_PREFIX),
    type: `biz-${options.type}` as ComponentType,
    left: options.left,
    top: options.top,
    width: options.width,
    height: options.height,
    rotate: 0,
    name: options.name,
    zIndex: 0,
    locked: false,
    hidden: false,
    groupId: null,
    parentId: null,
    style: { fill: { type: 'solid', color: '#ffffff', opacity: 1 } },
    // 三个必填字段，早期版本漏了会直接 TS2739；补齐后新老素材走同一条路
    radius: 0,
    opacity: 1,
    props: {},
    ...(options.extra ?? {})
  };
}

/** 素材元信息 */
interface BizMaterialMeta {
  key: string;
  label: string;
  icon: string;
  type: string;
  category: 'shape' | 'biz';
  defaultSize: { width: number; height: number };
  /**
   * 20261214-chenweihua：拖入时写进节点的默认圆角。
   * 外观（背景/圆角/描边/阴影）统一由节点的 style + radius 承载，右侧【样式】面板随时可改，
   * 素材若要「拖入就有圆角」只需给这个值，Viewer 侧不要再画一层卡片外壳（会和节点圆角冲突）。
   */
  radius?: number;
  /**
   * 20261216-chenweihua：拖入时写进节点的默认填充，覆盖 createBizNode 的白色底。
   * 与 radius 同一套约定：底色由节点承载、【样式】面板可改，Viewer 侧不再自铺背景。
   */
  fill?: Paint;
  /**
   * 20261008-chenweihua：拖入时写进 props.config 的初始配置。
   * 缺省只写 `{ type }`，渲染侧靠自己兜默认值；登录页面这类「整页有默认文案」的组件
   * 必须带全量默认值 —— 否则画布上是一片空壳，设置面板也回显不出默认文案。
   */
  config?: Record<string, unknown>;
}

/** 形状类素材 */
const SHAPE_MATERIALS: BizMaterialMeta[] = [
  {
    key: 'shape.businessContainer',
    label: '业务容器',
    icon: 'i-lucide-box',
    type: 'businessContainer',
    category: 'shape',
    defaultSize: { width: 400, height: 300 },
    radius: 8,
    // 20261009-chenweihua：对齐 design 缺省内容类型 page，拖入即可在【设置】里看到页面配置
    config: { contentType: 'page' }
  },
  {
    key: 'shape.layoutContainer',
    label: '布局容器',
    icon: 'i-lucide-layout-template',
    type: 'layoutContainer',
    category: 'shape',
    defaultSize: { width: 800, height: 600 },
    radius: 8
  },
  {
    key: 'shape.page',
    label: '页面',
    icon: 'i-lucide-file-text',
    type: 'page',
    category: 'shape',
    defaultSize: { width: 400, height: 300 },
    radius: 8
  },
  {
    key: 'shape.menu',
    label: '菜单',
    icon: 'i-lucide-menu',
    type: 'menu',
    category: 'shape',
    defaultSize: { width: 200, height: 400 }
  },
  {
    key: 'shape.carousel',
    label: '轮播图',
    icon: 'i-lucide-images',
    type: 'carousel',
    category: 'shape',
    defaultSize: { width: 400, height: 200 },
    radius: 8
  },
  {
    key: 'shape.app',
    label: '应用',
    icon: 'i-lucide-app-window',
    type: 'app',
    category: 'shape',
    defaultSize: { width: 300, height: 200 },
    radius: 8
  },
  {
    key: 'shape.folder',
    label: '文件',
    icon: 'i-lucide-folder',
    type: 'folder',
    category: 'shape',
    defaultSize: { width: 300, height: 300 },
    // 20261214-chenweihua：观感对齐工作台「常用资料」后，卡片外壳（背景/圆角/描边/阴影）由节点承载，
    // 圆角只挂到节点默认样式上（右侧【样式】面板可改），Viewer 侧不再自带外壳避免双圆角
    radius: 14,
    // materials 留空 = 跟随【工作台设置】里已配置的常用资料；默认列表视图
    config: { materialView: 'list' }
  },
  {
    key: 'shape.articleList',
    label: '文章列表',
    icon: 'i-lucide-list',
    type: 'articleList',
    category: 'shape',
    defaultSize: { width: 300, height: 400 },
    radius: 8
  },
  {
    key: 'shape.search',
    label: '搜索',
    icon: 'i-lucide-search',
    type: 'search',
    category: 'shape',
    defaultSize: { width: 300, height: 48 }
  }
];

/** 业务组件素材 */
const BIZ_MATERIALS: BizMaterialMeta[] = [
  // 门户类
  {
    key: 'biz.banShiTong',
    label: '办事通',
    icon: 'i-lucide-building-2',
    type: 'banShiTong',
    category: 'biz',
    defaultSize: { width: 800, height: 600 }
  },
  // 用户信息
  {
    key: 'biz.userInfoOne',
    label: '用户信息(一)',
    icon: 'i-lucide-user',
    type: 'userInfoOne',
    category: 'biz',
    defaultSize: { width: 300, height: 240 },
    radius: 12,
    fill: GRADIENT_CARD
  },
  {
    key: 'biz.userInfoTwo',
    label: '用户信息(二)',
    icon: 'i-lucide-user-check',
    type: 'userInfoTwo',
    category: 'biz',
    // 20261216-chenweihua：组件重做为个人信息卡，内容实测高约 160，落盘尺寸收到 180 免底部留白
    defaultSize: { width: 300, height: 180 },
    radius: 12
  },
  {
    key: 'biz.userInfoThree',
    label: '用户信息(三)',
    icon: 'i-lucide-user-cog',
    type: 'userInfoThree',
    category: 'biz',
    defaultSize: { width: 300, height: 120 },
    radius: 10
  },
  // 快捷应用
  // 20261216-chenweihua：快捷应用(一)/快捷应用(二)已从素材面板下架，只保留(三)。
  // 注意：只删素材注册，不删 viewerRegistry/capabilities/ComponentType —— 历史页面里已存在的
  // biz-quickApp、biz-quickApp2 节点仍要能正常渲染与编辑，删了会导致老页面白块。
  {
    key: 'biz.quickApp3',
    label: '快捷应用(三)',
    icon: 'i-lucide-layout-grid',
    type: 'quickApp3',
    category: 'biz',
    defaultSize: { width: 300, height: 250 },
    radius: 12
  },
  {
    key: 'biz.recentApp',
    label: '最近使用',
    icon: 'i-lucide-history',
    type: 'recentApp',
    category: 'biz',
    defaultSize: { width: 300, height: 200 },
    radius: 12
  },
  // 业务面板
  {
    key: 'biz.businessPanel',
    label: '业务面板',
    icon: 'i-lucide-panel-top',
    type: 'businessPanel',
    category: 'biz',
    defaultSize: { width: 300, height: 200 },
    radius: 12
  },
  {
    key: 'biz.processStart',
    label: '发起流程',
    icon: 'i-lucide-play-circle',
    type: 'processStart',
    category: 'biz',
    defaultSize: { width: 300, height: 300 },
    radius: 12
  },
  {
    key: 'biz.flowReport',
    label: '流程统计',
    icon: 'i-lucide-bar-chart-3',
    type: 'flowReport',
    category: 'biz',
    defaultSize: { width: 400, height: 300 },
    radius: 12
  },
  // 消息通讯
  {
    key: 'biz.comment',
    label: '评论',
    icon: 'i-lucide-message-circle',
    type: 'comment',
    category: 'biz',
    defaultSize: { width: 300, height: 200 },
    radius: 12
  },
  {
    key: 'biz.messagePanel1',
    label: '消息面板(一)',
    icon: 'i-lucide-mail',
    type: 'messagePanel1',
    category: 'biz',
    defaultSize: { width: 300, height: 300 },
    radius: 12
  },
  {
    key: 'biz.messagePanel2',
    label: '消息面板(二)',
    icon: 'i-lucide-inbox',
    type: 'messagePanel2',
    category: 'biz',
    defaultSize: { width: 300, height: 300 },
    radius: 12
  },
  // 新闻公告
  {
    key: 'biz.newsPanel',
    label: '新闻资讯(一)',
    icon: 'i-lucide-newspaper',
    type: 'newsPanel',
    category: 'biz',
    defaultSize: { width: 300, height: 300 },
    radius: 12
  },
  {
    key: 'biz.newsPanel2',
    label: '新闻资讯(二)',
    icon: 'i-lucide-rss',
    type: 'newsPanel2',
    category: 'biz',
    defaultSize: { width: 300, height: 300 },
    radius: 12
  },
  {
    key: 'biz.noticePanel',
    label: '公司公告(一)',
    icon: 'i-lucide-megaphone',
    type: 'noticePanel',
    category: 'biz',
    defaultSize: { width: 300, height: 300 },
    radius: 12
  },
  {
    key: 'biz.noticePanel2',
    label: '通知公告',
    icon: 'i-lucide-bell-ring',
    type: 'noticePanel2',
    category: 'biz',
    defaultSize: { width: 300, height: 300 },
    radius: 12
  },
  // 日程日历
  {
    key: 'biz.calendar',
    label: '日程(简)',
    icon: 'i-lucide-calendar',
    type: 'calendar',
    category: 'biz',
    defaultSize: { width: 300, height: 200 },
    radius: 8
  },
  {
    key: 'biz.calendar1',
    label: '日历(一)',
    icon: 'i-lucide-calendar-days',
    type: 'calendar1',
    category: 'biz',
    defaultSize: { width: 350, height: 350 },
    radius: 8
  },
  {
    key: 'biz.calendar2',
    label: '日历(二)',
    icon: 'i-lucide-calendar-range',
    type: 'calendar2',
    category: 'biz',
    defaultSize: { width: 350, height: 400 },
    radius: 8
  },
  // 会议
  {
    key: 'biz.conferencePanel',
    label: '会议(简)',
    icon: 'i-lucide-video',
    type: 'conferencePanel',
    category: 'biz',
    defaultSize: { width: 300, height: 150 },
    radius: 12
  },
  {
    key: 'biz.conferencePanel2',
    label: '会议列表',
    icon: 'i-lucide-video-off',
    type: 'conferencePanel2',
    category: 'biz',
    defaultSize: { width: 300, height: 300 },
    radius: 12
  },
  // 项目
  {
    key: 'biz.projectPanel',
    label: '项目(一)',
    icon: 'i-lucide-folder-git',
    type: 'projectPanel',
    category: 'biz',
    defaultSize: { width: 300, height: 300 },
    radius: 12
  },
  {
    key: 'biz.projectPanel2',
    label: '项目(二)',
    icon: 'i-lucide-folder-kanban',
    type: 'projectPanel2',
    category: 'biz',
    defaultSize: { width: 300, height: 300 },
    radius: 12
  },
  // 任务
  {
    key: 'biz.taskPanel',
    label: '任务(一)',
    icon: 'i-lucide-check-square',
    type: 'taskPanel',
    category: 'biz',
    defaultSize: { width: 300, height: 300 },
    radius: 12
  },
  {
    key: 'biz.taskPanel1',
    label: '任务(二)',
    icon: 'i-lucide-check-circle-2',
    type: 'taskPanel1',
    category: 'biz',
    defaultSize: { width: 300, height: 300 },
    radius: 12
  },
  {
    key: 'biz.taskPanel2',
    label: '任务看板',
    icon: 'i-lucide-kanban',
    type: 'taskPanel2',
    category: 'biz',
    defaultSize: { width: 400, height: 300 },
    radius: 12
  },
  {
    key: 'biz.taskPanel3',
    label: '任务(三)',
    icon: 'i-lucide-list-todo',
    type: 'taskPanel3',
    category: 'biz',
    defaultSize: { width: 300, height: 300 },
    radius: 12
  },
  // 待办
  {
    key: 'biz.backlogPanel',
    label: '待办事项(一)',
    icon: 'i-lucide-clipboard-list',
    type: 'backlogPanel',
    category: 'biz',
    defaultSize: { width: 300, height: 300 },
    radius: 12
  },
  {
    key: 'biz.backlogPanel2',
    label: '待办事项(二)',
    icon: 'i-lucide-clipboard-check',
    type: 'backlogPanel2',
    category: 'biz',
    defaultSize: { width: 300, height: 300 }
  },
  // 工作协同
  {
    key: 'biz.workGroup',
    label: '工作小组',
    icon: 'i-lucide-users',
    type: 'workGroup',
    category: 'biz',
    defaultSize: { width: 300, height: 300 },
    radius: 12
  },
  {
    key: 'biz.keyTask',
    label: '关键任务',
    icon: 'i-lucide-key-round',
    type: 'keyTask',
    category: 'biz',
    defaultSize: { width: 300, height: 250 },
    radius: 12
  },
  // 文件
  {
    key: 'biz.fliePanel',
    label: '文件面板',
    icon: 'i-lucide-files',
    type: 'fliePanel',
    category: 'biz',
    defaultSize: { width: 300, height: 300 },
    radius: 12
  },
  // 考勤
  {
    key: 'biz.checkIn',
    label: '打卡(简)',
    icon: 'i-lucide-map-pin',
    type: 'checkIn',
    category: 'biz',
    defaultSize: { width: 200, height: 120 },
    radius: 8
  },
  {
    key: 'biz.checkIn2',
    label: '打卡(二)',
    icon: 'i-lucide-map-pinned',
    type: 'checkIn2',
    category: 'biz',
    defaultSize: { width: 250, height: 150 },
    radius: 8
  },
  {
    key: 'biz.checkIn3',
    label: '考勤统计',
    icon: 'i-lucide-bar-chart-2',
    type: 'checkIn3',
    category: 'biz',
    defaultSize: { width: 300, height: 200 },
    radius: 8
  },
  {
    key: 'biz.checkIn4',
    label: '考勤汇总',
    icon: 'i-lucide-pie-chart',
    type: 'checkIn4',
    category: 'biz',
    defaultSize: { width: 300, height: 200 },
    radius: 8
  },
  {
    key: 'biz.checkInPanel1',
    label: '考勤面板',
    icon: 'i-lucide-clock',
    type: 'checkInPanel1',
    category: 'biz',
    defaultSize: { width: 300, height: 250 },
    radius: 8
  },
  // 数据
  {
    key: 'biz.weather',
    label: '天气',
    icon: 'i-lucide-cloud-sun',
    type: 'weather',
    category: 'biz',
    defaultSize: { width: 250, height: 200 },
    radius: 12,
    fill: GRADIENT_CARD
  },
  {
    key: 'biz.dataSelector',
    label: '数据选择器',
    icon: 'i-lucide-database',
    type: 'dataSelector',
    category: 'biz',
    defaultSize: { width: 300, height: 300 },
    radius: 8
  },
  {
    key: 'biz.tableComponent',
    label: '数据表格',
    icon: 'i-lucide-table',
    type: 'tableComponent',
    category: 'biz',
    defaultSize: { width: 400, height: 300 },
    radius: 8
  },
  {
    key: 'biz.rankingList',
    label: '排行榜',
    icon: 'i-lucide-trophy',
    type: 'rankingList',
    category: 'biz',
    defaultSize: { width: 300, height: 400 },
    radius: 8
  },
  {
    key: 'biz.dataCenter',
    label: '数据中心',
    icon: 'i-lucide-bar-chart-4',
    type: 'dataCenter',
    category: 'biz',
    defaultSize: { width: 400, height: 300 },
    radius: 8
  },
  {
    key: 'biz.statistical',
    label: '统计分析',
    icon: 'i-lucide-line-chart',
    type: 'statistical',
    category: 'biz',
    defaultSize: { width: 400, height: 300 },
    radius: 8
  },
  // 媒体
  {
    key: 'biz.slideshow',
    label: '幻灯片',
    icon: 'i-lucide-presentation',
    type: 'slideshow',
    category: 'biz',
    defaultSize: { width: 400, height: 250 },
    radius: 8
  },
  {
    key: 'biz.carouselPanel',
    label: '轮播面板',
    icon: 'i-lucide-monitor-play',
    type: 'carouselPanel',
    category: 'biz',
    defaultSize: { width: 400, height: 200 },
    radius: 8
  },
  {
    key: 'biz.mindmap',
    label: '思维导图',
    icon: 'i-lucide-git-branch',
    type: 'mindmap',
    category: 'biz',
    defaultSize: { width: 500, height: 400 },
    radius: 8
  },
  // 通讯录
  {
    key: 'biz.addressBook',
    label: '通讯录(一)',
    icon: 'i-lucide-contact',
    type: 'addressBook',
    category: 'biz',
    defaultSize: { width: 300, height: 300 },
    radius: 12
  },
  {
    key: 'biz.addressBook2',
    label: '通讯录(二)',
    icon: 'i-lucide-contact-2',
    type: 'addressBook2',
    category: 'biz',
    defaultSize: { width: 300, height: 300 },
    radius: 12
  },
  {
    key: 'biz.addressBook3',
    label: '通讯录(三)',
    icon: 'i-lucide-book-user',
    type: 'addressBook3',
    category: 'biz',
    defaultSize: { width: 300, height: 350 },
    radius: 12
  },
  // 办公
  {
    key: 'biz.mealPanel',
    label: '订餐',
    icon: 'i-lucide-utensils',
    type: 'mealPanel',
    category: 'biz',
    defaultSize: { width: 250, height: 200 },
    radius: 12
  },
  {
    key: 'biz.dutyManagement',
    label: '排班管理',
    icon: 'i-lucide-calendar-clock',
    type: 'dutyManagement',
    category: 'biz',
    defaultSize: { width: 300, height: 300 },
    radius: 12
  },
  // 政务
  {
    key: 'biz.affairsTopic',
    label: '政务专题',
    icon: 'i-lucide-landmark',
    type: 'affairsTopic',
    category: 'biz',
    defaultSize: { width: 300, height: 200 },
    radius: 12
  },
  {
    key: 'biz.newFlow',
    label: '新流程',
    icon: 'i-lucide-file-plus',
    type: 'newFlow',
    category: 'biz',
    defaultSize: { width: 300, height: 250 },
    radius: 12
  },
  {
    key: 'biz.affairsPlatformNav',
    label: '政务服务导航',
    icon: 'i-lucide-compass',
    type: 'affairsPlatformNav',
    category: 'biz',
    defaultSize: { width: 350, height: 300 },
    radius: 12
  },
  // 工作台
  {
    key: 'biz.carouselBanner',
    label: '轮播横幅',
    icon: 'i-lucide-image-plus',
    type: 'carouselBanner',
    category: 'biz',
    defaultSize: { width: 400, height: 150 },
    radius: 12
  },
  {
    key: 'biz.solidBanner',
    label: '纯色横幅',
    icon: 'i-lucide-rectangle-horizontal',
    type: 'solidBanner',
    category: 'biz',
    defaultSize: { width: 400, height: 120 },
    radius: 12
  },
  {
    key: 'biz.personalPanel',
    label: '个人面板',
    icon: 'i-lucide-user-round-cog',
    type: 'personalPanel',
    category: 'biz',
    // 20261215-chenweihua：横幅是整宽卡片，高度按工作台实测（上下 24 内边距 + 标题 + 日期胶囊）给到 140
    defaultSize: { width: 1200, height: 140 },
    radius: 16,
    config: { bannerColorMode: 'theme' }
  },
  // 20261217-chenweihua：个人面板2 = 浅色横幅（右侧配图 + 副标题文案）+ 四张统计卡。
  // 高度按「横幅 ~104 + 间距 12 + 卡片 ~84」给到 200；主标题不可配，渲染时按当前登录用户自动生成。
  // 默认四格直接对准审批页前四个 tab：value 留空 → 显示 /workflow/task/counts 的真实角标数；
  // url 预填同名 tab（?tab=todo/done/myApply/cc 由 approval 页 applyRouteQuery 支持），点击新窗口打开。
  {
    key: 'biz.personalPanel2',
    label: '个人面板2',
    icon: 'i-lucide-layout-dashboard',
    type: 'personalPanel2',
    category: 'biz',
    defaultSize: { width: 1200, height: 200 },
    radius: 16,
    config: {
      bannerColorMode: 'theme',
      subtitleText: '班主任工作台 · 班级管理更高效 · 家校沟通更顺畅',
      stats: [
        { label: '待我办理', value: '', unit: '项', url: '/workflow/workflow/approval?tab=todo' },
        { label: '我已办理', value: '', unit: '件', url: '/workflow/workflow/approval?tab=done' },
        { label: '我的申请', value: '', unit: '件', url: '/workflow/workflow/approval?tab=myApply' },
        { label: '抄送给我', value: '', unit: '条', url: '/workflow/workflow/approval?tab=cc' }
      ]
    }
  },
  {
    key: 'biz.dynamicData',
    label: '动态数据',
    icon: 'i-lucide-activity',
    type: 'dynamicData',
    category: 'biz',
    // 20261215-chenweihua：预览改为工作台顶部那排统计卡（四张等宽、强制一行），
    // 默认宽度按「四张卡各 ~150px + 3 个 12px 间距 + 内边距」给到 700，太窄会把数字挤没
    defaultSize: { width: 700, height: 100 },
    // 外壳（背景 / 圆角）归节点盒，与「文件」「系统应用」同档；四张卡各自仍保留 12px 圆角
    radius: 14
  },
  {
    key: 'biz.todoData',
    label: '待办数据',
    icon: 'i-lucide-check-circle',
    type: 'todoData',
    category: 'biz',
    // 20261214-chenweihua：改为复用工作台的「日历 + 待办」合并卡片，300×150 装不下左右两栏
    // （左栏日历固定 210px 宽、右栏待办列表），按工作台该行的实际尺寸（400 高）量级取默认值。
    defaultSize: { width: 720, height: 360 }
  },
  {
    key: 'biz.noticeColumn',
    label: '公告栏',
    icon: 'i-lucide-scroll-text',
    type: 'noticeColumn',
    category: 'biz',
    defaultSize: { width: 300, height: 200 },
    radius: 8
  },
  {
    key: 'biz.quickEntry',
    label: '常用入口',
    icon: 'i-lucide-zap',
    type: 'quickEntry',
    category: 'biz',
    defaultSize: { width: 300, height: 200 },
    radius: 12
  },
  {
    key: 'biz.systemApps',
    label: '系统应用',
    icon: 'i-lucide-app-window-mac',
    type: 'systemApps',
    category: 'biz',
    defaultSize: { width: 300, height: 250 },
    // 20261214-chenweihua：默认长方形（工作台「系统应用」观感）；不指定分类 = 取全部已启用分类下的应用
    // 圆角挂在节点上（右侧【样式】面板可改），Viewer 侧不再自带卡片外壳
    radius: 14,
    config: { appStyle: 'rect', appCategoryIds: [] }
  },
  {
    key: 'biz.commonMaterials',
    label: '常用资料',
    icon: 'i-lucide-book-open',
    type: 'commonMaterials',
    category: 'biz',
    defaultSize: { width: 300, height: 250 },
    radius: 12
  },
  // 20261008-chenweihua：登录页面。只做登录框本身（无左侧品牌区、无页脚），
  // 默认 460×620 是一个登录卡片放得开的尺寸；拖进来就能直接看效果、改文案。
  {
    key: 'biz.loginPage',
    label: '登录页面',
    icon: 'i-lucide-log-in',
    type: 'loginPage',
    category: 'biz',
    defaultSize: { width: 460, height: 620 },
    config: { ...DEFAULT_LOGIN_PAGE_CONFIG }
  },
  // 20261101-chenweihua：办事平台。把 /wecom/hall/home 政务办事大厅整页搬进画布，
  // 与「办事通」同组展示；默认 1280×800 是按大厅内容区的实际宽度定的，拖进来不用再改尺寸。
  {
    key: 'biz.affairsHall',
    label: '办事平台',
    icon: 'i-lucide-landmark',
    type: 'affairsHall',
    category: 'biz',
    defaultSize: { width: 1280, height: 800 },
    config: { ...DEFAULT_AFFAIRS_HALL_CONFIG }
  },
  // 20261101-chenweihua：综合应用。/wecom 的【应用】模块整块搬进画布（真实组件 wecom-apps），
  // 默认 1000×720 是按模块自身的容器留白定的，拖进来就能看到完整的三段应用列表。
  {
    key: 'biz.appsHub',
    label: '综合应用',
    icon: 'i-lucide-layout-grid',
    type: 'appsHub',
    category: 'biz',
    defaultSize: { width: 1000, height: 720 },
    config: { ...DEFAULT_APPS_HUB_CONFIG }
  }
];

/** 生成 MaterialItem */
function toMaterialItem(meta: BizMaterialMeta): MaterialItem {
  const fullType = `biz-${meta.type}` as ComponentType;
  return {
    key: meta.key,
    label: meta.label,
    type: fullType,
    category: meta.category as any,
    icon: meta.icon,
    defaultSize: meta.defaultSize,
    create: (left, top) =>
      createBizNode({
        type: meta.type,
        left,
        top,
        width: meta.defaultSize.width,
        height: meta.defaultSize.height,
        name: meta.label,
        extra: {
          ...(meta.radius == null ? {} : { radius: meta.radius }),
          ...(meta.fill == null ? {} : { style: { fill: meta.fill } }),
          props: {
            type: meta.type,
            config: { type: meta.type, ...(meta.config ?? {}) }
          }
        }
      })
  };
}

/** 所有业务组件素材 */
export const BUSINESS_MATERIALS: MaterialItem[] = [
  ...SHAPE_MATERIALS.map(toMaterialItem),
  ...BIZ_MATERIALS.map(toMaterialItem)
];

/** 按分类分组 */
export const BUSINESS_MATERIAL_GROUPS = [
  {
    name: 'shape',
    label: '形状',
    items: SHAPE_MATERIALS.map(toMaterialItem)
  },
  {
    name: 'biz',
    label: '业务组件',
    items: BIZ_MATERIALS.map(toMaterialItem)
  }
];

export default BUSINESS_MATERIALS;
