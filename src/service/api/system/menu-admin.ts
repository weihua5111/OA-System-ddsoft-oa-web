/**
 * 菜单管理 API
 * 兼容旧jees-系统路由：/menuAdmin/list（新系统入口：/menu-admin/home）
 */
import { BACKEND_ERROR_CODE } from '@sa/axios';
import type { FlatResponseData } from '@sa/axios';
import { request } from '@/service/request';
import { ensureSessionToken, isSessionCredentialInvalid } from '@/utils/auth/tokenStore';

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
  /** 20261117-chenweihua：应用按钮位置（更多设置=应用时：0左/1右），复用「更多设置=是」的位置字段 */
  iconLocal?: string;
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
  /** 20261116-chenweihua：访问弹框配置（存 sys_menu_extend.ext_data） */
  popupEnable?: string;
  /** 20261118-chenweihua：菜单访问验证类型（sys_menu_extend.verify_type，0=无 1=密码 2=手机 3=用户 4=部门 5=角色）
   *  后端菜单列表以 reqType 字段回显，点击菜单时的门禁直接读它，不再额外请求 */
  reqType?: string | number;
  popupText?: string;
  popupUrl?: string;
  popupStrategy?: string;
  popupWeekday?: string | number;
  popupMonthDay?: string | number;
  popupLimit?: string | number;
  popupAutoClose?: string | number;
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
  /** 20261116-chenweihua：访问弹框开关与策略，侧栏点击时先判开关再请求判定接口 */
  popupEnable?: string;
  popupStrategy?: string;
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

// ==================== 按菜单套取节点（角色授权用，20261015 新增） ====================
//
// 背景：角色授权（新建/编辑角色、菜单权限抽屉）需要「按菜单套多选 + 展示按钮权限点」，
//   原先只有 /fe/admin/sys/menu/all（全表平铺，不按套取数，与菜单管理/侧栏不同源）。
//   这里补两个与「菜单管理(/menu-admin/home)」同源的取数函数：
//     - 菜单套列表：fetchGetMenuTypeList（已有，POST /fe/sys/menu/getMenuType）
//     - 套内节点：  GET /fe/sys/menu/getMenuByMenuType?type=<套ID>
//   后者返回 sys_menu 原始蛇形列（menu_id/parent_id/menu_name/menu_type/type/path/component/perms）
//   及 id/parentId/name/routeName 驼峰别名、ext_data 扩展字段，这里统一规整成 AdminMenuNode，
//   供授权树直接消费（避免各调用方到处判两种命名）。

/** compat 接口返回的菜单行（sys_menu 原始列 + 驼峰别名） */
interface RawMenuRow {
  [key: string]: unknown;
}

/** getMenuByMenuType 的返回体 */
export interface MenuByTypeResponse {
  menuType?: string | number;
  menuList?: RawMenuRow[];
}

/** AdminMenuNode：菜单节点（与 @/service/api/system/menu 的同名类型结构一致，此处避免循环依赖自行声明） */
export interface AdminMenuNode {
  /**
   * 菜单 ID —— 一律用 string。
   * 20261016-陈伟华：sys_menu.menu_id 是 19 位雪花 ID，超出 JS 安全整数范围，
   * 只要中间任何一环用 number 承载就会不可逆丢精度（...346 → ...300），
   * 变形值再提交回来会写脏 type/parent_id/sys_role_menu.menu_id，故类型上直接禁止 number。
   */
  menuId: string;
  parentId?: string;
  menuName?: string;
  /** 所属菜单套（菜单类型）ID */
  typeId?: number | string;
  /** M=目录 / C=菜单 / F=按钮 */
  menuType?: string;
  perms?: string;
  routeName?: string;
  path?: string;
  component?: string;
  [key: string]: unknown;
}

/** 取第一个非空值 */
function pick(obj: Record<string, unknown>, keys: string[]): unknown {
  for (const k of keys) {
    const v = obj[k];
    if (v !== null && v !== undefined && v !== '') return v;
  }
  return undefined;
}

/**
 * 大数 ID 归一化为字符串（字符串/数字都按原文取，非法返回 undefined）。
 *
 * 20261016-陈伟华：原先这里是 toNum()，会把 19 位雪花 ID 转成 JS number 从而丢精度，
 * 且丢精度后的值会顺着「授权树 key → menuIds」「新建节点 parentId」写回库里。
 * 后端相关接口已统一把大数 ID 下发为字符串，这里只做原样取用，不再数值化。
 */
function toIdStr(v: unknown): string | undefined {
  if (v === null || v === undefined || v === '') return undefined;
  return String(v);
}

/** 把 compat 返回的原始菜单行规整为 AdminMenuNode */
export function normalizeMenuRow(raw: RawMenuRow): AdminMenuNode {
  const o = raw as Record<string, unknown>;
  return {
    menuId: toIdStr(pick(o, ['menuId', 'menu_id', 'id'])) ?? '0',
    parentId: toIdStr(pick(o, ['parentId', 'parent_id'])),
    menuName: (pick(o, ['menuName', 'menu_name', 'name']) as string) ?? '',
    typeId: (pick(o, ['typeId', 'type']) as number | string) ?? undefined,
    menuType: (pick(o, ['menuType', 'menu_type']) as string) ?? undefined,
    perms: (pick(o, ['perms']) as string) ?? undefined,
    routeName: (pick(o, ['routeName', 'route_name']) as string) ?? undefined,
    path: (pick(o, ['path']) as string) ?? undefined,
    component: (pick(o, ['component']) as string) ?? undefined
  };
}

/**
 * 按菜单套 ID 拉取该套下的全部菜单节点（含 F 按钮节点），已规整为 AdminMenuNode。
 *
 * 后端：GET /fe/sys/menu/getMenuByMenuType?type=<菜单套ID>
 * 注意 type 传**字符串**（后端把大数 ID 当字符串比较）。
 */
export function fetchGetMenusByType(type: string | number) {
  return request<MenuByTypeResponse>({
    url: '/fe/sys/menu/getMenuByMenuType',
    method: 'GET',
    params: { type: String(type) }
  }).then((res: FlatResponseData<unknown, MenuByTypeResponse | undefined>) => {
    const rows = (res.data as MenuByTypeResponse | undefined)?.menuList;
    const list: AdminMenuNode[] = Array.isArray(rows) ? rows.map(normalizeMenuRow) : [];
    return { ...res, data: list };
  });
}

/** 获取角色已授权的菜单节点（带 typeId，用于回填授权树） */
export function fetchGetAdminRoleMenus(roleId: string | number) {
  return request<AdminMenuNode[]>({
    url: `/fe/admin/sys/role/${roleId}/menus`,
    method: 'GET'
  });
}

/** 角色授权（只写 menuIds/deptIds，不校验 roleName/roleKey） */
export function fetchAuthorizeAdminRole(
  roleId: string | number,
  payload: { menuIds?: (string | number)[]; deptIds?: (string | number)[] }
) {
  return request({
    url: `/fe/admin/sys/role/${roleId}/authorize`,
    method: 'PUT',
    params: payload,
    // Spring @RequestParam List<Long> 不识别 menuIds[]，indexes:null 输出 menuIds=1&menuIds=2
    paramsSerializer: { indexes: null }
  });
}

/** 新建菜单/按钮节点（虚拟按钮节点落库用） */
export interface AdminMenuCreatePayload {
  menuName: string;
  /**
   * 父节点 ID —— 必须是 string。
   * 20261016-陈伟华：同 AdminMenuNode.menuId，19 位雪花 ID 用 number 承载会丢精度后写脏库。
   */
  parentId: string;
  /** 所属菜单套 ID，对应 sys_menu.type —— 必须是 string，理由同上 */
  type: string;
  /** F = 按钮 */
  menuType?: string;
  perms?: string;
  sort?: number;
  status?: string;
  visible?: string;
  icon?: string;
  remark?: string;
}

/** 新建菜单/按钮节点，返回落库后的实体（含生成的 menuId） */
export function fetchCreateAdminMenu(data: AdminMenuCreatePayload) {
  return request<AdminMenuNode>({
    url: '/fe/admin/sys/menu',
    method: 'POST',
    data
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
 * 1. 调用 `GET /fe/sys/menu/type/default` 获取默认菜单类型（后端直接返回 idStr，避免 JS 大数精度丢失）
 * 2. 调用 `GET /fe/sys/menu/getMenuByMenuType?type=<idStr>` 获取该类型下的全部菜单节点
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
 *
 * 【20261015 修正“请求失败不缓存”这条承诺其实没兑现】旧实现只有 `catch` 分支清了缓存，
 * 而 createFlatRequest 对 HTTP 层失败（401 换发未成功 / 5xx / 超时 / 断网）**不抛异常**，
 * 只返回 { data: null, error }（见 @sa/axios 的 catch），于是：
 *   1. 类型接口失败 → defaultType 为空 → 走 `return null` 但没清缓存 → null 被永久缓存；
 *   2. 节点接口失败 → menuNodes 兜底成 [] 后正常 return → 空结果被永久缓存。
 * 两处都会让整个页面会话再也拿不到默认菜单（侧栏因此静默回退成权限路由菜单，即用户看到的
 * “左侧菜单错了”，只有整页刷新——内存缓存重置——才恢复）。现在把结果分成三态，
 * 只有成功才落缓存，见下方 fetchGetDefaultMenu 的结果语义。
 */
/** 默认菜单结果：默认菜单类型 + 该类型下的平铺节点 */
type DefaultMenuResult = {
  menuType: MenuType;
  menuNodes: MenuItem[];
};

/** 默认菜单的模块级 Promise 单例缓存（null = 后端未配置默认菜单类型），失效规则见上方说明 */
let defaultMenuCachePromise: Promise<DefaultMenuResult | null> | null = null;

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

/**
 * 该错误是否为「后端业务码失败」（HTTP 200 但 code 非 0/200）。
 *
 * 20261015-chenweihua：createFlatRequest 只对业务码失败 re-throw（错误码固定为
 * BACKEND_ERROR_CODE），HTTP 层失败（401 / 5xx / 超时 / 断网）被包成 { data: null, error }
 * 正常返回。调用方必须靠这个码区分「后端答复了、但答复是业务失败」与「压根没联系上后端」，
 * 前者是配置态、后者是瞬时故障，两者的缓存与 UI 策略完全不同。
 */
function isBackendBizError(error: unknown): boolean {
  return Boolean(error) && (error as { code?: unknown }).code === BACKEND_ERROR_CODE;
}

/**
 * 获取默认菜单（带 Promise 单例缓存）
 *
 * 【结果三态 —— 调用方据此决定表现，不要再把它们合并成一个「空」】
 * - resolve { menuType, menuNodes }：两个接口都成功，**唯一会被缓存的状态**
 *   （menuNodes 为空数组是合法数据：该默认类型下确实没配节点）
 * - resolve null：后端明确答复「没有配置默认菜单类型」，或返回体缺 idStr。
 *   属于配置态而非故障，但**不缓存** —— 管理员配好默认菜单后无需刷新页面即可生效
 * - reject：传输层失败（冷启动令牌换发没成功导致的 401 / 5xx / 超时 / 断网）或节点接口失败。
 *   **不缓存**，调用方按失败处理（提示 + 重试）；后端恢复后即可自愈，不再锁定整个页面会话
 */
export function fetchGetDefaultMenu(): Promise<DefaultMenuResult | null> {
  // 已有进行中/已完成的结果，直接复用，避免重复请求
  if (defaultMenuCachePromise) {
    return defaultMenuCachePromise;
  }

  const task = (async (): Promise<DefaultMenuResult | null> => {
    // 20261010-chenweihua 修正 401（偶发，日志证据：'未能读取到有效 token'）：
    // access token 只存内存，冷启动时靠 refresh cookie 换发。本函数有两个调用方
    // —— store/route 的 syncDefaultMenuRedirect 与 vertical-menu.vue —— 两者都可能在
    // 换发完成前就发起请求，于是请求不带 token → 后端 StpUtil.checkLogin() 抛 401。
    // 这里主动等一次换发（内部有单例合并，且有token 时立即返回不打后端），
    // 保证请求发出时内存里一定有 token。
    // ⚠️ ensureSessionToken 不抛异常，换发「暂时不可用」（网络抖/后端重启）时只返回 false，
    // 请求仍会裸发 → 401 → 由下面的 error 判定为拉取失败并抛出（且绝不落缓存）。
    // 20261018-chenweihua：但「凭据已确认失效」时不能再裸发——未登录访问 / 会话过期后，
    // 路由守卫与 initAuthRoute 仍会调到这里，此时内存无令牌且后端已明确拒绝过换发
    // （unauthorized），请求打过去必 401（handleUnauthorized 还会再做一次注定失败的换发），
    // 登录页控制台因此出现 /fe/sys/menu/type/default 的 401 噪音。
    // 这里改为直接抛出：调用方拿到的仍是「失败」语义（use-default-menu 退避重试、
    // route store 静默兜底），三态约定不变，只是不再打后端。
    // 注意只拦 unauthorized —— 「暂时不可用」（网络抖/后端重启）保持裸发，
    // 那条场景的自愈通道是请求层 401→主动换发→重发一次，不能被短路掉。
    if (!(await ensureSessionToken()) && isSessionCredentialInvalid()) {
      throw new Error('会话凭据已失效，跳过默认菜单请求');
    }

    // 1. 直接调用后端专用的默认菜单类型接口（返回格式化字符串ID，解决 JS 大数精度丢失）
    // 注意：createFlatRequest 返回 { data, error, response } 形状，transform 输出的真实业务
    //      数据放在 data 上；且 data 为空时 transform 会把整个 R 对象放上来，所以统一按可选字段读
    const typeResult = (await request<MenuType>({
      url: '/fe/sys/menu/type/default',
      method: 'get'
    })) as unknown as { data?: MenuType; error?: unknown };

    if (typeResult.error) {
      // 业务码失败：后端该接口在无默认类型时返回 R.fail("No default menu type configured")，
      // 属配置态 → 按未配置处理，让 UI 沿用既有的空状态/回退逻辑；其它 error 一律是传输层失败
      if (isBackendBizError(typeResult.error)) return null;
      throw typeResult.error;
    }

    const defaultType = typeResult.data;
    if (!defaultType?.idStr) return null;

    // 2. 拉取默认菜单类型下的所有节点，期望返回 { menuList, ... } 结构
    const treeResult = (await fetchGetMenuByMenuType(String(defaultType.idStr))) as unknown as {
      data?: MenuTreeResponse;
      error?: unknown;
    };
    // 节点接口的任何失败（业务码或传输层）都按拉取失败抛出：该接口「没有节点」是 R.ok + 空数组，
    // 不会走失败分支，所以这里无需再区分错误种类
    if (treeResult.error) throw treeResult.error;

    const menuList = treeResult.data?.menuList;
    return { menuType: defaultType, menuNodes: Array.isArray(menuList) ? menuList : [] };
  })();

  defaultMenuCachePromise = task
    .then(result => {
      // 「未配置默认菜单」不缓存：下次调用重新拉，配置一生效就能立刻看到
      if (!result) defaultMenuCachePromise = null;
      return result;
    })
    .catch(error => {
      // 拉取失败不缓存：交给调用方按失败处理，下一次调用（或侧栏的退避重试）会自动再拉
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

/** 菜单访问弹框判定结果 */
export interface MenuPopupCheckResult {
  /** 本次是否弹出 */
  show: boolean;
  /** 弹框文字 */
  text?: string;
  /** 【查看详情】跳转地址 */
  url?: string;
  /** 自动关闭秒数，0 表示不自动关闭 */
  autoClose?: number;
}

/**
 * 20261116-chenweihua：菜单访问弹框判定。
 *
 * 计数必须由后端完成（每天 N 次 / 仅 N 次等策略），前端只负责在访问时询问一次。
 */
export function fetchCheckMenuPopup(menuId: string | number) {
  return request<MenuPopupCheckResult>({
    url: '/fe/sys/menu/popup/check',
    method: 'post',
    data: { menuId: String(menuId) }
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
