/**
 * FreeFlow 自由流程模块 API
 * @module freeflow
 * @description 对接后端接口
 * - FormApplicationController: /bus/application (业务应用管理)
 * - AppClassifyController: /sys/appClassify (应用分类管理)
 * - AppController: /sys/app (应用管理)
 */
import { request } from '@/service/request';
import { dedupeInFlight } from '@/utils/request-dedupe';
import { getCachedDict } from '@/utils/dict-cache';

/** 类型定义 */

/** 应用分类 */
export interface AppGroup {
  id?: string;
  key?: string;
  value?: string;
  title?: string;
  parentId?: string | number;
  parentIdBak?: string;
  children?: AppGroup[];
  childIds?: string;
  icon?: string;
  appIcon?: string;
  webIcon?: string;
  displayDiagram?: string;
  backgroundImage?: string;
  briefIntroduction?: string;
  num?: number;
  sort?: number;
  sortNo?: number;
  pcShow?: string;
  appShow?: string;
  topping?: string;
  listStyle?: string;
  range?: string;
  msgText?: string;
  msgColor?: string;
  initiatedText?: string;
  initiatedColor?: string;
  handledText?: string;
  handledColor?: string;
  readText?: string;
  readColor?: string;
  status?: string;
  delFlag?: string;
  createBy?: string;
  createTime?: string;
  updateBy?: string;
  updateTime?: string;
  [key: string]: any;
}

/** 应用信息 */
export interface Application {
  id?: string;
  uuid?: string;
  appName?: string;
  appNoun?: string;
  webIcon?: string;
  appIcon?: string;
  linkType?: string;
  linkUrl?: string;
  tableFormId?: string;
  busFlowId?: string;
  busFlowStepId?: string;
  modelId?: string;
  appGroup?: string;
  num?: number;
  sort?: number;
  sortNo?: number;
  oaOpenType?: boolean;
  openMode?: string;
  appDescription?: string;
  appShowStatus?: number;
  appType?: string;
  appIndustry?: string;
  option?: string;
  ranking?: string;
  boutique?: string;
  recommend?: string;
  status?: string;
  delFlag?: string;
  createBy?: string;
  createTime?: string;
  updateBy?: string;
  updateTime?: string;
  [key: string]: any;
}

/** 快速应用 */
export interface QuickApp {
  id?: string;
  appList?: string;
  img?: string;
  title?: string;
  sortNo?: number;
  status?: string;
  delFlag?: string;
  createBy?: string;
  createTime?: string;
  [key: string]: any;
}

/** 专业应用 */
export interface ProfessionalApp {
  id?: string;
  appList?: string;
  imgList?: string;
  style?: number;
  title?: string;
  blurb?: string;
  fontSize?: number;
  color?: string;
  blurbColor?: string;
  sortNo?: number;
  status?: string;
  delFlag?: string;
  createBy?: string;
  createTime?: string;
  [key: string]: any;
}

/** 应用分组 */
export interface ApplicationGroup {
  id?: string;
  groupName?: string;
  title?: string;
  briefIntroduction?: string;
  icon?: string;
  appIcon?: string;
  displayDiagram?: string;
  backgroundImage?: string;
  sort?: number;
  sortNo?: number;
  pcShow?: string;
  appShow?: string;
  topping?: string;
  listStyle?: string;
  num?: number;
  formApplicationList?: Application[];
  children?: AppGroup[];
  [key: string]: any;
}

/** 首页设置 */
export interface IndexSetting {
  id?: string;
  name?: string;
  img?: string;
  content?: string;
  url?: string;
  [key: string]: any;
}

/** 数据源选项 */
export interface DataOption {
  id?: string;
  module?: string;
  moduleUrl?: string;
  moduleMethod?: string;
  moduleArg?: string;
  proxyCode?: string;
  [key: string]: any;
}

/** 表格用户 */
export interface TableUser {
  id?: string;
  name?: string;
  email?: string;
  dept?: string;
  [key: string]: any;
}

/** 按钮配置 */
export interface BtnConfig {
  id?: string;
  name?: string;
  btnConfig?: string;
  [key: string]: any;
}

/** 应用分类 API (AppClassifyController) */

/**
 * 查询分类列表（树形）
 * @param params - 查询参数 { groupName?, parentId? }
 */
export function fetchAppGroupTree(params?: { groupName?: string; parentId?: string }) {
  // 同一分类树可能被多个选择器同时读取；仅合并进行中的请求，参数不同则不共用
  return dedupeInFlight(`app-group-tree:${params?.groupName ?? ''}:${params?.parentId ?? ''}`, () =>
    request<AppGroup[]>({
      url: '/sys/appClassify/getTree',
      method: 'post',
      data: params || {}
    })
  );
}

/**
 * 保存应用分类
 * @param data - 分类数据
 */
export function fetchSaveAppGroup(data: Record<string, any>) {
  return request<void>({
    url: '/sys/appClassify/save',
    method: 'post',
    data
  });
}

/**
 * 删除应用分类
 * @param data - 包含id的对象
 */
export function fetchDeleteAppGroup(data: { id: string }) {
  return request<void>({
    url: '/sys/appClassify/del',
    method: 'post',
    data
  });
}

/**
 * 获取分类详情
 * @param id - 分类ID
 */
export function fetchAppGroupDetail(id: string) {
  return request<AppGroup>({
    url: '/sys/appClassify/get',
    method: 'get',
    params: { id }
  });
}

/**
 * 根据ID列表获取分类
 * @param groupIds - 分类ID列表（逗号分隔）
 */
export function fetchListByIds(groupIds: string) {
  return request<ApplicationGroup[]>({
    url: '/sys/appClassify/getListByIds',
    method: 'get',
    params: { ids: groupIds }
  });
}

// 应用 API (AppController + FormApplicationController)

/**
 * 查询应用列表
 * @param params - 查询参数
 */
export function fetchApplicationList(params?: {
  appName?: string;
  appGroup?: string;
  appShowStatus?: number;
  pageNo?: number;
  pageSize?: number;
}) {
  return request<Application[]>({
    url: '/sys/form/app/list',
    method: 'post',
    data: params || {}
  });
}

/**
 * 分页查询应用
 * @param params - 分页参数
 */
export function fetchApplicationPage(params: {
  appName?: string;
  appGroup?: string;
  appShowStatus?: number;
  pageNo?: number;
  pageSize?: number;
}) {
  return request<{
    data: Application[];
    pageNo: number;
    pageSize: number;
    totalCount: number;
  }>({
    url: '/sys/form/app/page',
    method: 'get',
    params
  });
}

/**
 * 获取应用详情
 * @param id - 应用ID
 */
export function fetchApplicationDetail(id: string) {
  return request<Application>({
    url: '/sys/form/app/get',
    method: 'get',
    params: { id }
  });
}

/**
 * 保存应用
 * @param data - 应用数据
 */
export function fetchSaveApplication(data: Record<string, any>) {
  return request<void>({
    url: '/sys/form/app/save',
    method: 'post',
    data
  });
}

/**
 * 删除应用
 * @param data - 包含ids的对象
 */
export function fetchDeleteApplication(data: { ids: string[] }) {
  return request<void>({
    url: '/sys/form/app/del',
    method: 'post',
    data
  });
}

/**
 * 根据ID列表批量获取应用
 * @param ids - 应用ID列表
 */
export function fetchApplicationsByIds(ids: string[]) {
  return request<Application[]>({
    url: '/bus/application/findByIds',
    method: 'post',
    data: { ids }
  });
}

/**
 * 获取已订阅的应用列表
 * @param params - 查询参数
 */
export function fetchSubscriptAppList(params?: { id?: string; appName?: string; appGroup?: string; source?: string }) {
  return request<{
    data: Application[];
    badgeCount?: Record<string, number>;
  }>({
    url: '/sys/form/app/findSubscriptAppList',
    method: 'get',
    params
  });
}

/**
 * 获取角标数量
 * @param appIds - 应用ID列表（逗号分隔）
 */
export function fetchBadgeCount(appIds: string) {
  return request<Record<string, number>>({
    url: '/sys/form/app/getBadge',
    method: 'post',
    data: { appIds }
  });
}

/**
 * 获取最近使用的应用
 */
export function fetchRecentApps(params?: { source?: string }) {
  return request<Application[]>({
    url: '/sys/form/app/recentlyUsed',
    method: 'post',
    data: params || {}
  });
}

/**
 * 记录应用使用（初始化应用）
 * @param appId - 应用ID
 * @param source - 来源
 */
export function fetchInitApp(appId: string, source?: string) {
  return request<void>({
    url: '/sys/form/app/initApp',
    method: 'post',
    data: { appId, source }
  });
}

// 业务应用 API (FormApplicationController)

/**
 * 获取全部流程统计（角标统计）
 */
export function fetchAllTableTotalNum() {
  return request<{
    quanbu: number;
    faqi: number;
    daiban: number;
    yibanli: number;
    chaosong: number;
  }>({
    url: '/bus/application/getBatchBadgeCount',
    method: 'get',
    params: { appIds: '' }
  });
}

/**
 * 获取全部流程实例列表
 * @param params - 查询参数
 */
export function fetchAllTableInfo(params: { type: number }) {
  return request<Application[]>({
    url: '/bus/application/findList',
    method: 'get',
    params
  });
}

/**
 * 获取全部流程实例详情参数
 * @param formId - 表单ID
 */
export function fetchAllTableDetailsParameter(formId: string) {
  return request<Record<string, any>>({
    url: '/bus/application/findOne',
    method: 'get',
    params: { id: formId }
  });
}

/**
 * 获取专业应用详情
 * @param id - 专业应用ID
 */
export function fetchProfessionalAppDetail(id: string) {
  return request<{
    ProfessionalApplications: ProfessionalApp;
    FormApplicationGroup: ApplicationGroup[];
    imgList: string;
  }>({
    url: '/bus/application/getTopAppList',
    method: 'get',
    params: { id }
  });
}

/**
 * 获取快速应用详情
 * @param id - 快速应用ID
 */
export function fetchQuickAppDetail(id: string) {
  return request<QuickApp>({
    url: '/bus/application/findOne',
    method: 'get',
    params: { id }
  });
}

// 快速应用 API

/**
 * 获取我的快速应用列表
 */
export function fetchMyQuickApps() {
  return request<QuickApp[]>({
    url: '/bus/application/findMyAppList',
    method: 'get'
  });
}

/**
 * 保存快速应用
 * @param data - 快速应用数据
 */
export function fetchSaveQuickApp(data: Record<string, any>) {
  return request<void>({
    url: '/bus/application/saveMyApp',
    method: 'post',
    data
  });
}

/**
 * 删除快速应用
 * @param data - 包含appId的对象
 */
export function fetchDeleteQuickApp(data: { appId: string }) {
  return request<void>({
    url: '/bus/application/deleteMyApp',
    method: 'delete',
    data
  });
}

// 字典和数据源 API

/**
 * 获取字典值列表
 * @param params - 查询参数
 */
export function fetchDictList(params: { type: string }) {
  return request<{ value: string; name: string }[]>({
    url: '/dict/data/list',
    method: 'get',
    params
  });
}

/**
 * 获取表格设计列表
 */
export function fetchTableDesignList() {
  return request<{ formId: string; tableName: string }[]>({
    url: '/form/design/list',
    method: 'get'
  });
}

/**
 * 获取流程列表
 */
export function fetchFlowList() {
  return request<{ id: string; name: string; modelid: string }[]>({
    url: '/workflow/definition/list',
    method: 'get'
  });
}

/**
 * 获取数据源选项
 */
export function fetchDataOptionList() {
  return request<DataOption[]>({
    url: '/task/getSysDataOption',
    method: 'get'
  });
}

// 应用用户和按钮配置 API

/**
 * 获取应用用户列表
 * @param formId - 表单ID
 */
export function fetchAppUserList(formId: string) {
  return request<TableUser[]>({
    url: '/bus/application/findUserAppList',
    method: 'get',
    params: { formId }
  });
}

/**
 * 保存应用用户
 * @param data - 用户数据
 */
export function fetchSaveAppUser(data: { formId: string; userId: string }) {
  return request<void>({
    url: '/bus/application/saveUserApp',
    method: 'post',
    data
  });
}

/**
 * 删除应用用户
 * @param data - 用户数据
 */
export function fetchDeleteAppUser(data: { formId: string; userId: string }) {
  return request<void>({
    url: '/bus/application/deleteUserApp',
    method: 'post',
    data
  });
}

/**
 * 获取用户按钮配置
 * @param userId - 用户ID
 */
export function fetchUserBtnConfig(userId: string) {
  return request<BtnConfig[]>({
    url: '/bus/application/findUserAppBtnConfig',
    method: 'get',
    params: { userId }
  });
}

/**
 * 保存用户按钮配置
 * @param data - 配置数据
 */
export function fetchSaveUserBtnConfig(data: { userIds: { id: string; name: string }[]; btnConfig: string }) {
  return request<void>({
    url: '/bus/application/saveUserAppBtnConfig',
    method: 'post',
    data
  });
}

/**
 * 获取字典值（应用相关）
 * @param value - 字典类型值
 */
export function fetchSubclassListValue(value: string) {
  return getCachedDict('legacy-dict', value, () =>
    request<{ value: string; label: string }[]>({
      url: '/admin/api/dict/getSubclassListValue',
      method: 'get',
      params: { value }
    })
  );
}

/**
 * 获取角标数量（根据参数）
 * @param params - 查询参数
 */
export function fetchBadgesByParams(params?: Record<string, any>) {
  return request<Record<string, number>>({
    url: '/bus/application/getBadgesByParams',
    method: 'get',
    params
  });
}

/**
 * 获取首页设置
 */
export function fetchIndexSetting() {
  return request<IndexSetting[]>({
    url: '/sys/config/findIndexSetting',
    method: 'get'
  });
}

/**
 * 保存首页设置
 * @param data - 首页设置数据
 */
export function fetchSaveIndexSetting(data: Record<string, any>) {
  return request<void>({
    url: '/sys/config/saveIndexSetting',
    method: 'post',
    data
  });
}

/**
 * 获取首页栏目权限
 */
export function fetchIndexByUserId() {
  return request<Record<string, any>>({
    url: '/sys/config/getIndexByUserId',
    method: 'get'
  });
}

/**
 * 获取个人面板应用
 */
export function fetchPersonalPanelApplication() {
  return request<Application[]>({
    url: '/sys/config/getPersonalPanelApplication',
    method: 'get'
  });
}
