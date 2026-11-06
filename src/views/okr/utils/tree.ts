/**
 * OKR · 对齐树装配纯函数
 *
 * 20261106-chenweihua：后端 `GET /okr/goal/tree` 下发的是**平铺数组**，父子关系只在
 * `parentId` 上（顶层为 `'0'`，不是 null），`children` 字段根本不存在。
 * 旧代码把它当成「后端已装配好」直接渲染 children，于是对齐树永远只剩第一层。
 *
 * 装配时必须守住两条，否则界面会「静默少节点」——比报错更难排查：
 * 1. **悬空节点提升为根**：`listByCycle` 是按数据权限在内存里过滤的，
 *    子节点可见而父节点不可见是合法结果（跨部门借调就是这种形态）。
 *    此时若按「找不到父就丢弃」实现，那条目标在树上凭空消失，
 *    用户只会以为「这条目标没建好」。
 * 2. **脏数据里的环不能吞节点**：环上的节点彼此都「有父」，
 *    正常装配后没有任何根能引用到它们，整簇会从树上消失。
 *    装配完再走一遍可达性，把走不到的簇也提升为根。
 */
import type { OkrObjective } from '@/types/api/okr';

/** 后端约定的顶层父 id（`parent_id = 0`），不是 null/undefined */
export const TOP_PARENT_ID = '0';

/** 装配后的树节点：实体字段原样保留，只加 children */
export interface OkrObjectiveTreeNode extends OkrObjective {
  children: OkrObjectiveTreeNode[];
}

/** 同级排序：先 sort_order，再标题，保证每次渲染顺序稳定 */
function compareSiblings(a: OkrObjectiveTreeNode, b: OkrObjectiveTreeNode): number {
  if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
  return a.title.localeCompare(b.title, 'zh-CN');
}

/**
 * 按 parentId 把平铺目标列表装配成对齐树。
 *
 * 空数组返回空树；重复 id 只保留第一条（后端主键不会重复，出现即说明上层拼错了数据源）。
 */
export function buildObjectiveTree(list: OkrObjective[]): OkrObjectiveTreeNode[] {
  const nodes = new Map<string, OkrObjectiveTreeNode>();
  list.forEach(item => {
    if (!nodes.has(item.id)) nodes.set(item.id, { ...item, children: [] });
  });

  const roots: OkrObjectiveTreeNode[] = [];
  nodes.forEach(node => {
    const parentId = node.parentId || TOP_PARENT_ID;
    const parent = parentId === TOP_PARENT_ID ? undefined : nodes.get(parentId);
    // 顶层、父不存在的悬空节点，都在这里成为根
    if (!parent || parent === node) {
      roots.push(node);
      return;
    }
    parent.children.push(node);
  });

  // 环检测：从根走一遍，走不到的节点只能来自环，整簇提升为根而不是丢弃
  const reached = new Set<string>();
  const walk = (node: OkrObjectiveTreeNode): void => {
    if (reached.has(node.id)) return;
    reached.add(node.id);
    node.children.forEach(walk);
  };
  roots.forEach(walk);
  nodes.forEach(node => {
    if (reached.has(node.id)) return;
    // 必须真的把指向环内父级的那条边摘掉：只 push 进 roots 而旧边还在，
    // 这一支会被两个根同时引用，而且环没断——sortTree 的递归在 A→B→A 上无限展开直到栈溢出
    const parent = nodes.get(node.parentId || TOP_PARENT_ID);
    if (parent) {
      const index = parent.children.indexOf(node);
      if (index >= 0) parent.children.splice(index, 1);
    }
    walk(node);
    roots.push(node);
  });

  sortTree(roots);
  return roots;
}

/** 递归排序整棵树（装配是 Map 遍历，顺序不保证稳定） */
function sortTree(nodes: OkrObjectiveTreeNode[]): void {
  nodes.sort(compareSiblings);
  nodes.forEach(node => {
    if (node.children.length > 0) sortTree(node.children);
  });
}

/**
 * 该节点的全部后代 id（含自身）。
 *
 * 用于「修改对齐」时把候选父目标里的自己与自己的下级剔掉——
 * 后端 `updateParent` 也会拒绝成环，但下拉里给出一个必然报错的选项不是好体验。
 */
export function collectSubtreeIds(node: OkrObjectiveTreeNode): Set<string> {
  const ids = new Set<string>();
  const walk = (current: OkrObjectiveTreeNode): void => {
    ids.add(current.id);
    current.children.forEach(walk);
  };
  walk(node);
  return ids;
}
