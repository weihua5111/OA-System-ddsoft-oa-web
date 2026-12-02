import { request } from '@/service/request';
import { assertUploadableFile } from '@/utils/upload-guard';

/** 应用分类列表查询参数 */
export interface AppClassifyListParams {
  pageNum?: number;
  pageSize?: number;
  name?: string;
  status?: number;
}

/** 应用分类操作参数 */
export interface AppClassifyOperateParams {
  id?: number | string;
  name?: string;
  classifyName?: string;
  code?: string;
  classifyCode?: string;
  type?: string;
  businessType?: string;
  icon?: string;
  backgroundColor?: string;
  sort: number;
  status: number;
  remark?: string;
  // 20261105-chenweihua：id/parentId 是雪花 ID（后端 ToStringSerializer 序列化成字符串），
  // 前端只能用字符串承载，Number() 会丢精度导致父级挂错。
  parentId?: number | string;
  /** 是否在应用页面显示：'1' 显示 / '0' 不显示；不传表示不改动 */
  showInApps?: string;
  /** /save 的 DTO 默认 showFlag=1，局部保存时回传原值，避免把隐藏标志改掉 */
  showFlag?: number;
}

/** 应用分类数据模型 */
/**
 * 应用分类
 * 20261202-chenweihua：必须用 type 别名而不是 interface ——
 * naive-ui 的 TreeSelectOption 带 [k: string]: unknown 索引签名，
 * interface 没有隐式索引签名，转成树选项时会整类不兼容。
 */
export type AppClassify = {
  id: number | string;
  parentId: number | string;
  name: string;
  code: string;
  type?: string;
  businessType?: string;
  icon?: string;
  backgroundColor?: string;
  sort: number;
  status: number;
  remark?: string;
  /** 是否在应用页面显示：'1'-显示，'0'-不显示（默认） */
  showInApps?: string;
  /** 是否显示标志：0-隐藏、1-显示；列表局部保存时一并回传，避免被 /save 的默认值覆盖 */
  showFlag?: number;
  createTime: string;
  updateTime: string;
  createBy?: string;
  updateBy?: string;
  children?: AppClassify[];
};

/**
 * 分类应用关联模型
 * 20261105-chenweihua：后端 GET /sys/appClassify/{id}/apps 实际返回 AppEntity 列表
 * （含 icon/backgroundColor/url 等展示字段），此处补齐可选字段，工作台按此渲染应用卡片。
 */
export interface ClassifyAppLink {
  id?: number;
  classifyId?: number;
  appId?: number;
  appName?: string;
  appIcon?: string;
  icon?: string;
  backgroundColor?: string;
  description?: string;
  url?: string;
  routePath?: string;
  sort: number;
  createTime?: string;
}

/** 分类样式类型 */
export type ClassifyStyleType = 'default' | 'icon-card' | 'list' | 'grid' | 'banner';

/** 分类样式配置 */
export interface ClassifyStyleConfig {
  styleType: ClassifyStyleType;
  iconSize?: number;
  showIcon?: boolean;
  showName?: boolean;
  showBackground?: boolean;
  borderRadius?: number;
  padding?: number;
  columns?: number;
}

/** 应用分类列表响应 */
export interface AppClassifyListResponse {
  rows: AppClassify[];
  total: number;
  pageNum: number;
  pageSize: number;
}

/** 分类树节点（用于前端树形组件） */
export interface ClassifyTreeNode {
  id: number;
  parentId: number;
  name: string;
  code: string;
  icon?: string;
  color?: string;
  backgroundColor?: string;
  sort: number;
  status: number;
  children?: ClassifyTreeNode[];
}

/** 获取应用分类列表 */
export function fetchGetAppClassifyList(params?: AppClassifyListParams) {
  return request<AppClassify[]>({
    url: '/sys/appClassify/list',
    method: 'post',
    // 20260617-修复：无参时也必须传空对象 body，否则 Spring 会抛
    // "Required request body is missing"（axios 对 undefined data 会省略 body）
    data: params ?? {}
  });
}

/**
 * 获取全部应用分类（平铺列表，不分页）
 * 20261105 chenweihua：POST /list 是 RuoYi 风格分页接口（只回第 1 页 10 条），
 * 需要全量分类树时必须用这个 GET 接口，否则数据多的时候栏目会莫名缺失。
 */
export function fetchGetAllAppClassifyList() {
  return request<AppClassify[]>({
    url: '/sys/appClassify/list',
    method: 'get'
  });
}

/**
 * 获取「在应用页面显示」开关已打开的分类（/wecom/apps-standalone 等应用页面专用）。
 * 服务端直接过滤，分类不返回时前端不会去拉其下应用，保证分类不显示则应用不显示。
 */
export function fetchGetAppPageClassifyList() {
  return request<AppClassify[]>({
    url: '/sys/appClassify/listForAppPage',
    method: 'get'
  });
}

/** 获取所有应用分类（树形结构） */
export function fetchGetAllAppClassifies() {
  return request<ClassifyTreeNode[]>({
    url: '/sys/appClassify/getTree',
    method: 'post'
  });
}

/** 根据业务类型获取应用分类树（如：表单分类） */
export function fetchGetAppClassifyTreeByBusinessType(businessType: string) {
  return request<ClassifyTreeNode[]>({
    url: '/sys/appClassify/tree',
    method: 'get',
    params: { businessType }
  });
}

/** 检查一级分类的业务类型是否重复 */
export function fetchCheckBusinessTypeUnique(businessType: string, excludeId?: number) {
  return request<boolean>({
    url: '/sys/appClassify/checkBusinessType',
    method: 'get',
    params: { businessType, excludeId }
  });
}

/** 获取应用分类详情 */
export function fetchGetAppClassify(id: number) {
  return request<AppClassify>({
    url: `/sys/appClassify/get`,
    method: 'get',
    params: { id }
  });
}

/** 新增应用分类 */
export function fetchCreateAppClassify(data: AppClassifyOperateParams) {
  return request<AppClassify>({
    url: '/sys/appClassify/save',
    method: 'post',
    data
  });
}

/** 修改应用分类 */
export function fetchUpdateAppClassify(data: AppClassifyOperateParams) {
  return request<AppClassify>({
    url: '/sys/appClassify/save',
    method: 'post',
    data
  });
}

/** 删除应用分类 */
export function fetchDeleteAppClassify(id: number) {
  return request<boolean>({
    url: '/sys/appClassify/del',
    method: 'post',
    params: { id }
  });
}

/** 批量删除应用分类 */
export function fetchBatchDeleteAppClassifies(ids: number[]) {
  return request<boolean>({
    url: '/sys/appClassify/delBatch',
    method: 'post',
    data: { ids }
  });
}

/** 修改应用分类排序 */
export function fetchUpdateAppClassifySort(data: { id: number; sort: number }[]) {
  return request<boolean>({
    url: '/sys/appClassify/save',
    method: 'post',
    data: { id: data[0]?.id, sort: data[0]?.sort }
  });
}

/** 修改应用分类状态 */
export function fetchUpdateAppClassifyStatus(id: number, status: number) {
  return request<boolean>({
    url: '/sys/appClassify/save',
    method: 'post',
    data: { id, status }
  });
}

/**
 * 切换「在应用页面显示」开关。
 * 20261109-chenweihua：/save 的 classifyName 带 @NotBlank，只传 { id, showInApps } 会被参数校验拒绝，
 * 因此按当前行带全量字段；刻意不传 classifyCode，避免后端「按编码兜底定位」把 id 改到别的记录上。
 */
export function fetchUpdateAppClassifyShowInApps(row: AppClassify, showInApps: string) {
  return request<boolean>({
    url: '/sys/appClassify/save',
    method: 'post',
    data: {
      id: row.id,
      classifyName: row.name,
      type: row.type,
      businessType: row.businessType,
      parentId: row.parentId,
      sort: row.sort,
      status: row.status,
      icon: row.icon,
      backgroundColor: row.backgroundColor,
      showFlag: row.showFlag,
      showInApps,
      remark: row.remark
    }
  });
}

/** 获取分类下的应用列表 */
export function fetchGetClassifyApps(classifyId: number | string) {
  return request<ClassifyAppLink[]>({
    url: `/sys/appClassify/${classifyId}/apps`,
    method: 'get'
  });
}

/** 添加分类应用关联 */
export function fetchAddClassifyApp(data: { classifyId: number | string; appId: number }) {
  return request<boolean>({
    url: '/sys/form/app/save',
    method: 'post',
    data: { appGroup: String(data.classifyId), id: data.appId }
  });
}

/** 删除分类应用关联 */
export function fetchDeleteClassifyApp(linkId: number) {
  return request<boolean>({
    url: `/sys/form/app/del`,
    method: 'post',
    data: { ids: [linkId] }
  });
}

/** 更新分类应用排序 */
export function fetchUpdateClassifyAppSort(data: { id: number; sort: number }[]) {
  return request<boolean>({
    url: '/sys/form/app/save',
    method: 'post',
    data: { id: data[0]?.id, sortNo: data[0]?.sort }
  });
}

/** 批量添加分类应用 */
export function fetchBatchAddClassifyApps(classifyId: number | string, appIds: number[]) {
  return request<boolean>({
    url: '/sys/form/app/save',
    method: 'post',
    data: { appGroup: String(classifyId), ids: appIds }
  });
}

/** 导出分类配置 */
export function fetchExportClassifyConfig() {
  return request<Blob>({
    url: '/sys/appClassify/export',
    method: 'post',
    responseType: 'blob'
  });
}

/** 导入分类配置 */
export function fetchImportClassifyConfig(file: File) {
  // 20261126-chenweihua：上传前拦截可执行/脚本类文件
  assertUploadableFile(file);
  const formData = new FormData();
  formData.append('file', file);
  return request<boolean>({
    url: '/sys/appClassify/import',
    method: 'post',
    data: formData
  });
}

/**
 * 业务类型数据模型
 * 20261202-chenweihua：旧集市下线（commit 096f76447）时被一起误删，
 * 但 /svc/basic 的 workbench-settings.vue 仍引用 fetchGetBusinessTypeList 加载业务类型字典，
 * 导致该模块加载失败、基础设置页白屏。此处完整恢复 BusinessType 相关接口。
 */
export interface BusinessType {
  id: number;
  name: string;
  code: string;
  icon?: string;
  color?: string;
  sort: number;
  status: number;
  remark?: string;
  createTime?: string;
  updateTime?: string;
}

/** 业务类型操作参数 */
export interface BusinessTypeOperateParams {
  id?: number;
  name: string;
  code: string;
  icon?: string;
  color?: string;
  sort?: number;
  status?: number;
  remark?: string;
}

/** 获取所有业务类型列表 */
export function fetchGetBusinessTypeList() {
  return request<BusinessType[]>({
    url: '/hhy/business-type/list',
    method: 'get'
  });
}

/** 获取业务类型详情 */
export function fetchGetBusinessType(id: number) {
  return request<BusinessType>({
    url: `/hhy/business-type/${id}`,
    method: 'get'
  });
}

/** 创建业务类型 */
export function fetchCreateBusinessType(data: BusinessTypeOperateParams) {
  return request<number>({
    url: '/hhy/business-type',
    method: 'post',
    data
  });
}

/** 更新业务类型 */
export function fetchUpdateBusinessType(id: number, data: BusinessTypeOperateParams) {
  // 后端 R<Void> 无返回数据，泛型写 null（void 不是合法的类型实参，ESLint 会报 error）
  return request<null>({
    url: `/hhy/business-type/${id}`,
    method: 'put',
    data
  });
}

/** 删除业务类型 */
export function fetchDeleteBusinessType(id: number) {
  return request<null>({
    url: `/hhy/business-type/${id}`,
    method: 'delete'
  });
}
