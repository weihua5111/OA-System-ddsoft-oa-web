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
  /** 兼容后端旧字段名，部分历史数据只有 classifyName */
  classifyName?: string;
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
 * 新建子分类时传给表单的行草稿：记录尚未落库，id 为 null，其余字段同 AppClassify。
 * 列表页「新建子分类」传的是 `{ ...row, id: null, parentId: row.id }`，
 * 若沿用 AppClassify（id 必填且不含 null）会与实际传值不符。
 */
export type AppClassifyDraft = Omit<AppClassify, 'id'> & { id?: number | string | null };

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
 * 字段结构与 naive-ui 的 TreeOption 兼容，可直接喂给 NTreeSelect 的 options。
 * 这里不复用 naive-ui 的类型，是为了不让 service 层反向依赖 UI 库。
 *
 * 20261214-chenweihua：必须写成 type 别名而不是 interface —— naive-ui 的
 * TreeOption = TreeOptionBase & Record<string, unknown> 带索引签名，interface
 * 没有隐式索引签名，直接传给 options 会报「索引签名缺失」（同本文件 AppClassify 的教训）。
 */
export type ClassifyTreeOption = {
  /** 分类ID（雪花串，不能转 number） */
  key: string;
  label: string;
  disabled?: boolean;
  children?: ClassifyTreeOption[];
};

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
 * 分类列表 → 信息栏目树（与 /info/system/config 的【信息首页栏目配置】逐条同口径）
 *
 * 20261214-chenweihua：从工作台设置页（workbench-settings.vue）上移到此处，设计器「通知公告」素材
 * 的信息栏目下拉与工作台设置页共用同一份组树规则，避免三处各写一套导致「参考页有数据、这里没数据」。
 * 口径以 /info/system/config 的 loadClassifyTree() 为准（同接口 GET /sys/appClassify/list 全量分类）：
 *   业务类型命中的分类算「一级栏目」，沿 parentId 链能追溯到一级栏目的子孙一并保留；
 *   一级栏目的父级若本身不在保留集合内，该一级栏目直接顶成根节点（对应参考页 !map[parentId] 分支）。
 *
 * 20261214-chenweihua 修订：先前两版按 status 剔过停用分类、并把未命中的父级留成 disabled 容器，
 * 结果现网拿不到数据 —— 信息栏目的挂载父级本身是被停用/未标业务类型的分类，整支被砍掉后
 * 下拉里一个栏目都不剩。这里彻底跟参考页对齐，不再引入额外过滤条件。
 *
 * 20261202-chenweihua：旧集市下线时 /hhy/business-type 整套后端接口一起砍掉了，
 * 分类表 businessType 字段存的是业务类型本身（"信息"/"首页应用"），直接名字匹配即可，
 * 不需要再调已下线的 business-type 字典来做 name→code 映射。
 * 但存量数据里「信息」这一类同时存在中文名与英文码 'info' 两种写法，
 * 所以匹配必须多值兼容 —— /info/system/config 与 /wecom 服务大厅配置取信息栏目时
 * 用的就是 businessType === 'info' || businessType === '信息'，本函数保持同一口径。
 *
 * @param raw fetchGetAllAppClassifyList() 返回的全量分类（嵌套树或平铺列表都能吃）
 * @param businessNames 业务类型，可传一个或多个等价写法（如 ['信息', 'info']）；
 *                      比对前统一 trim + 转小写，忽略大小写与首尾空格差异
 */
export function buildClassifyTree(raw: AppClassify[], businessNames: string | string[]): ClassifyTreeOption[] {
  const norm = (val: unknown) =>
    String(val ?? '')
      .trim()
      .toLowerCase();
  // 空串丢弃，避免 businessType 为空的分类被误判命中
  const wanted = new Set((Array.isArray(businessNames) ? businessNames : [businessNames]).map(norm).filter(Boolean));

  // 摊平：接口给「嵌套 children」或「平铺 parentId」两种形态都能还原出完整层级
  const nodeMap = new Map<string, AppClassify>();
  const collect = (list: AppClassify[]) => {
    list.forEach(node => {
      if (!node) return;
      const key = classifyKey(node.id);
      if (!key || nodeMap.has(key)) return;
      nodeMap.set(key, node);
      if (Array.isArray(node.children) && node.children.length) collect(node.children);
    });
  };
  collect(raw || []);

  /** 有效父级 key：parentId 为空/0 或指向不存在的节点（数据被删）时返回空串，即按一级栏目处理 */
  const parentKeyOf = (node: AppClassify) => {
    const pk = classifyKey(node.parentId);
    return pk && nodeMap.has(pk) ? pk : '';
  };
  /** 是否「一级栏目」：业务类型直接命中 */
  const hitRoot = (key: string) => wanted.has(norm(nodeMap.get(key)?.businessType));

  // 保留集合 = 命中的一级栏目 + 其所有子孙（与参考页的 keep 计算等价，只是这里用 key 集合表达）
  const kept = new Set<string>();
  nodeMap.forEach((_node, key) => {
    if (hitRoot(key)) {
      kept.add(key);
      return;
    }
    // 沿 parentId 向上找一级栏目；seen 兜住脏数据里的父子成环，避免死循环
    const seen = new Set<string>();
    let pk = parentKeyOf(nodeMap.get(key)!);
    while (pk && !seen.has(pk)) {
      if (hitRoot(pk) || kept.has(pk)) {
        kept.add(key);
        break;
      }
      seen.add(pk);
      pk = parentKeyOf(nodeMap.get(pk)!);
    }
  });

  // 组树：父级不在保留集合内的一级栏目直接当根，保证参考页能看到的栏目这里一定看得到
  const childMap = new Map<string, string[]>();
  const roots: string[] = [];
  kept.forEach(key => {
    const pk = parentKeyOf(nodeMap.get(key)!);
    if (!pk || !kept.has(pk)) {
      roots.push(key);
      return;
    }
    const arr = childMap.get(pk);
    if (arr) arr.push(key);
    else childMap.set(pk, [key]);
  });

  const bySort = (a: string, b: string) => (nodeMap.get(a)?.sort ?? 0) - (nodeMap.get(b)?.sort ?? 0);
  const toOption = (key: string): ClassifyTreeOption => {
    const node = nodeMap.get(key)!;
    // 参考页的显示名同样是 name 优先、classifyName 兜底
    const opt: ClassifyTreeOption = { key, label: node.name || node.classifyName || key };
    const children = (childMap.get(key) ?? []).slice().sort(bySort).map(toOption);
    if (children.length) opt.children = children;
    return opt;
  };

  return roots.slice().sort(bySort).map(toOption);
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

/**
 * 导出分类配置
 * 20261214-恢复：request 的第二个泛型是响应类型（默认 'json'），
 * 只写 request<Blob> 时 responseType: 'blob' 与默认的 'json' 冲突，必须显式传 'blob'。
 */
export function fetchExportClassifyConfig() {
  return request<Blob, 'blob'>({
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

// 业务类型 API
// 20261214-恢复：ec2764af 删除了本段，随 app-classify 页面与 /app-classify/business-type 路由一并恢复。
// 注意：oa-service 当前没有 /hhy/business-type/* 端点，这些调用运行期会 404，需要后端补齐或下架该菜单。

/** 业务类型数据模型 */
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
  // 20261105：后端 R<Void> 无返回数据，泛型写 null（void 不是合法的类型实参，ESLint 会报 error）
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
