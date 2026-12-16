/**
 * 20261006-chenweihua
 * studio 菜单树构建工具（布局容器 / 菜单组件共用）
 * 职责：后端 getMenuByMenuType 响应 → 归一化树（过滤隐藏项、parentId 建树、排序）
 */
// 20261216-chenweihua：构建期扫出的全部本地雪碧图 id，用来判定「裸图标名有没有对应的本地 SVG」。
// 与 custom/svg-icon.vue 用同一个模块、同一张表，保证 Studio 里的图标口径和 OA 原生侧栏一致。
import localSvgIconIds from 'virtual:svg-icons-names';

/** 归一化菜单节点（studio 内部结构） */
export interface StudioMenuNode {
  id: string;
  name: string;
  /** 图标原串：图片地址 / iconify://xxx / library://xxx / 裸 iconify 名 / RuoYi 裸名；空串表示无 */
  icon?: string;
  /**
   * 命中的本地雪碧图名（如 menu-chart）。
   * 非空时优先渲染 SvgIcon 并忽略 icon —— 因为 icon 那种裸名 Iconify 解析不出来，
   * 只有 src/assets/svg-icon 下的同名 SVG 能画出来（后端 sys_menu.icon 存的就是这类名字）。
   */
  iconLocal?: string;
  /** 点击打开的地址 */
  url?: string;
  children?: StudioMenuNode[];
}

/**
 * 图标渲染类型（只描述「交给 SmartIcon 的那一类」）。
 * 20261216-chenweihua：去掉 'cls'（字体图标 class）分支 —— 全站没有引入 Font Awesome，
 * 原先落到 'cls' 的图标会被渲染成 <i class="fa fa-xxx">，字符不存在但 18px 的框和右外边距照占，
 * 正是「图标不显示还留空槽」的来源。剩下两种形态都交给 SmartIcon 渲染。
 * 本地雪碧图不在这里，它要渲染成 SvgIcon，见 StudioMenuNode.iconLocal / hasMenuIcon。
 */
export type MenuIconType = 'img' | 'iconify' | 'none';

function idOf(node: Record<string, unknown>): string {
  return String((node as any).idStr ?? node.id ?? node.menuId ?? '');
}

function parentOf(node: Record<string, unknown>): string {
  const raw = (node as any).parentId ?? (node as any).parent?.id ?? null;
  return raw === null || raw === undefined || raw === '' ? '0' : String(raw);
}

/**
 * 显示名取值口径。
 * 20261216-chenweihua：/fe/sys/menu/getMenuByMenuType 返回的是后端 `SELECT *` 的原始行，
 * 名称列可能是驼峰 name / menuName，也可能是数据库列名 menu_name。
 * 原先四处建树路径都硬读 `n.name`，命中不到就是空串 ——
 * 画布表现为「节点在、图标在、就是看不到文字」，且不会有任何报错。
 * 与 service/api/system/menu-admin.ts 的 normalizeMenuRow（menuName → menu_name → name）保持一致。
 */
function nameOf(node: Record<string, unknown>): string {
  const n = node as any;
  return String(n.name ?? n.menuName ?? n.menu_name ?? n.title ?? '').trim();
}

function isVisible(node: Record<string, unknown>): boolean {
  // 20261117：兼容原始列名 is_show（与 defaultMenu.ts 的隐藏判定口径保持一致）
  const v = (node as any).isShow ?? (node as any).is_show;
  if (v === undefined || v === null || v === '') return true;
  return String(v) === '1' || Number(v) === 1;
}

/** 无意义 / 易破图的图标值 */
const BROKEN_ICONS = new Set(['null', 'undefined', 'none', 'empty', '#', '-', '0']);

/** 带前缀的图标值：前缀后必须还有内容，否则等于没配 */
const ICON_PREFIXES = ['iconify://', 'library://'];

/**
 * 取第一个非空候选值（空串、纯空白都算「没配」）。
 * 20261216-chenweihua：不能用 `a ?? b` —— 原始行的列一定存在，没赋值时是空串而不是 null/undefined，
 * 空串会被 ?? 当成有效值直接短路掉后面的候选。
 */
function firstStr(...vals: unknown[]): string {
  for (const v of vals) {
    if (v === undefined || v === null) continue;
    const s = String(v).trim();
    if (s) return s;
  }
  return '';
}

/** 图标值归一化：过滤 '#'/'null' 之类脏值，以及 'iconify://' 后面没有图标名的空壳 */
function normalizeIcon(raw: string): string {
  if (!raw) return '';
  if (BROKEN_ICONS.has(raw.replace(/\s+/g, '').toLowerCase())) return '';
  const prefix = ICON_PREFIXES.find(p => raw.startsWith(p));
  return prefix && !raw.slice(prefix.length).trim() ? '' : raw;
}

/** 构建期扫出的全部本地雪碧图 id（形如 icon-local-menu-chart / icon-local-chart） */
const LOCAL_SPRITE_IDS = new Set(localSvgIconIds);

/** MenuIconUploader「本地图标」的落库前缀：local-icon-chart 实际对应雪碧图里的 menu-chart */
const LOCAL_ICON_PREFIX = 'local-icon-';

/**
 * 图标值 → 命中的本地雪碧图名；查不到返回空串。
 *
 * 20261216-chenweihua：后端 sys_menu.icon 存的是 RuoYi 时代的裸名（chart、tree-table、logininfor…），
 * 不含 Iconify 的「集合:图标」前缀，SmartIcon/Iconify 一律解析不出来。OA 原生侧栏之所以有图标，
 * 是 custom/svg-icon.vue 拿 virtual:svg-icons-names 兜底查了本地雪碧图（src/assets/svg-icon/menu
 * 下按同一套裸名备好了 SVG）。Studio 不查这张表，表现就是「原生菜单图标齐全、组件里一个都不出」。
 *
 * 候选顺序与那个组件保持一致：先 menu 子目录，再根目录。
 * 查不到时必须返回空串而不是渲染 SvgIcon 的 no-icon 兜底图 —— 那是一张有形状的灰图，
 * 违背「显示不出来就彻底不显示、不占位置」。
 */
export function localIconOf(icon?: string): string {
  const raw = normalizeIcon((icon || '').trim());
  if (!raw) return '';
  const bare = raw.startsWith(LOCAL_ICON_PREFIX) ? raw.slice(LOCAL_ICON_PREFIX.length) : raw;
  if (!bare) return '';
  const { VITE_ICON_LOCAL_PREFIX: prefix } = import.meta.env;
  for (const suffix of [`menu-${bare}`, bare]) {
    if (LOCAL_SPRITE_IDS.has(`${prefix}-${suffix}`)) return suffix;
  }
  return '';
}

/**
 * 图标取值口径。
 * 20261216-chenweihua 重写，对齐 OA 原生侧栏 _common/menu-admin/defaultMenu.ts 的 resolveMenuIcon。
 * 后端 /fe/sys/menu/getMenuByMenuType 返回 SELECT * 原始行，图标有两个互斥来源，且两列都可能存在但为空串：
 *   - structure=1（图片）/ 2（图文）：图标写在 structureValue；
 *   - structure=0（文字）/ 未设置：图标写在 icon。
 * 旧实现有两处致命偏差，合起来就是「原生菜单图标齐全、菜单组件一个都不显示且不留占位」：
 *   1. `structureValue ?? icon ?? …` 用空值合并取第一个候选 —— structure_value 列空串时整条链
 *      被 '' 截断，icon 里配了图标也永远读不到；
 *   2. structure=0 直接 return '' —— 而「文字」结构恰恰是绝大多数在 icon 上配了图标的节点。
 * 现在改为：图片/图文结构优先取 structureValue，其余一律回落 icon（再往后兼容 iconPath / appIcon）。
 */
function resolveIcon(node: Record<string, unknown>): string {
  const n = node as any;
  const structure = Number(n.structure ?? -1);
  const structureValue = normalizeIcon(firstStr(n.structureValue, n.structure_value));
  if ((structure === 1 || structure === 2) && structureValue) return structureValue;
  return normalizeIcon(firstStr(n.icon, n.iconPath, n.icon_path, n.appIcon, n.app_icon));
}

function resolveUrl(node: Record<string, unknown>): string {
  return String((node as any).href ?? node.url ?? (node as any).urlCorresponding ?? '').trim();
}

/**
 * 原始行 + 已建好的 children → 归一化节点。
 * 20261216-chenweihua：建树的 4 条路径（嵌套 / 平铺建树 / 孤儿节点）原先各自手写字面量，
 * 图标口径加在这里就要复制 4 遍 —— 收敛成这一个出口，图标（原串 + 本地雪碧图名）在此一次解析完，
 * 渲染层只管按 iconLocal 选组件，不再重复判定格式。
 */
function makeNode(id: string, raw: Record<string, unknown>, children: StudioMenuNode[]): StudioMenuNode {
  const icon = resolveIcon(raw);
  const node: StudioMenuNode = { id, name: nameOf(raw), icon, url: resolveUrl(raw) };
  const local = localIconOf(icon);
  if (local) node.iconLocal = local;
  if (children.length) node.children = children;
  return node;
}

/**
 * 裸 iconify 图标名（形如 mdi:home）。
 * 与 SmartIcon 的兼容判定保持同一严格口径：整串不含 '/'、'.'，因此 /upload/a.png、
 * https://… 这类图片地址不会被误判成图标名。
 */
const BARE_ICONIFY_RE = /^[a-z][a-z0-9-]*:[a-z0-9][a-z0-9-]*$/;

/** 节点是否有可渲染的图标：本地雪碧图命中，或 SmartIcon 能解析出图片/iconify；false = 整节不渲染、不留占位 */
export function hasMenuIcon(node: StudioMenuNode): boolean {
  return Boolean(node.iconLocal) || iconTypeOf(node.icon) !== 'none';
}

/** 判断图标渲染类型（无可用图标一律 'none'，交调用方整节不渲染、不留占位） */
function iconTypeOf(icon?: string): MenuIconType {
  const s = normalizeIcon((icon || '').trim());
  if (!s) return 'none';
  // 带前缀的两种形态先短路，避免被后面的图片规则误判
  if (s.startsWith('iconify://')) return 'iconify';
  if (s.startsWith('library://')) return 'img';
  if (
    /^(https?:|data:|blob:)/i.test(s) ||
    /\/(upload|userfiles|filemanager)\//i.test(s) ||
    /\.(png|jpe?g|gif|svg|webp|ico)(\?|#|$)/i.test(s)
  ) {
    return 'img';
  }
  return BARE_ICONIFY_RE.test(s) ? 'iconify' : 'none';
}

/** 从 getMenuByMenuType 响应提取节点数组（兼容数组 / { menuList } / { data: { menuList } }） */
export function extractMenuList(payload: unknown): Record<string, unknown>[] {
  if (!payload) return [];
  if (Array.isArray(payload)) return payload as Record<string, unknown>[];
  const p = payload as any;
  if (Array.isArray(p.menuList)) return p.menuList;
  if (Array.isArray(p.data?.menuList)) return p.data.menuList;
  if (Array.isArray(p.data)) return p.data;
  return [];
}

/** 节点数组 → 归一化树（已嵌套原样过滤；平铺按 parentId 建树+排序） */
export function buildMenuTree(nodes: Record<string, unknown>[]): StudioMenuNode[] {
  const raw = (Array.isArray(nodes) ? nodes : []).filter(Boolean);
  if (!raw.length) return [];

  const sortOf = (n: Record<string, unknown>) => Number(n.sort ?? (n as any).sortOrder ?? 0);
  const toNode = (n: Record<string, unknown>): StudioMenuNode => {
    const children = Array.isArray(n.children) && n.children.length ? n.children.map(toNode).filter(c => c.id) : [];
    return makeNode(idOf(n), n, children);
  };

  // 已嵌套：递归过滤 + 排序。
  // 20261117-隐藏级联：本级隐藏时整棵子树丢弃，保证父级取消「是否显示」后其全部下级都不出现。
  if (raw.some(n => Array.isArray(n.children) && n.children.length)) {
    const buildNested = (list: Record<string, unknown>[]): StudioMenuNode[] =>
      list
        .filter(isVisible)
        .slice()
        .sort((a, b) => sortOf(a) - sortOf(b))
        .map(n => {
          const children = Array.isArray(n.children) ? buildNested(n.children as Record<string, unknown>[]) : [];
          return makeNode(idOf(n), n, children);
        })
        .filter(n => Boolean(n.id));
    return buildNested(raw);
  }

  // 平铺：先剔除「自身或任一祖先隐藏」的节点，再按 parentId 建树。
  // 旧实现只丢弃隐藏节点本身，其子节点会因父级缺失被提升为根节点，等于"隐藏父级"没生效。
  const allById = new Map<string, Record<string, unknown>>();
  raw.forEach(n => {
    const id = idOf(n);
    if (id) allById.set(id, n);
  });
  // 沿 parentId 向上逐级判定；seen 防止脏数据造成父子成环时死循环
  const effectivelyVisible = (node: Record<string, unknown>): boolean => {
    let cur: Record<string, unknown> | undefined = node;
    const seen = new Set<string>();
    while (cur) {
      if (!isVisible(cur)) return false;
      const pid = parentOf(cur);
      if (pid === '0' || pid === '1' || seen.has(pid)) return true;
      seen.add(pid);
      cur = allById.get(pid);
    }
    return true;
  };
  const visible = raw.filter(effectivelyVisible);

  // 平铺：按 parentId 建树
  const byId = new Map<string, Record<string, unknown>>();
  const byParent = new Map<string, Record<string, unknown>[]>();
  visible.forEach(n => {
    const id = idOf(n);
    if (!id) return;
    byId.set(id, n);
    const pid = parentOf(n);
    const bucket = byParent.get(pid) || [];
    bucket.push(n);
    byParent.set(pid, bucket);
  });

  const visited = new Set<string>();
  const build = (pid: string): StudioMenuNode[] =>
    (byParent.get(pid) || [])
      .slice()
      .sort((a, b) => sortOf(a) - sortOf(b))
      .map(n => {
        const id = idOf(n);
        visited.add(id);
        return makeNode(id, n, build(id));
      });

  const roots = visible
    .filter(n => {
      const p = parentOf(n);
      if (p === '0' || p === '1') return true;
      return !byId.has(p);
    })
    .slice()
    .sort((a, b) => sortOf(a) - sortOf(b))
    .map(n => {
      const id = idOf(n);
      visited.add(id);
      return makeNode(id, n, build(id));
    })
    .filter(n => n.id);

  const orphans = visible
    .filter(n => !visited.has(idOf(n)))
    .slice()
    .sort((a, b) => sortOf(a) - sortOf(b))
    .map(toNode)
    .filter(n => n.id);

  return [...roots, ...orphans];
}

/** 第一个可打开 URL 的叶子节点 */
export function firstLeaf(nodes: StudioMenuNode[]): StudioMenuNode | null {
  for (const n of nodes) {
    const leaf = n.children?.length ? firstLeaf(n.children) : null;
    if (leaf) return leaf;
    if (n.url) return n;
  }
  return null;
}

/** 目标 id 的祖先链（含自身，根在前），用于默认选中后的展开路径 */
export function pathToId(nodes: StudioMenuNode[], id: string): string[] {
  for (const n of nodes) {
    if (n.id === id) return [n.id];
    if (n.children?.length) {
      const p = pathToId(n.children, id);
      if (p.length) return [n.id, ...p];
    }
  }
  return [];
}
