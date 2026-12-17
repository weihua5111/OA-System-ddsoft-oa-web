/**
 * 20261009-chenweihua
 * Viewer 组件注册表 —— 集中管理所有业务组件的按需加载映射。
 *
 * 设计原则：
 * 1. 单一职责：本文件只负责 type → loader 的映射，不耦合渲染逻辑。
 * 2. 显式 import() 路径：全部使用字面量字符串，确保 Vite 能在编译期正确分析
 *    动态 chunk 边界，实现真正的按需加载与独立代码分割。
 * 3. 新增组件只需在本文件追加一行，BusinessContainerViewer 无需改动，符合开闭原则。
 * 4. 别名（如 calendar / calendar1 共享同一组件）通过同值多键实现，无重复 loader。
 */

import { type Component, defineAsyncComponent } from 'vue';

export type ViewerLoader = () => Promise<{ default: Component }>;

/** 统一注册表 */
export const viewerRegistry: Record<string, ViewerLoader> = {
  /* 形状 */
  layoutContainer: () => import('../layoutContainer/LayoutContainerViewer.vue'),
  page: () => import('../page/PageViewer.vue'),
  menu: () => import('../menu/MenuViewer.vue'),
  carousel: () => import('../carousel/CarouselViewer.vue'),
  app: () => import('../app/AppViewer.vue'),
  folder: () => import('../folder/FolderViewer.vue'),
  articleList: () => import('../articleList/ArticleListViewer.vue'),
  search: () => import('../search/SearchViewer.vue'),

  /* 业务组件 */
  banShiTong: () => import('../banShiTong/BanShiTongViewer.vue'),
  userInfoOne: () => import('../userInfo/UserInfoOneViewer.vue'),
  userInfoTwo: () => import('../userInfo/UserInfoTwoViewer.vue'),
  userInfoThree: () => import('../userInfo/UserInfoThreeViewer.vue'),
  quickApp: () => import('../quickApp/QuickAppViewer.vue'),
  quickApp2: () => import('../quickApp2/QuickApp2Viewer.vue'),
  quickApp3: () => import('../quickApp3/QuickApp3Viewer.vue'),
  recentApp: () => import('../recentApp/RecentAppViewer.vue'),
  businessPanel: () => import('../businessPanel/BusinessPanelViewer.vue'),
  processStart: () => import('../processStart/ProcessStartViewer.vue'),
  flowReport: () => import('../flowReport/FlowReportViewer.vue'),
  messagePanel1: () => import('../messagePanel/MessagePanel1Viewer.vue'),
  messagePanel2: () => import('../messagePanel/MessagePanel2Viewer.vue'),
  newsPanel: () => import('../newsPanel/NewsPanelViewer.vue'),
  newsPanel2: () => import('../newsPanel/NewsPanel2Viewer.vue'),
  noticePanel: () => import('../noticePanel/NoticePanelViewer.vue'),
  noticePanel2: () => import('../noticePanel/NoticePanel2Viewer.vue'),
  calendar: () => import('../calendar/Calendar1Viewer.vue'),
  calendar1: () => import('../calendar/Calendar1Viewer.vue'),
  calendar2: () => import('../calendar2/Calendar2Viewer.vue'),
  conferencePanel: () => import('../conferencePanel/ConferencePanelViewer.vue'),
  conferencePanel2: () => import('../conferencePanel2/ConferencePanel2Viewer.vue'),
  projectPanel: () => import('../projectPanel/ProjectPanelViewer.vue'),
  projectPanel2: () => import('../projectPanel2/ProjectPanel2Viewer.vue'),
  taskPanel: () => import('../taskPanel/TaskPanelViewer.vue'),
  taskPanel1: () => import('../taskPanel1/TaskPanel1Viewer.vue'),
  taskPanel2: () => import('../taskPanel2/TaskPanel2Viewer.vue'),
  taskPanel3: () => import('../taskPanel3/TaskPanel3Viewer.vue'),
  backlogPanel: () => import('../backlogPanel/BacklogPanelViewer.vue'),
  backlogPanel2: () => import('../backlogPanel2/BacklogPanel2Viewer.vue'),
  workGroup: () => import('../workGroup/WorkGroupViewer.vue'),
  keyTask: () => import('../keyTask/KeyTaskViewer.vue'),
  fliePanel: () => import('../fliePanel/FliePanelViewer.vue'),
  checkIn: () => import('../checkIn/CheckInPanelViewer.vue'),
  checkIn2: () => import('../checkIn2/CheckIn2PanelViewer.vue'),
  checkIn3: () => import('../checkIn3/CheckIn3PanelViewer.vue'),
  checkIn4: () => import('../checkIn4/CheckIn4PanelViewer.vue'),
  checkInPanel1: () => import('../checkInPanel1/CheckInPanel1Viewer.vue'),
  weather: () => import('../weather/WeatherViewer.vue'),
  dataSelector: () => import('../dataSelector/DataSelectorPanelViewer.vue'),
  tableComponent: () => import('../tableComponent/TablePanelViewer.vue'),
  rankingList: () => import('../rankingList/RankingPanelViewer.vue'),
  dataCenter: () => import('../dataCenter/DataCenterPanelViewer.vue'),
  statistical: () => import('../statistical/StatisticalPanelViewer.vue'),
  slideshow: () => import('../slideshow/SlideshowPanelViewer.vue'),
  carouselPanel: () => import('../carouselPanel/CarouselPanelViewer.vue'),
  mindmap: () => import('../mindmap/MindMapViewer.vue'),
  addressBook: () => import('../addressBook/AddressBookViewer.vue'),
  addressBook2: () => import('../addressBook2/AddressBook2Viewer.vue'),
  addressBook3: () => import('../addressBook3/AddressBook3Viewer.vue'),
  mealPanel: () => import('../mealPanel/MealPanelViewer.vue'),
  dutyManagement: () => import('../dutyManagement/DutyManagementViewer.vue'),
  affairsTopic: () => import('../affairsTopic/AffairsTopicViewer.vue'),
  newFlow: () => import('../newFlow/NewFlowViewer.vue'),
  affairsPlatformNav: () => import('../affairsPlatformNav/AffairsPlatformNavViewer.vue'),
  carouselBanner: () => import('../carouselBanner/CarouselBannerViewer.vue'),
  solidBanner: () => import('../solidBanner/SolidBannerViewer.vue'),
  dynamicData: () => import('../dynamicData/DynamicDataViewer.vue'),
  // 20261215-chenweihua：个人面板 = 工作台顶部问候横幅
  personalPanel: () => import('../personalPanel/PersonalPanelViewer.vue'),
  // 20261217-chenweihua：个人面板2 = 浅色横幅（上传配图 + 自定义文案）+ 四张统计卡
  personalPanel2: () => import('../personalPanel2/PersonalPanel2Viewer.vue'),
  todoData: () => import('../todoData/TodoDataViewer.vue'),
  noticeColumn: () => import('../noticeColumn/NoticeColumnViewer.vue'),
  quickEntry: () => import('../quickEntry/QuickEntryViewer.vue'),
  systemApps: () => import('../systemApps/SystemAppsViewer.vue'),
  commonMaterials: () => import('../commonMaterials/CommonMaterialsViewer.vue'),
  comment: () => import('../comment/CommentViewer.vue'),

  /* 整页 */
  loginPage: () => import('../loginPage/LoginPageViewer.vue'),
  // 20261101-chenweihua：办事平台（/wecom/hall/home 政务办事大厅整页）
  affairsHall: () => import('../affairsHall/AffairsHallViewer.vue'),
  // 20261101-chenweihua：综合应用（/wecom 的【应用】模块）
  appsHub: () => import('../appsHub/AppsHubViewer.vue')
};

/** 已注册的类型集合（用于快速判断） */
export const registeredTypes = new Set(Object.keys(viewerRegistry));

/** 判断某个 type 是否已注册 */
export function isRegistered(type: string): boolean {
  return registeredTypes.has(type);
}

/**
 * 20261216-chenweihua
 * type → 异步组件定义缓存。必须进程级唯一，不能每次渲染新建。
 *
 * 原实现在 BusinessContainerViewer 的 computed 里直接 defineAsyncComponent(loader)，
 * 而该 computed 依赖 props.config；设置面板每次 commit 都会用新对象整体替换 config，
 * 于是每改一个配置项就产出一个「全新的组件定义」。Vue 以组件定义判定身份，
 * 子 viewer 会被整棵卸载重建：内部状态（已加载的菜单树、loading）清零、
 * 异步 chunk 重新解析、菜单接口重新请求 —— 表现就是画布闪空白、配置完迟迟不显示。
 * 缓存后同一 type 恒返回同一定义，config 变化只走正常 props 更新与 viewer 内部 watch。
 */
const asyncViewerCache = new Map<string, Component>();

/** 取（并缓存）某类型的异步 viewer；未注册返回 null */
export function resolveViewerComponent(type: string): Component | null {
  if (!viewerRegistry[type]) return null;
  let comp = asyncViewerCache.get(type);
  if (!comp) {
    comp = defineAsyncComponent({ loader: viewerRegistry[type], delay: 0, timeout: 10000 });
    asyncViewerCache.set(type, comp);
  }
  return comp;
}
