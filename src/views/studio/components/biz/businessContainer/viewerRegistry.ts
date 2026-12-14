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

import type { Component } from 'vue';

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
