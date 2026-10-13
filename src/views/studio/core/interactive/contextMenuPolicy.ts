/**
 * 预览态右键该不该吞掉浏览器默认菜单。
 *
 * 背景（真实故障）：预览页右键在任意位置都弹不出浏览器菜单 —— 复制/粘贴、
 * 另存为、翻译这些常规网页能力全没了。根因是画布的 onContextMenu 无条件
 * `event.preventDefault()`，那是编辑器要开自己的节点菜单才需要的，
 * 预览态被顺手一起继承了。
 *
 * 判据（不是「是否预览态」，而是「这个节点是否真配了右键动作」）：
 *   配了 contextMenu 事件 → 吞掉默认菜单，派发原型动作（否则用户会同时看到
 *     浏览器菜单和动作结果，两套菜单叠在一起）
 *   没配                   → 一律放行。用户是来看页面的，浏览器菜单是网页的
 *     基本能力，不该由「这个页面上恰好有个画布」决定。
 *
 * 空白处右键也放行：空白没有节点、也就没有可派发的动作，没有任何理由拦。
 *
 * @param node 命中节点；null 表示点在空白处
 * @returns true = 需要 preventDefault（走原型动作）；false = 放行浏览器菜单
 * 20261013-chenweihua
 */
import type { ComponentSchema } from '../../types/schema';
import { eventsForTrigger } from '../event/runtime';

export function shouldSwallowContextMenu(node: ComponentSchema | null | undefined): boolean {
  if (!node) return false;
  return eventsForTrigger(node, 'contextMenu').length > 0;
}
