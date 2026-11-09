/**
 * 应用管理 API
 * 旧jees-系统路由: /freeFlow/ApplicationPage
 * 应用分类路由: /sys/appAdminClassify/*（独立表）；应用路由: /sys/form/app/*
 * 功能: 应用管理 + 应用分类管理
 * 更新日期: 2026-04-25
 * 无返回体的接口泛型统一用 null，不用 void（void 作类型实参会被 ESLint 判为非法）。
 */
import { request } from '@/service/request';

// ========== 应用分类相关类型 ==========
// /app-admin 的应用分类已独立成表，类型与 CRUD 统一由 app-admin-classify 提供；
// 这里保留原有导出名，避免改动页面里的 import 路径。
export type { AppClassify, AppClassifySearchParams, AppClassifySaveParams } from './app-admin-classify';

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
// /app-admin 分类独立成表后，CRUD 全部走 /sys/appAdminClassify/*（sys_app_admin_classify）。
// 保留原有函数名导出，使 /app-admin 页面与 /wecom/apps-standalone 的 import 无需改动，
// 两者自动改用新表数据；/app-classify 仍走 /sys/appClassify/*（sys_app_classify）。
export {
  fetchGetAppClassifyTree,
  fetchGetAppClassifyList,
  fetchGetAppClassifyDetail,
  fetchSaveAppClassify,
  fetchDeleteAppClassify,
  fetchBatchDeleteAppClassify,
  fetchGetAppClassifyByIds
} from './app-admin-classify';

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
  return request<null>({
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

/**
 * 20261109-chenweihua：应用「关联流程」下拉要的是**流程定义**，不是个人任务实例。
 *
 * 原实现打 GET /workflow/task/all：那是「待办∪已办∪我的申请∪我抄送的∪抄送我的」五路并集，
 * 每路 cap 500 后内存去重、排序、分页，返回体字段是 taskId / instId / procKey / procId，
 * 既没有页面要的 id / name / modelid（下拉恒为空），成本还会随实例数线性膨胀（实测 432ms）。
 * 改走 GET /workflow/definition/published：单源只读已部署定义、后端分页、只返回定义级字段（实测 309ms，3 条）。
 *
 * 这里在 API 层把 { list: [...], total } 适配成页面原先期望的 { data: [{ id, name, modelid }] }，
 * 调用方一行不改；modelid 取流程 key（model_xxx），与 appForm.modelId 的语义一致。
 */
export function fetchGetFlowList() {
  return request<{ list: { id: string | number; name: string; key?: string }[] }>({
    url: '/workflow/definition/published',
    method: 'get',
    params: { pageNum: 1, pageSize: 200 }
  }).then(res => ({
    ...res,
    data: (res.data?.list || []).map(item => ({
      id: item.id,
      name: item.name,
      modelid: item.key
    }))
  }));
}

/**
 * 20261109-chenweihua：原 POST /process/getProcStepList 在本后端已 404（迁移后未保留），
 * 选中流程后步骤下拉必然为空。改走步骤设置页同源的 GET /workflow/model/steps/{id}，
 * 它在 includeStepSets=false 时跳过 legacy 全量配置查询（实测 23ms，比任何配置接口都轻）。
 * 返回体 { steps: [{ key, label }] } 在这里适配成页面原先期望的 { stepId, stepName }。
 */
export function fetchGetFlowStepList(procId: string | number) {
  return request<{ steps: { key: string; label: string }[] }>({
    url: `/workflow/model/steps/${procId}`,
    method: 'get',
    params: { includeStepSets: false }
  }).then(res => ({
    ...res,
    data: (res.data?.steps || []).map(step => ({
      stepId: step.key,
      stepName: step.label
    }))
  }));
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
