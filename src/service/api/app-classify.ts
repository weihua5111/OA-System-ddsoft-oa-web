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
 * 分类树形下拉的节点（20261214-chenweihua）
 * 字段结构与 naive-ui 的 TreeOption 兼容，可直接喂给 NTreeSelect 的 data。
 * 这里不复用 naive-ui 的类型，是为了不让 service 层反向依赖 UI 库。
 */
export interface ClassifyTreeOption {
  key: string;
  label: string;
  disabled?: boolean;
  children?: ClassifyTreeOption[];
}

/**
 * 雪花 ID → 字符串 key
 * id 后端用 ToStringSerializer 序列化成字符串，这里不能再 Number()（会丢精度）；
 * null / undefined 统一收敛成空串，由调用方决定「跳过」还是「按根级处理」。
 */
function classifyKey(id: unknown): string {
  const s = String(id ?? '');
  return s === 'undefined' || s === 'null' ? '' : s;
}

/**
 * 分类列表 → 树形下拉数据（按业务类型裁剪）
 *
 * 20261214-chenweihua：从工作台设置页（workbench-settings.vue）原样上移到此处，
 * 设计器「通知公告」素材的信息栏目下拉要复用同一份口径，避免两处各写一套组树规则。
 *
 * 20261202-chenweihua：旧集市下线时 /hhy/business-type 整套后端接口一起砍掉了，
 * 分类表 businessType 字段存的是业务类型本身（"信息"/"首页应用"），直接名字匹配即可，
 * 不需要再调已下线的 business-type 字典来做 name→code 映射。
 * 但存量数据里「信息」这一类同时存在中文名与英文码 'info' 两种写法，
 * 所以匹配必须多值兼容 —— /info/system/config 与 /wecom 服务大厅配置取信息栏目时
 * 用的就是 businessType === 'info' || businessType === '信息'，本函数保持同一口径。
 *
 * 规则：
 * 1. 先把「嵌套 children」与「平铺 parentId」两种返回形态统一摊平成 id→节点、parentId→子节点集，
 *    保证无论后端怎么给都能还原出完整层级；
 * 2. 业务类型判定沿层级向下继承：父级命中则该分支整体可选（子分类通常不再单独标业务类型）；
 *    父级未命中但子孙命中时，父级仍出现在树里，但置 disabled 只作层级容器；
 * 3. 停用分类（sys_normal_disable 口径：1-停用、0-正常）整支剔除；同级按 sort 升序。
 *
 * @param raw fetchGetAllAppClassifyList() 返回的全量分类
 * @param businessNames 业务类型，可传一个或多个等价写法（如 ['信息', 'info']）；
 *                      比对前统一 trim + 转小写，忽略大小写与首尾空格差异
 */
export function buildClassifyTree(raw: AppClassify[], businessNames: string | string[]): ClassifyTreeOption[] {
  // 目标业务类型归一化：空串丢弃，避免 businessType 为空的分类被误判命中
  const wanted = new Set(
    (Array.isArray(businessNames) ? businessNames : [businessNames])
      .map(name =>
        String(name ?? '')
          .trim()
          .toLowerCase()
      )
      .filter(Boolean)
  );
  const hitBusinessType = (node: AppClassify) =>
    wanted.has(
      String(node.businessType ?? '')
        .trim()
        .toLowerCase()
    );

  const nodeMap = new Map<string, AppClassify>();
  const collect = (list: AppClassify[]) => {
    list.forEach(n => {
      if (!n) return;
      const key = classifyKey(n.id);
      if (!key) return;
      if (!nodeMap.has(key)) nodeMap.set(key, n);
      if (Array.isArray(n.children) && n.children.length) collect(n.children);
    });
  };
  collect(raw || []);

  const childMap = new Map<string, AppClassify[]>();
  const roots: AppClassify[] = [];
  nodeMap.forEach(n => {
    const pk = String(n.parentId ?? '');
    // parentId 为空/0 或指向不存在的节点（数据被删）时按根处理，避免整支丢失
    if (!pk || pk === '0' || !nodeMap.has(pk)) roots.push(n);
    else {
      const arr = childMap.get(pk);
      if (arr) arr.push(n);
      else childMap.set(pk, [n]);
    }
  });

  const bySort = (a: AppClassify, b: AppClassify) => (a.sort ?? 0) - (b.sort ?? 0);
  const walk = (node: AppClassify, inherited: boolean): ClassifyTreeOption | null => {
    // 状态取值沿用 RuoYi 字典 sys_normal_disable：0-正常、1-停用（后端 AppClassifyEntity.STATUS_ENABLED = 0，
    // 并注明现网信息系统栏目 8 条全部 status=0 且功能正常）。
    // 20261214-chenweihua：这里原先写的是 status === 0 就跳过，把语义整个反了 ——
    // 等于只保留「已停用」的分类，于是信息栏目树永远为空（工作台设置页与设计器「通知公告」素材
    // 的信息栏目下拉都选不到东西）。改成 1 才剔除；status 缺省按正常保留（列默认值曾是 1，
    // 属错误语义的残留，缺省比按停用处理更安全）。Number() 兜住接口返回 '0'/'1' 字符串的情况。
    if (Number(node.status ?? 0) === 1) return null;
    const key = String(node.id);
    const selectable = inherited || hitBusinessType(node);
    const kids = (childMap.get(key) || [])
      .slice()
      .sort(bySort)
      .map(c => walk(c, selectable));
    const children = kids.filter((x): x is ClassifyTreeOption => x !== null);
    if (!selectable && !children.length) return null;
    const opt: ClassifyTreeOption = { key, label: node.name || key, disabled: !selectable };
    if (children.length) opt.children = children;
    return opt;
  };

  return roots
    .slice()
    .sort(bySort)
    .map(r => walk(r, false))
    .filter((x): x is ClassifyTreeOption => x !== null);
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
