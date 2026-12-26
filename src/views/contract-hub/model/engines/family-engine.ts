/**
 * 合同族谱引擎 —— 主协议 → 补充协议 → 附件 的版本血缘与变更累计
 *
 * 依赖：无（纯逻辑）
 * 被依赖：详情文档分区、变更与结算分区
 * 约束：族谱用 parentId 串联；每次补充协议都是"重新抽取义务"的触发点，
 *       本引擎提供变更累计金额与版本链，供义务引擎刷新基线。
 *       DocuSign/Workday 的 agreement hierarchy 均采用此模型。
 */

export type FamilyRelation = 'master' | 'supplement' | 'sow' | 'annex';

export interface FamilyMember {
  id: string;
  contractNo: string;
  name: string;
  relation: FamilyRelation;
  parentId: string | null;
  version: number;
  effectiveDate: string;
  amountDelta: number;
}

export interface FamilyNode extends FamilyMember {
  children: FamilyNode[];
}

export const RELATION_LABEL: Record<FamilyRelation, string> = {
  master: '主协议',
  supplement: '补充协议',
  sow: '工作说明书',
  annex: '附件'
};

/** 由扁平列表构建树；孤儿节点（parentId 不存在）自动挂到根，避免丢数据 */
export function buildFamilyTree(members: FamilyMember[]): FamilyNode[] {
  const nodes = new Map<string, FamilyNode>();
  members.forEach(m => nodes.set(m.id, { ...m, children: [] }));

  const roots: FamilyNode[] = [];
  members.forEach(m => {
    const node = nodes.get(m.id);
    if (!node) return;
    const parent = m.parentId ? nodes.get(m.parentId) : null;
    if (parent) parent.children.push(node);
    else roots.push(node);
  });

  const sortByVersion = (list: FamilyNode[]): void => {
    list.sort((a, b) => a.version - b.version);
    list.forEach(n => sortByVersion(n.children));
  };
  sortByVersion(roots);
  return roots;
}

/** 变更累计：从主协议起，含所有补充协议/SOW 的金额变动合计 */
export function cumulativeDelta(members: FamilyMember[]): number {
  return members.filter(m => m.relation !== 'annex').reduce((sum, m) => sum + m.amountDelta, 0);
}

/** 版本链：返回从根到指定成员的 id 路径，用于"当前版本基于哪一版" */
export function versionPath(members: FamilyMember[], memberId: string): string[] {
  const map = new Map(members.map(m => [m.id, m]));
  const path: string[] = [];
  let current = map.get(memberId);
  while (current) {
    path.unshift(current.id);
    current = current.parentId ? map.get(current.parentId) : undefined;
  }
  return path;
}
