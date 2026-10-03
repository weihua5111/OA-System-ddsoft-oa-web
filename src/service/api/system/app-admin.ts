/**
 * 应用管理 API
 * 旧jees-系统路由: /freeFlow/ApplicationPage
 * 新系统路由: /sys/appClassify/* 和 /sys/app/*
 * 功能: 应用管理 + 应用分类管理
 * 更新日期: 2026-04-25
 */
import { request } from '@/service/request';

// ========== 应用分类相关类型 ==========

/** 应用分类（树形结构） */
export interface AppClassify {
  id?: string | number;
  /** 分类名称 (旧jees-系统: groupName) */
  classifyName?: string;
  groupName?: string;
  /** 分类标题 */
  title?: string;
  /** 分类编码 */
  classifyCode?: string;
  /** 分类图标 */
  icon?: string;
  /** PC图标 */
  webIcon?: string;
  /** 背景图片 */
  backgroundImage?: string;
  /** 展示图 */
  showImg?: string;
  /** 主题颜色 */
  color?: string;
  /** 父级ID */
  parentId?: string | number;
  /** 父级ID串 */
  parentIds?: string;
  /** 分类路径 */
  path?: string;
  /** 层级深度 */
  level?: number;
  /** 是否显示: 1-显示 0-隐藏 */
  isShow?: string;
  /** PC显示 */
  pcShow?: string;
  /** APP显示 */
  appShow?: string;
  /** 置顶 */
  topping?: string;
  /** 排序 */
  sort?: number;
  /** 背景颜色 */
  backgroundColor?: string;
  /** 文字颜色 */
  textColor?: string;
  /** 标题颜色 */
  titleColour?: string;
  /** 简介颜色 */
  briefIntroductionColour?: string;
  /** 边框颜色 */
  borderColor?: string;
  /** 圆角大小 */
  borderRadius?: number;
  /** 封面图片 */
  coverImage?: string;
  /** 简介 */
  briefIntroduction?: string;
  /** 待办工作 */
  agencyWork?: string;
  /** 已办工作 */
  workDone?: string;
  /** 列表样式 */
  listStyle?: string;
  /** 栏目样式 */
  menuCss?: string;
  /** 导航样式 */
  navigationCss?: string;
  /** 分组参数 */
  groupParameter?: string;
  /** 用户ID列表 */
  userIds?: string;
  /** 部门ID列表 */
  deptIds?: string;
  /** 角色ID列表 */
  roleIds?: string;
  /** 扩展字段 */
  extend1?: string;
  extend2?: string;
  extend3?: string;
  reserveOne?: string;
  reserveTwo?: string;
  reserveTre?: string;
  /** 备注 */
  remark?: string;
  /** 子分类 */
  children?: AppClassify[];
  /** 应用数量 */
  appCount?: number;
  /** 创建时间 */
  createTime?: string;
}

/** 应用分类查询参数 */
export interface AppClassifySearchParams {
  classifyName?: string;
  parentId?: string | number;
  typeStatus?: number;
}

/** 应用分类保存参数 */
export interface AppClassifySaveParams {
  id?: string | number;
  parentId?: string | number;
  /** 分类名称 */
  groupName?: string;
  classifyName?: string;
  /** 分类标题 */
  title?: string;
  /** 分类编码 */
  classifyCode?: string;
  /** 分类图标 */
  icon?: string;
  /** PC图标 */
  webIcon?: string;
  /** 背景图片 */
  backgroundImage?: string;
  /** 展示图 */
  showImg?: string;
  /** 主题颜色 */
  color?: string;
  parentIds?: string;
  /** 分类路径 */
  path?: string;
  /** 层级 */
  level?: number;
  /** 是否显示 */
  isShow?: string;
  pcShow?: string;
  appShow?: string;
  topping?: string;
  /** 排序 */
  sort?: number;
  /** 背景颜色 */
  backgroundColor?: string;
  /** 文字颜色 */
  textColor?: string;
  /** 标题颜色 */
  titleColour?: string;
  /** 简介颜色 */
  briefIntroductionColour?: string;
  /** 边框颜色 */
  borderColor?: string;
  /** 圆角 */
  borderRadius?: number;
  /** 封面图片 */
  coverImage?: string;
  /** 简介 */
  briefIntroduction?: string;
  /** 待办工作 */
  agencyWork?: string;
  /** 已办工作 */
  workDone?: string;
  listStyle?: string;
  menuCss?: string;
  navigationCss?: string;
  /** 备注 */
  remark?: string;
  reserveOne?: string;
  reserveTwo?: string;
  reserveTre?: string;
  groupParameter?: string;
}

// ========== 应用相关类型 ==========

/** 应用 */
export interface App {
  id?: string | number;
  uuid?: string;
  appCode?: string;
  appName?: string;
  appNoun?: string;
  linkType?: string;
  linkUrl?: string;
  appShowStatus?: string | number;
  openMode?: string;
  tableFormId?: string;
  dataSelectorId?: string;
  busFlowStepId?: string;
  webIcon?: string;
  appIcon?: string;
  opemIcon?: string;
  appGroup?: string;
  subscriptUrl?: string;
  busFlowId?: string;
  modelId?: string;
  appDescription?: string;
  price?: number;
  isTrial?: string | number;
  trialDay?: number;
  computerIcon?: string;
  phoneIcon?: string;
  tableIcon?: string;
  popUpHeight?: string;
  popUpWidth?: string;
  sortNo?: number;
  num?: number;
  menuId?: string;
  oaOpenType?: boolean | string | number;
  trialVesion?: string;
  app?: string;
  agentid?: string;
  secret?: string;
  weiXinAppName?: string;
  aInterface?: string;
  sInterface?: string;
  oInterface?: string;
  roleButton?: string;
  showCounts?: string;
  buttonCss?: string;
  frameCss?: string;
  button?: string;
  navigationCss?: string;
  appType?: string;
  appIndustry?: string;
  fileId?: string;
  fileType?: string;
  fileHref?: string;
  fileShowName?: string;
  useUser?: { userId?: string | number }[];
  pcUseUser?: { userId?: string | number }[];
  useDepartment?: { officeId?: string | number }[];
  pcUseDepartment?: { officeId?: string | number }[];
  defaultUser?: { userId?: string | number }[];
}

/** 应用查询参数 */
export interface AppSearchParams {
  appName?: string;
  linkType?: string;
  appGroup?: string;
  appType?: string;
  appIndustry?: string;
  pageNo?: number;
  pageSize?: number;
  order?: string;
}

// ========== 应用分类 API ==========

/** 获取应用分类树形列表 */
export function fetchGetAppClassifyTree(params?: AppClassifySearchParams) {
  return request<AppClassify[]>({
    url: '/sys/appClassify/getTree',
    method: 'post',
    data: params ?? {}
  });
}

/** 获取应用分类列表 */
export function fetchGetAppClassifyList(params?: AppClassifySearchParams) {
  return request<AppClassify[]>({
    url: '/fe/sys/appClassify/list',
    method: 'post',
    data: params || {}
  });
}

/** 获取应用分类详情 */
export function fetchGetAppClassifyDetail(id: string | number) {
  return request<AppClassify>({
    url: `/fe/sys/appClassify/get/${id}`,
    method: 'get'
  });
}

/** 保存应用分类 */
export function fetchSaveAppClassify(data: AppClassifySaveParams) {
  return request<void>({
    url: '/fe/sys/appClassify/save',
    method: 'post',
    data
  });
}

/** 删除应用分类 */
export function fetchDeleteAppClassify(id: string | number) {
  return request<void>({
    url: `/fe/sys/appClassify/del/${id}`,
    method: 'post'
  });
}

/** 根据分类ID获取应用列表 */
export function fetchGetAppByClassifyIds(params: { groupIds: string }) {
  return request<App[]>({
    url: '/fe/sys/appClassify/getListByIds',
    method: 'get',
    params
  });
}

// ========== 应用 API ==========

/** 获取应用列表（带角标） */
export function fetchGetAppList(params?: AppSearchParams) {
  return request<App[]>({
    url: '/sys/form/app/findSubscriptAppList',
    method: 'get',
    params
  });
}

/** 获取应用列表 */
export function fetchGetAppSimpleList(params?: AppSearchParams) {
  return request<App[]>({
    url: '/sys/form/app/list',
    method: 'post',
    data: params || {}
  });
}

/** 分页获取应用列表 */
export function fetchGetAppListPage(params?: AppSearchParams) {
  return request<{ data: App[]; totalCount: number; pageSize: number; pageNo: number }>({
    url: '/sys/form/app/page',
    method: 'get',
    params
  });
}

/** 根据ID列表获取应用 */
export function fetchGetAppByIds(ids: (string | number)[]) {
  return request<App[]>({
    url: '/sys/form/app/findByIds',
    method: 'post',
    data: { ids }
  });
}

/** 获取应用详情 */
export function fetchGetAppDetail(id: string | number) {
  return request<App>({
    url: '/sys/form/app/get',
    method: 'get',
    params: { id }
  });
}

/** 保存应用 */
export function fetchSaveApp(data: Partial<App>) {
  return request<string | number>({
    url: '/sys/form/app/save',
    method: 'post',
    data
  });
}

/** 删除应用（支持单个或多个ID） */
export function fetchDeleteApp(ids: string | number | (string | number)[]) {
  const idList = Array.isArray(ids) ? ids : [ids];
  return request<boolean>({
    url: '/sys/form/app/del',
    method: 'post',
    data: { ids: idList }
  });
}

/** 初始化应用（记录使用） */
export function fetchInitApp(appId: string | number, source?: string) {
  return request<void>({
    url: '/sys/form/app/initApp',
    method: 'post',
    data: { appId, source }
  });
}

/** 获取最近使用的应用 */
export function fetchGetRecentlyUsedApp(source?: string) {
  return request<{ data: App[]; totalCount: number }>({
    url: '/sys/form/app/recentlyUsed',
    method: 'post',
    data: { source }
  });
}

// ========== 快速应用 API ==========

/** 获取快速应用列表 */
export function fetchGetAppQuicklyList() {
  return request<{ id: string; appId: string; appName: string; appIcon: string }[]>({
    url: '/sys/form/appQuickly/list',
    method: 'post'
  });
}

/** 保存快速应用 */
export function fetchSaveAppQuickly(data: { appId: string; appName: string; appIcon: string }) {
  return request<boolean>({
    url: '/sys/form/appQuickly/save',
    method: 'post',
    data
  });
}

/** 删除快速应用 */
export function fetchDeleteAppQuickly(appId: string) {
  return request<boolean>({
    url: '/sys/form/appQuickly/del',
    method: 'post',
    data: { appId }
  });
}

// ========== 角标 API ==========

/** 批量获取应用角标数量 */
export function fetchGetAppBadgeCount(appIds: (string | number)[]) {
  return request<Record<string, number>>({
    url: '/sys/form/app/getBadge',
    method: 'post',
    data: { appIds: appIds.join(',') }
  });
}

// ========== 字典 API ==========

/** 获取字典子选项 */
export function fetchGetDictOptions(value: string) {
  return request<
    { id?: string | number; name?: string; text?: string; value?: string; label?: string; children?: any[] }[]
  >({
    url: '/admin/api/dict/getSubclassListValue',
    method: 'get',
    params: { value }
  });
}

/** 获取旧应用字典子选项 */
export function fetchGetLegacyDictOptions(value: string) {
  return request<
    { id?: string | number; name?: string; text?: string; value?: string; label?: string; children?: any[] }[]
  >({
    url: '/admin/api/dict/getSubclassListValue',
    method: 'get',
    params: { value }
  });
}

// ========== 流程 API ==========

/** 获取流程列表 */
export function fetchGetFlowList() {
  return request<{ id: string | number; name: string; modelid?: string }[]>({
    url: '/workflow/task/all',
    method: 'get'
  });
}

/** 获取流程步骤列表 */
export function fetchGetFlowStepList(procId: string | number) {
  return request<{ stepId: string | number; stepName: string }[]>({
    url: '/process/getProcStepList',
    method: 'post',
    data: { procId }
  });
}

// ========== 表格 API ==========

/** 获取可用表格列表 */
export function fetchGetTableDesignList() {
  return request<{ formId: string | number; tableName: string }[]>({
    url: '/fe/tableDesign/findPage',
    method: 'get'
  });
}

/** 获取表格选择器列表 */
export function fetchGetDataSelectorList() {
  return request<{ orderId: string | number; name: string; type: string }[]>({
    url: '/fe/excel/dataSelector/list',
    method: 'get'
  });
}

// ========== 菜单 API ==========

/** 获取菜单类型列表 */
export function fetchGetMenuTypeList() {
  return request<{ id: string | number; name: string }[]>({
    url: '/fe/sys/menu/getMenuType',
    method: 'post',
    headers: { repeatSubmit: false }
  });
}
