/**
 * 20260914-chenweihua-设计编辑器菜单：与 menu-admin 同源解析
 * 兼容 { menuList } 平铺 / 嵌套 children，过滤隐藏项
 */
import type { MenuItem as AdminMenuItem } from '@/service/api/system/menu-admin';

function idOf(node: AdminMenuItem): string {
  return String((node as any).idStr || node.id || (node as any).menuId || '');
}

function parentOf(node: AdminMenuItem): string {
  const raw = (node as any).parentId ?? (node as any).parent?.id ?? null;
  return raw == null || raw === '' ? '0' : String(raw);
}

function isVisible(node: AdminMenuItem): boolean {
  const v = node.isShow as any;
  if (v === undefined || v === null || v === '') return true;
  return String(v) === '1' || Number(v) === 1;
}

/** 从 fetchGetMenuByMenuType 响应取出节点数组 */
export function extractAdminMenuList(payload: unknown): AdminMenuItem[] {
  if (!payload) return [];
  if (Array.isArray(payload)) return payload;
  const p = payload as any;
  if (Array.isArray(p.menuList)) return p.menuList;
  if (Array.isArray(p.data?.menuList)) return p.data.menuList;
  if (Array.isArray(p.data)) return p.data;
  return [];
}

/** 平铺按 parentId 拼树；已嵌套则原样过滤可见项 */
export function buildAdminMenuTree(nodes: AdminMenuItem[]): AdminMenuItem[] {
  const raw = (Array.isArray(nodes) ? nodes : []).filter(Boolean).filter(isVisible);
  if (!raw.length) return [];

  const hasNested = raw.some(n => Array.isArray(n.children) && (n.children?.length || 0) > 0);
  const sortOf = (n: AdminMenuItem) => Number((n as any).sort ?? (n as any).sortOrder ?? 0);

  if (hasNested) {
    const walk = (list: AdminMenuItem[]): AdminMenuItem[] =>
      list
        .filter(isVisible)
        .sort((a, b) => sortOf(a) - sortOf(b))
        .map(n => ({
          ...n,
          children: n.children?.length ? walk(n.children) : undefined
        }));
    return walk(raw);
  }

  const byId = new Map<string, AdminMenuItem>();
  const childrenMap = new Map<string, AdminMenuItem[]>();
  raw.forEach(n => {
    const id = idOf(n);
    if (!id) return;
    byId.set(id, n);
    const pid = parentOf(n);
    const bucket = childrenMap.get(pid) || [];
    bucket.push(n);
    childrenMap.set(pid, bucket);
  });

  const visited = new Set<string>();
  const buildByParent = (pid: string): AdminMenuItem[] => {
    const bucket = (childrenMap.get(pid) || []).slice().sort((a, b) => sortOf(a) - sortOf(b));
    return bucket.map(n => {
      const id = idOf(n);
      visited.add(id);
      const children = buildByParent(id);
      return { ...n, children: children.length ? children : undefined };
    });
  };

  const roots = raw
    .filter(n => {
      const p = parentOf(n);
      if (p === '0' || p === '1') return true;
      return !byId.has(p);
    })
    .sort((a, b) => sortOf(a) - sortOf(b))
    .map(n => {
      const id = idOf(n);
      visited.add(id);
      const children = buildByParent(id);
      return { ...n, children: children.length ? children : undefined };
    });

  const orphans = raw
    .filter(n => !visited.has(idOf(n)))
    .sort((a, b) => sortOf(a) - sortOf(b))
    .map(n => ({ ...n, children: undefined }));

  return [...roots, ...orphans];
}
