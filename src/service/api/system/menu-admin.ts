/**
 * 菜单管理 API
 * 兼容旧jees-系统路由：/menuAdmin/list（新系统入口：/menu-admin/home）
 */
import { request } from '@/service/request';
import { ensureSessionToken } from '@/utils/auth/tokenStore';

/** 菜单类型 */
export interface MenuType {
  id?: string | number;
  /** 20260527-字符串形式的ID，避免JS大数精度丢失 */
  idStr?: string;
  menuTypeId?: string | number;
  name?: string;
  /** choose：后端用数字 1 表示默认（由 is_default 映射），优先查此字段 */
  choose?: number;
  /** isDefault：后端 MenuCompatController 返回的 isDefault 字符串字段 */
  isDefault?: string;
  /** 排序号 */
  sort?: number;
  sortOrder?: number;
  createDate?: string;
  subNameOne?: string;
  subNameTwo?: string;
  subNameTre?: string;
  color?: string;
  subNameOneColor?: string;
  menuLocal?: string;
  more?: string;
  moreCounts?: string;
  moreCss?: string;
  pushType?: string;
  pointUrl?: string;
  windowWidth?: string;
  windowHeight?: string;
  iconPath?: string;
  imgList?: string;
  configs?: MenuTypeConfig[];
  displayType?: string;
  effectPage?: string;
  floatPosition?: string;
  isMovable?: string;
  isCollapsed?: string;
  contextMenuId?: string | number;
}

/** 菜单类型配置 */
export interface MenuTypeConfig {
  displayType?: string;
  effectPage?: string;
  floatPosition?: string;
  isMovable?: string;
  isCollapsed?: string;
}

/** 菜单节点 */
export interface MenuNode {
  id?: string | number;
  menuNodeId?: string | number;
  parentId?: string | number;
  name?: string;
  title?: string;
  url?: string;
  href?: string;
  icon?: string;
  iconType?: string;
  sort?: number;
  sortOrder?: number;
  menuType?: string;
  level?: number;
  subNameOne?: string;
  subNameTwo?: string;
  subNameThree?: string;
  urlType?: string;
  linkType?: string;
  urlOpen?: string;
  openMode?: string;
  /** 20260718-陈伟华-新增：菜单点击后打开方式（self/newPage/tab） */
  openWay?: string;
  isShow?: number;
  reqType?: string;
  pwd?: string;
  sysMenuTypeUsers?: { userId: string | number; name: string; photo?: string }[];
  selectedFontSize?: string;
  selectedColor?: string;
  selectedFontWeight?: string;
  backgroundColor?: string;
  fontSize?: string;
  more?: string;
  moreCss?: string;
  pushType?: string;
  pointUrl?: string;
  windowWidth?: string;
  windowHeight?: string;
  menuTypeId?: string | number;
  structure?: number;
  structureValue?: string;
  selectedIcon?: string;
  microscale?: string;
  microscaleUrl?: string;
  forma?: string;
  site?: string;
  showLighting?: string;
  showLightingGuize?: string;
  length?: string;
  width?: string;
  levelNum?: string;
  contextMenuId?: string | number;
  extData?: string;
  urlCorresponding?: string;
  linkHref?: string;
  backgroundColour?: string;
  showLink?: number;
  popUpWidth?: string;
  popUpHeight?: string;
  menuConfigList?: any[];
  // parent 对象用于提交
  parent?: { id: string | number };
  type?: string | number;
  [key: string]: any;
}

/** 菜单项（树形结构） */
export interface MenuItem {
  id?: string | number;
  menuType?: string;
  name?: string;
  subNameOne?: string;
  level?: number;
  more?: string;
  createDate?: string;
  children?: MenuItem[];
  href?: string;
  urlType?: string;
  urlCorresponding?: string;
  urlOpen?: string;
  /** 20260718-陈伟华-新增：菜单点击后打开方式（self/newPage/tab） */
  openWay?: string;
  /** 20260831-新增：vue router 路由名，后端 route_name 列的驼峰别名 */
  routeName?: string;
  target?: string;
  structureValue?: string;
  icon?: string;
  structure?: number;
  color?: string;
  fontSize?: string;
  isShow?: string | number;
  sort?: number;
  /** 允许后端返回的 snake_case 原始列名透传 */
  [key: string]: any;
}

/** 获取菜单类型列表 */
export function fetchGetMenuTypeList(params?: { id?: string | number }) {
  return request<MenuType[]>({
    url: '/fe/sys/menu/getMenuType',
    method: 'post',
    headers: { repeatSubmit: false },
    data: params
  });
}

/** 获取菜单类型列表V2 */
export function fetchGetMenuVList(params?: { pageNo?: number; pageSize?: number }) {
  return request<any>({
    url: '/fe/sys/menu/v2/getMenuType',
    method: 'post',
    data: params
  });
}

/** 新增/编辑菜单类型 */
export function fetchAddMenuType(data: MenuType) {
  return request<{ code: string; message?: string }>({
    url: '/fe/sys/menu/addMenuType',
    method: 'post',
    data
    // 20260816-性能优化：菜单类型变更后失效默认菜单缓存，保证侧栏菜单及时同步
  }).then(res => {
    invalidateDefaultMenuCache();
    return res;
  });
}

/** 删除菜单类型（需要密码验证） */
export function fetchDeleteMenuType(id: string | number, password?: string) {
  return request<{ code: string; message?: string }>({
    url: '/fe/sys/menu/delMenuType',
    method: 'post',
    data: { id, password }
    // 20260816-性能优化：菜单类型变更后失效默认菜单缓存，保证侧栏菜单及时同步
  }).then(res => {
    invalidateDefaultMenuCache();
    return res;
  });
}

/**
 * 根据菜单类型获取菜单列表的响应（后端 MenuCompatController 真实返回）
 * - menuList：菜单节点平铺（含 parentId），由前端构建树
 * - bizContainerMenus：兼容保留字段，原返回通常是空数组
 */
export interface MenuTreeResponse {
  menuType?: string | number;
  menuList?: MenuItem[];
  bizContainerMenus?: MenuItem[];
  [key: string]: unknown;
}

/**
 * 获取默认菜单（侧栏菜单管理 fetch：包含菜单类型 + 菜单节点）
 *
 * 业务流程：
 * 1. 调用 `POST /fe/sys/menu/getMenuType` 获取菜单类型列表，挑选 `choose=1` 的作为默认
 * 2. 调用 `GET /fe/sys/menu/getMenuByMenuType?type=<id>` 获取该类型下的全部菜单节点
 * 3. 返回 null 表示后端未配置默认菜单，交由 UI 显示空状态
 *
 * 该接口被侧栏菜单（vertical-menu.vue）使用，实现“菜单管理页面配置的默认菜单”即时同步。
 *
 * 【20260816-性能优化】默认菜单在同一页面会话内会被多处消费（路由 store 的
 * syncDefaultMenuRedirect + 侧栏 vertical-menu），且内部为“类型 + 节点”两个串行请求。
 * 为避免重复拉取同一份数据、造成首屏明显卡顿，这里做模块级 Promise 单例缓存：
 * - 首次调用发起真实请求，后续调用复用同一个 Promise（并发共享，不重复请求）
 * - 菜单数据发生增删改时，须调用 invalidateDefaultMenuCache() 使缓存失效，保证“后台数据更新后及时重新拉取”
 * - 请求失败时不缓存（defaultMenuCachePromise 置空），下次调用自动重试
 */
let defaultMenuCachePromise: Promise<{
  menuType: MenuType;
  menuNodes: MenuItem[];
} | null> | null = null;

/** 默认菜单数据变更事件名：菜单增删改成功后派发，侧栏等消费方监听并重新拉取（实时同步） */
export const DEFAULT_MENU_CHANGED_EVENT = 'fe:menu-changed';

/**
 * 使默认菜单缓存失效，下次 fetchGetDefaultMenu() 会重新发起请求。
 * 在菜单类型/节点的增删改、设置默认菜单类型等操作后调用，保证侧栏菜单能及时反映最新数据。
 *
 * 20260817-实时同步：失效缓存的同时派发 DEFAULT_MENU_CHANGED_EVENT，
 * 通知已挂载的消费方（如 vertical-menu 侧栏）立即重新拉取，
 * 实现"后台数据变更后，前端缓存/界面实时更新"。
 */
export function invalidateDefaultMenuCache() {
  defaultMenuCachePromise = null;
  try {
    window.dispatchEvent(new CustomEvent(DEFAULT_MENU_CHANGED_EVENT));
  } catch {
    // 非浏览器环境（如 SSR/测试）下忽略，缓存失效本身不受影响
  }
}

/** 获取默认菜单（带 Promise 单例缓存） */
export function fetchGetDefaultMenu(): Promise<{
  menuType: MenuType;
  menuNodes: MenuItem[];
} | null> {
  // 已有进行中/已完成的结果，直接复用，避免重复请求
  if (defaultMenuCachePromise) {
    return defaultMenuCachePromise;
  }

  defaultMenuCachePromise = (async () => {
    // 20261010-chenweihua 修正 401（偶发，日志证据：'未能读取到有效 token'）：
    // access token 只存内存，冷启动时靠 refresh cookie 换发。本函数有两个调用方
    // —— store/route 的 syncDefaultMenuRedirect 与 vertical-menu.vue —— 两者都可能在
    // 换发完成前就发起请求，于是请求不带 token → 后端 StpUtil.checkLogin() 抛 401。
    // 这里主动等一次换发（内部有单例合并，且有token 时立即返回不打后端），
    // 保证请求发出时内存里一定有 token。
    // ⚠️ 失败不缓存、照常走下面的 catch：这里只解决「令牌没就绪」这一个已知原因，
    // 若确实未登录，换发会失败并返回 false，仍应由既有逻辑判失败。
    await ensureSessionToken();

    // 1. 直接调用后端专用的默认菜单类型接口（返回格式化字符串ID，解决 JS 大数精度丢失）
    // 注意：@sa/axios 的 createFlatRequest 返回 { data, error, response } 形状，
    //      transform 输出的真实业务数据放在 res.data 上
    let defaultType: MenuType | undefined;
    try {
      const res = await request<MenuType>({
        url: '/fe/sys/menu/type/default',
        method: 'get'
      });
      defaultType = (res as unknown as { data?: MenuType })?.data;
    } catch (e) {
      // 失败不缓存，允许下次重试
      defaultMenuCachePromise = null;
      return null;
    }

    if (!defaultType || !defaultType.idStr) {
      return null;
    }

    // 2. 拉取默认菜单类型下的所有节点，期望返回 { menuList, ... } 结构
    const treeRes = await fetchGetMenuByMenuType(String(defaultType.idStr));
    const treePayload = treeRes as unknown as { data?: MenuTreeResponse };
    const realPayload = treePayload?.data;
    const menuNodes = Array.isArray(realPayload?.menuList)
      ? realPayload.menuList
      : Array.isArray((realPayload as any)?.menuList)
        ? (realPayload as any).menuList
        : [];

    return {
      menuType: defaultType,
      menuNodes: Array.isArray(menuNodes) ? menuNodes : []
    };
  })().catch(error => {
    // 兜底：异步内部异常也不缓存，交给调用方按失败处理
    defaultMenuCachePromise = null;
    return Promise.reject(error);
  });

  return defaultMenuCachePromise;
}

/** 根据菜单类型获取菜单列表（树形）。后端真实返回为 { menuType, menuList, bizContainerMenus }，业务侧一般自行调用 fetchGetDefaultMenu */
export function fetchGetMenuByMenuType(menuType: string, params?: { parentId?: number; isShow?: number }) {
  return request<MenuTreeResponse>({
    url: '/fe/sys/menu/getMenuByMenuType',
    method: 'get',
    params: { type: menuType, ...params }
  });
}

/** 获取所有菜单 */
export function fetchGetAllMenus() {
  return request<MenuItem[]>({
    url: '/fe/sys/menu/getAllMenus',
    method: 'get'
  });
}

/** 获取菜单详情 */
export function fetchGetMenu(id: string | number) {
  return request<MenuNode>({
    url: '/fe/sys/menu/getMenu',
    method: 'get',
    params: { id }
  });
}

/** 保存菜单节点 */
export function fetchSaveMenuNode(data: MenuNode) {
  return request<{ code: string; message?: string }>({
    url: '/fe/sys/menu/save',
    method: 'post',
    data
    // 20260816-性能优化：保存成功后失效默认菜单缓存，保证侧栏菜单及时反映最新数据
  }).then(res => {
    invalidateDefaultMenuCache();
    return res;
  });
}

/** 删除菜单 */
export function fetchDeleteMenu(id: string | number) {
  return request<{ code: string; message?: string }>({
    url: '/fe/sys/menu/delMenu',
    method: 'post',
    data: { id }
    // 20260816-性能优化：删除成功后失效默认菜单缓存，保证侧栏菜单及时反映最新数据
  }).then(res => {
    invalidateDefaultMenuCache();
    return res;
  });
}

/** 复制菜单类型 */
export function fetchCopyMenuType(id: string | number, name: string) {
  return request<{ code: string; message?: string }>({
    url: '/fe/sys/menu/copyAddMenuType',
    method: 'get',
    // 20260519-陈伟华-菜单管理对齐：兼容后端newName参数，同时保留name便于旧兼容层读取
    params: { id, name, newName: name }
    // 20260816-性能优化：复制成功后失效默认菜单缓存，保证侧栏菜单及时反映最新数据
  }).then(res => {
    invalidateDefaultMenuCache();
    return res;
  });
}

/** 更新菜单排序 */
export function fetchUpdateSort(id: string | number, sortOrder: number) {
  return request<{ code: string }>({
    url: '/fe/sys/menu/updateSort',
    method: 'post',
    params: { id, sortOrder }
    // 20260816-性能优化：排序变更后失效默认菜单缓存，保证侧栏菜单及时反映最新数据
  }).then(res => {
    invalidateDefaultMenuCache();
    return res;
  });
}

/** 设置默认菜单类型 */
export function fetchSetDefaultMenuType(id: string | number) {
  return request<{ code: string; message?: string }>({
    url: '/fe/sys/menu/setDefaultMenuType',
    method: 'put',
    data: { id },
    headers: { repeatSubmit: false }
    // 20260816-性能优化：默认菜单类型变更后失效缓存，保证侧栏菜单及时同步
  }).then(res => {
    invalidateDefaultMenuCache();
    return res;
  });
}

/** 获取菜单类型配置 */
export function fetchGetMenuTypeConfigs() {
  return request<any[]>({
    url: '/fe/sys/menuTypeConfig/getAllConfigs',
    method: 'get'
  });
}

/** 保存菜单类型配置 */
export function fetchSaveMenuTypeConfigs(data: any[]) {
  return request<{ code: string }>({
    url: '/fe/sys/menuTypeConfig/saveConfigs',
    method: 'post',
    data
  });
}

/** 获取流程定义列表（菜单管理对象选择器用） */
export function fetchGetFlowDefinitionOptions(params?: { pageNum?: number; pageSize?: number; keyword?: string }) {
  return request<any>({
    url: '/workflow/model/list',
    method: 'get',
    params: {
      pageNum: params?.pageNum ?? 1,
      pageSize: params?.pageSize ?? 200,
      keyword: params?.keyword
    }
  });
}

/** 获取应用列表（菜单管理对象选择器用） */
export function fetchGetApplicationOptions(params?: { pageNum?: number; pageSize?: number; appName?: string }) {
  return request<any>({
    url: '/system/application/list',
    method: 'get',
    params: {
      pageNum: params?.pageNum ?? 1,
      pageSize: params?.pageSize ?? 200,
      appName: params?.appName
    }
  });
}

/** 获取表格列表（菜单管理对象选择器用） */
export function fetchGetTableDesignOptions() {
  return request<any>({
    url: '/tableDesign/findPage',
    method: 'get'
  });
}

/** 获取文章列表（菜单管理对象选择器用） */
export function fetchGetArticleOptions(params?: {
  pageNo?: number;
  pageSize?: number;
  columnId?: string | number;
  withoutContent?: '0' | '1';
  isVideoMode?: 0 | 1;
}) {
  return request<any>({
    url: '/project/articles/list',
    method: 'get',
    params: {
      pageNo: params?.pageNo ?? 1,
      pageSize: params?.pageSize ?? 200,
      columnId: params?.columnId,
      withoutContent: params?.withoutContent ?? '1',
      isVideoMode: params?.isVideoMode ?? 1
    }
  });
}

// ==================== 兼容再导出 ====================
// 20260825-修复：菜单管理页(jurisdiction.vue / index.vue)从本模块导入下列接口，
// 实际定义在 menu-verify / menu-extend 兄弟模块，统一在此再导出，避免坏导入。
export { VerifyType } from './menu-verify';
export { fetchGetMenuExtendConfig, fetchSaveMenuExtendConfig } from './menu-extend';
export type { MenuExtendConfig } from './menu-extend';
