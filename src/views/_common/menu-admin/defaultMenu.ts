/**
 * 菜单管理菜单节点 → Soybean 侧栏菜单（NMenu.MenuOption）的转换工具
 *
 * 设计目标：
 * - 输入：菜单管理页 /fe/sys/menu/getMenuByMenuType 返回的菜单节点 MenuItem（兼容平铺与嵌套两种结构）
 * - 输出：可直接交给 Naive UI NMenu 的 App.Global.MenuOption 数组
 * - 点击行为：内部链接 → 路由按 name 跳转；非内部链接 → 按 openWay（20260718新增）/ urlOpen（兼容旧版）打开
 *
 * openWay 字段（20260718 新增）：
 *   后端 sys_menu 表新增 open_way 字段（self/newPage/tab），由 addChild.vue【打开方式（点击后）】下拉配置
 *   前端点击时优先读 openWay，找不到则降级读 urlOpen/openMode
 *
 * 由于侧栏、横向菜单、混合布局共用同一份数据，因此把 node→option 与点击逻辑都抽成 pure function，
 * 避免在多处重复实现。
 */
import { h } from 'vue';
import type { MenuItem } from '@/service/api/system/menu-admin';
import { useThemeStore } from '@/store/modules/theme';
import { useSvgIcon } from '@/hooks/common/icon';
// 20260830-陈伟华-引入 SmartIcon 组件，用于在侧边栏统一渲染 iconify:// 和 library:// 前缀的图标
import SmartIcon from '@/components/business/smart-icon/SmartIcon.vue';
// 20260831-陈伟华-引入 themeStore，用于动态读取菜单图标大小（menuIconSize）
// 注意：useThemeStore 在运行时调用（resolveMenuIcon 被执行时），Pinia 已初始化，无时序问题

/** SvgIcon 渲染器：把菜单节点的 icon 字符串转成 NMenu 的图标 render 函数 */
const { SvgIconVNode } = useSvgIcon();

/** NMenu 渲染所需最小菜单项，按需扩展 */
export interface AppMenuOption {
  /** 唯一 key，对应 NMenu v-model:value，与路由 name 一致时可直接走 router.push({ name }) */
  key: string;
  /** 显示文本，可被 i18n 翻译 */
  label: string;
  /** 国际化 key，可选 */
  i18nKey?: string | null;
  /** 图标渲染函数（render 函数），由调用方按需传 icon 渲染器填充 */
  icon?: () => unknown;
  /** 子菜单 */
  children?: AppMenuOption[];
  /** 内部用于点击处理的原始节点信息（隐藏字段，NMenu 不会渲染） */
  _node?: MenuItem;
  /** 命中菜单节点后得到的对应 vue router name（若存在） */
  routeName?: string;
  /** 命中菜单节点后得到的内部路径（若无 routeName 则降级使用 path） */
  routePath?: string;
}

/** 统一处理菜单图标/结构图片路径，兼容本地、绝对路径和旧版 /api 前缀 */
function normalizeIconUrl(iconPath: string): string {
  if (!iconPath) return '';
  if (/^https?:\/\//i.test(iconPath)) return iconPath;
  const normalizedPath = iconPath.startsWith('/') ? iconPath : `/${iconPath}`;
  if (normalizedPath.startsWith('/api/upload/') || normalizedPath.startsWith('/api/userfiles/')) {
    return normalizedPath.replace('/api', '');
  }
  return normalizedPath;
}

/**
 * 把后端菜单节点的图标信息转成 NMenu 的图标 render 函数。
 * 优先按 structure=1/2 且 structureValue 不为空时渲染为图片图标；
 * 支持 iconify://name#color 和 library://url 两种前缀格式（MenuIconUploader 生成的标准格式）；
 * 否则按 icon 字段解析本地/Iconify 图标；
 * 未配置图标（空值或 '#'）时返回 undefined，由 NMenu 不渲染图标，避免出现占位图标。
 *
 * 20261028-陈伟华-改为 export：菜单管理的「编辑节点」树（nodeTable.vue）也要在行首显示图标，
 * 直接复用这份解析口径，避免出现第二套 structure/icon 判定逻辑（历史上正是多处各写一遍
 * 导致「表单能存、侧栏不显示、重进不回显」这类口径不一致的 bug 反复出现）。
 */
export function resolveMenuIcon(node: MenuItem): AppMenuOption['icon'] {
  const structure = Number(node?.structure ?? -1);
  const structureValue = String(node?.structureValue ?? '').trim();

  // 20260831-陈伟华-从 store 读取菜单图标大小配置，默认 20px
  // useThemeStore 在文件顶部静态导入，此处运行时调用（Pinia 已初始化）
  const themeStore = useThemeStore();
  const menuIconSize = themeStore?.menuIconSize ?? 20;

  // 图片/图文结构：structureValue 是图片路径，渲染为 img 图标
  if ((structure === 1 || structure === 2) && structureValue) {
    // 20260830-陈伟华-新增：支持 iconify:// 和 library:// 前缀
    if (structureValue.startsWith('iconify://')) {
      // 20261028-陈伟华-原串透传给 SmartIcon 解析，取消此处 split('#') 重组：
      // 落库格式实为 `iconify://mdi:home##FF0000`（颜色自带 '#' 形成双井号），
      // 原实现 rest.split('#') 拿到的 color 恒为空串，既丢失用户自定义颜色，
      // 又把图标名与默认色重新拼接，等于同一份序列化格式在三处各解析一遍、口径不一致。
      // 解析规则已在 SmartIcon 内统一修正，此处只保留"空图标名不渲染"的保护。
      if (structureValue.slice('iconify://'.length).trim()) {
        return () => h(SmartIcon, { icon: structureValue, size: menuIconSize });
      }
    }
    if (structureValue.startsWith('library://')) {
      const url = structureValue.slice('library://'.length);
      return () =>
        h('img', {
          src: normalizeIconUrl(url),
          alt: '',
          style: { width: `${menuIconSize}px`, height: `${menuIconSize}px`, objectFit: 'contain', display: 'block' }
        });
    }
    const src = normalizeIconUrl(structureValue);
    return () =>
      h('img', {
        src,
        alt: '',
        style: { width: `${menuIconSize}px`, height: `${menuIconSize}px`, objectFit: 'contain', display: 'block' }
      });
  }

  const iconStr = String(node?.icon ?? '').trim();
  // '#' 与空值均表示未配置图标
  if (!iconStr || iconStr === '#') {
    return undefined;
  }
  // 20260830-陈伟华-新增：支持 iconify:// 前缀（来自 MenuIconUploader 的 iconify 图标）
  if (iconStr.startsWith('iconify://')) {
    // 20261028-陈伟华-同上：原串透传 SmartIcon 统一解析，避免 split('#') 丢自定义颜色
    if (iconStr.slice('iconify://'.length).trim()) {
      return () => h(SmartIcon, { icon: iconStr, size: menuIconSize });
    }
  }
  // 20260830-陈伟华-新增：支持 library:// 前缀（来自 IconLibrarySelector 的图标库）
  if (iconStr.startsWith('library://')) {
    const url = iconStr.slice('library://'.length);
    return () =>
      h('img', {
        src: normalizeIconUrl(url),
        alt: '',
        style: { width: `${menuIconSize}px`, height: `${menuIconSize}px`, objectFit: 'contain', display: 'block' }
      });
  }
  // 本地图标：'local-icon-xxx' → localIcon 'menu-xxx'
  if (iconStr.startsWith('local-icon-')) {
    return SvgIconVNode({ localIcon: iconStr.replace('local-icon-', 'menu-'), fontSize: menuIconSize });
  }
  // Iconify 图标名
  return SvgIconVNode({ icon: iconStr, fontSize: menuIconSize });
}

/**
 * 判断菜单节点是否对应“内部链接”。
 * 说明：MenuCompatController 同时输出 type=1=URL路径、type=2=页面 等。
 * 这里采用 urlType/urlCorresponding 组合判断：urlType=1 且存在 urlCorresponding 视为对应 vue 路由；
 * 同时允许通过 routeName 直接指定 vue 路由，跳过 urlType 判断。
 */
export function isInternalMenuNode(node: MenuItem): boolean {
  if (!node) return false;
  // 优先读 camelCase routeName，降级读 snake_case route_name
  const raw = node.routeName ?? (node as Record<string, unknown>).route_name;
  if (typeof raw === 'string' && raw.trim()) {
    return true;
  }
  // type=1 且 urlCorresponding 非空时视为内部路由
  return String(node.urlType ?? '') === '1' && Boolean(String(node.urlCorresponding ?? '').trim());
}

/** 从节点读取可点击的 vue 路由 name，无则返回 undefined */
export function getNodeRouteName(node: MenuItem): string | undefined {
  // 优先读 camelCase routeName（后端别名），降级读 snake_case route_name（原始 DB 列名）
  const raw = node.routeName ?? (node as Record<string, unknown>).route_name;
  if (typeof raw === 'string' && raw.trim()) {
    return raw.trim();
  }
  // 兼容：urlCorresponding 可能是路由名（不含 /path），使用时优先尝试按 name 跳转
  const candidate = String(node.urlCorresponding ?? '').trim();
  return candidate && !candidate.includes('/') ? candidate : undefined;
}

/** 从节点读取 urlType=2 时表示“页面”，可能挂在 vue 路由上 */
export function getNodeRoutePath(node: MenuItem): string | undefined {
  // type=1 且 urlCorresponding 是路径，直接 router.push({ path })
  const candidate = String(node.urlCorresponding ?? '').trim();
  if (candidate && candidate.startsWith('/')) {
    return candidate;
  }
  if (typeof node.path === 'string' && node.path.trim().startsWith('/')) {
    return node.path.trim();
  }
  if (typeof node.href === 'string' && node.href.trim().startsWith('/')) {
    return node.href.trim();
  }
  return undefined;
}

/** 从节点解析要打开的 URL；内部链接没有路由名时返回其内部路径或 href，否则取 href/url */
export function getNodeClickUrl(node: MenuItem): string | undefined {
  if (!node) return undefined;
  const direct = String(node.href ?? node.url ?? '').trim();
  if (direct) return direct;
  // urlType=1 时 urlCorresponding 可能是路由名/路径；若看起来像内部路径则保留
  const corresponding = String(node.urlCorresponding ?? '').trim();
  if (corresponding && (corresponding.startsWith('/') || /^https?:\/\//.test(corresponding))) {
    return corresponding;
  }
  return undefined;
}

/**
 * 节点「是否显示」判定。
 *
 * 20261108-chenweihua-补 is_show 兜底：/fe/sys/menu/getMenuByMenuType 返回的是 SELECT * 的原始行，
 * 列名是 is_show 而不是驼峰 isShow，只读 isShow 会让过滤条件永远失效 → 隐藏菜单照样出现在侧栏导航里。
 * 未配置（undefined/null/''）按显示处理，与 addChild.vue 的回填口径保持一致。
 */
function isNodeVisible(node: MenuItem): boolean {
  const v = node?.isShow ?? node?.is_show;
  if (v === undefined || v === null || v === '') return true;
  return String(v) === '1' || Number(v) === 1;
}

/** 节点 ID（兼容 id/menuId/menuNodeId 三种字段） */
function nodeIdOf(node: MenuItem): string {
  return String(node?.id ?? node?.menuId ?? node?.menuNodeId ?? '');
}

/** 父节点 ID：空/0/1 视为顶层（兼容 parent.id 嵌套写法） */
function nodeParentIdOf(node: MenuItem): string {
  const raw = node?.parentId ?? node?.parent?.id ?? null;
  return raw === null || raw === undefined || raw === '' ? '0' : String(raw);
}

/**
 * 把后端返回的菜单节点转为树形 AppMenuOption。
 * - input 兼容平铺（按 parentId 拼树）或嵌套（children）两种格式
 * - 本级「是否显示」未勾选时，本级及其所有下级（含下下级）一律不进树
 * - sort 用于排序
 */
export function convertMenuNodesToTree(nodes: MenuItem[]): AppMenuOption[] {
  const raw = Array.isArray(nodes) ? nodes.filter(Boolean) : [];
  if (raw.length === 0) return [];

  // 20261117-隐藏级联：旧实现只丢弃隐藏节点本身 —— 平铺数据里它的子节点会因 parentId 找不到
  // 父级而被当成根节点提升到顶层，嵌套数据里隐藏节点下的 children 更是完全没过滤。
  // 两种结构都改为「父级隐藏 → 整棵子树丢弃」，保证菜单管理里取消勾选后所有使用菜单的地方都不再出现。
  const hasNested = raw.some(n => Array.isArray(n?.children) && (n?.children?.length ?? 0) > 0);
  let tree: MenuItem[];
  if (hasNested) {
    // 嵌套结构：递归过滤，命中隐藏节点时连同其全部下级一起丢弃
    const filterNested = (list: MenuItem[]): MenuItem[] => {
      const result: MenuItem[] = [];
      list.forEach(n => {
        if (!isNodeVisible(n)) return;
        const children = Array.isArray(n.children) ? filterNested(n.children.filter(Boolean)) : [];
        result.push({ ...n, children: children.length > 0 ? children : undefined });
      });
      return result;
    };
    tree = filterNested(raw);
  } else {
    // 平铺结构：先剔除「自身或任一祖先隐藏」的节点，再按 parentId 拼树
    const sortOf = (n: MenuItem) => Number(n?.sort ?? n?.sortOrder ?? 0);
    const allById = new Map<string, MenuItem>();
    raw.forEach(n => {
      const id = nodeIdOf(n);
      if (id) allById.set(id, n);
    });

    // 沿 parentId 向上逐级判定；seen 防止脏数据造成父子成环时死循环
    const effectivelyVisible = (node: MenuItem): boolean => {
      let cur: MenuItem | undefined = node;
      const seen = new Set<string>();
      while (cur) {
        if (!isNodeVisible(cur)) return false;
        const pid = nodeParentIdOf(cur);
        if (pid === '0' || pid === '1' || seen.has(pid)) return true;
        seen.add(pid);
        cur = allById.get(pid);
      }
      return true;
    };
    const visible = raw.filter(effectivelyVisible);

    const byId = new Map<string, MenuItem>();
    const childrenMap = new Map<string, MenuItem[]>();

    visible.forEach(n => {
      const id = nodeIdOf(n);
      if (!id) return;
      byId.set(id, n);
      const parentId = nodeParentIdOf(n);
      const bucket = childrenMap.get(parentId) || [];
      bucket.push(n);
      childrenMap.set(parentId, bucket);
    });

    // 识别根：parentId=0/1/不存在；并按 sort 升序
    const rootNodes = visible
      .filter(n => {
        const p = nodeParentIdOf(n);
        if (p === '0' || p === '1') return true;
        return !byId.has(p);
      })
      .sort((a, b) => sortOf(a) - sortOf(b));

    const visited = new Set<string>();
    const buildByParent = (pid: string): MenuItem[] => {
      const bucket = (childrenMap.get(pid) || []).slice().sort((a, b) => sortOf(a) - sortOf(b));
      return bucket.map(n => {
        const id = nodeIdOf(n);
        visited.add(id);
        const children = buildByParent(id);
        return { ...n, children: children.length > 0 ? children : undefined };
      });
    };

    const roots = rootNodes.map(n => {
      const id = nodeIdOf(n);
      visited.add(id);
      const children = buildByParent(id);
      return { ...n, children: children.length > 0 ? children : undefined };
    });
    // 兜底：未挂载的孤儿节点作为顶层（祖先链上若有隐藏节点，已在上面的 effectivelyVisible 中被剔除）
    const orphans = visible
      .filter(n => !visited.has(nodeIdOf(n)))
      .sort((a, b) => sortOf(a) - sortOf(b))
      .map(n => ({ ...n, children: undefined }));

    tree = [...roots, ...orphans];
  }

  // 二次遍历：嵌套 vs 平铺都按 buildRecurse 统一处理
  const buildRecurse = (node: MenuItem): AppMenuOption => {
    const idRaw = String(node?.id ?? node?.menuId ?? node?.menuNodeId ?? '');
    const name = String(node?.name ?? node?.title ?? '');
    const routeName = getNodeRouteName(node);
    const routePath = getNodeRoutePath(node);
    const key = routeName || idRaw || name;
    const children = (node.children && node.children.length > 0 ? node.children : []).map(buildRecurse).filter(Boolean);
    const result: AppMenuOption = {
      key,
      label: name || key,
      i18nKey: null,
      children: children.length > 0 ? children : undefined,
      _node: node
    };
    if (routeName) result.routeName = routeName;
    if (routePath) result.routePath = routePath;
    const icon = resolveMenuIcon(node);
    if (icon) result.icon = icon;
    return result;
  };

  return tree.filter(Boolean).map(buildRecurse);
}

/** 按 key 在 AppMenuOption 树中查找对应节点（含 _node 原始数据） */
export function findOptionByKey(options: AppMenuOption[], key: string): AppMenuOption | undefined {
  if (!key) return undefined;
  for (const opt of options) {
    if (opt.key === key) return opt;
    if (opt.children && opt.children.length > 0) {
      const found = findOptionByKey(opt.children, key);
      if (found) return found;
    }
  }
  return undefined;
}
