/**
 * 20261214-chenweihua
 * 单页素材组件数量上限的判定。
 *
 * 依赖：types/schema.ts、core/constants.ts
 * 被依赖：stores/document.ts（addComponent / addComponents 统一收口）
 * 约束：
 *   1. 纯函数，不读 store、不碰 DOM —— 判定必须能在单测里直接驱动；
 *   2. 只拦「新增」：本模块不参与撤销重做、版本恢复与协同写入，那些路径不该被上限卡住；
 *   3. 批量一律整批判定（超限就整批拒绝），不做「能加多少加多少」——
 *      半截结果比直接拒绝更难收拾（撤销栈里会留下一条说不清的历史）。
 */

import type { ComponentSchema, ComponentType } from '../types/schema';
import { MAX_MATERIAL_NODES_PER_PAGE } from './constants';

/**
 * 不占额度的节点类型。
 *
 * 这些节点是结构或辅助性的：连线与画笔是标注轨迹，画框/画板与分组是容器，
 * vector 是参数化图形转曲后的结果（本来就不是可直接创建的素材），评论贴是评审标注。
 * 它们数量多且与「页面放了多少组件」无关，计进去会让上限失去意义。
 */
const NON_MATERIAL_TYPES: ReadonlySet<ComponentType> = new Set<ComponentType>([
  'connector',
  'pen',
  'frame',
  'frameBoard',
  'group',
  'vector',
  'comment'
]);

/** 该节点是否占用素材组件额度 */
export function isMaterialNode(node: Pick<ComponentSchema, 'type'>): boolean {
  return !NON_MATERIAL_TYPES.has(node.type);
}

/** 已占用的额度（只看类型，不看隐藏/锁定/父子 —— 它们仍然存在于页面上） */
export function countMaterialNodes(nodes: readonly Pick<ComponentSchema, 'type'>[]): number {
  let count = 0;
  for (const node of nodes) {
    if (isMaterialNode(node)) count += 1;
  }
  return count;
}

/**
 * 把这批节点加进当前页是否不超限。
 *
 * 整批判定：existing + incoming 一起算，超了就整批拒绝。
 * 这批节点一个额度都不占（全是连线 / 画框之类）时永远放行 ——
 * 不占额度的东西不该被上限卡住，存量超限的页面也仍然能补连线、画框。
 */
export function canAddMaterialNodes(
  existing: readonly Pick<ComponentSchema, 'type'>[],
  incoming: readonly Pick<ComponentSchema, 'type'>[]
): boolean {
  const needed = countMaterialNodes(incoming);
  if (needed === 0) return true;
  return countMaterialNodes(existing) + needed <= MAX_MATERIAL_NODES_PER_PAGE;
}

/** 还剩几个名额（存量超限时为 0，不给负数） */
export function remainingMaterialSlots(existing: readonly Pick<ComponentSchema, 'type'>[]): number {
  return Math.max(0, MAX_MATERIAL_NODES_PER_PAGE - countMaterialNodes(existing));
}

/** 超限提示文案（store 与面板共用，避免两处各写一份） */
export function materialLimitMessage(): string {
  return `当前页面素材组件已达上限 ${MAX_MATERIAL_NODES_PER_PAGE} 个，请先删除部分组件`;
}
