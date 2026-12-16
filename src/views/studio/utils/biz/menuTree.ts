/**
 * 20261006-chenweihua
 * studio 菜单树构建工具（布局容器 / 菜单组件共用）
 * 职责：后端 getMenuByMenuType 响应 → 归一化树（过滤隐藏项、parentId 建树、排序）
 */

/** 归一化菜单节点（studio 内部结构） */
export interface StudioMenuNode {
  id: string;
  name: string;
  /** 可渲染图标：URL / 上传路径 / FontAwesome class；空串表示无 */
  icon?: string;
  /** 点击打开的地址 */
  url?: string;
  children?: StudioMenuNode[];
}

/** 图标渲染类型 */
export type MenuIconType = 'img' | 'cls' | 'none';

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

function resolveIcon(node: Record<string, unknown>): string {
  // structure=0（模块分组）不显示图标
  const structure = (node as any).structure;
  if (structure === 0 || structure === '0') return '';
  const cand = String(
    (node as any).structureValue ?? node.icon ?? (node as any).iconPath ?? (node as any).appIcon ?? ''
  ).trim();
  if (!cand) return '';
  if (BROKEN_ICONS.has(cand.replace(/\s+/g, '').toLowerCase())) return '';
  return cand;
}

function resolveUrl(node: Record<string, unknown>): string {
  return String((node as any).href ?? node.url ?? (node as any).urlCorresponding ?? '').trim();
}

/** 判断图标渲染类型 */
export function iconTypeOf(icon?: string): MenuIconType {
  const s = (icon || '').trim();
  if (!s) return 'none';
  // 协议 / 上传路径 / 图片后缀 → 图片；其余视为字体图标 class
  if (
    /^(https?:|data:|blob:)/i.test(s) ||
    /\/(upload|userfiles)\//i.test(s) ||
    /\.(png|jpe?g|gif|svg|webp|ico)(\?|#|$)/i.test(s)
  ) {
    return 'img';
  }
  return 'cls';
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
    const node: StudioMenuNode = {
      id: idOf(n),
      name: nameOf(n),
      icon: resolveIcon(n),
      url: resolveUrl(n)
    };
    if (children.length) node.children = children;
    return node;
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
          const node: StudioMenuNode = {
            id: idOf(n),
            name: nameOf(n),
            icon: resolveIcon(n),
            url: resolveUrl(n)
          };
          if (children.length) node.children = children;
          return node;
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
        const children = build(id);
        const node: StudioMenuNode = {
          id,
          name: nameOf(n),
          icon: resolveIcon(n),
          url: resolveUrl(n)
        };
        if (children.length) node.children = children;
        return node;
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
      const children = build(id);
      const node: StudioMenuNode = {
        id,
        name: nameOf(n),
        icon: resolveIcon(n),
        url: resolveUrl(n)
      };
      if (children.length) node.children = children;
      return node;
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
