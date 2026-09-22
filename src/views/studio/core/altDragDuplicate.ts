/**
 * Alt 拖动复制：按终位生成新节点深拷贝（文档 11 P1-T26-01）。
 * 自动布局流内 Alt 仍是「拖出」，不走本函数。
 *
 * 依赖：clipboard serialize/remap
 * 被依赖：CanvasDom 松手提交
 * 20260922-chenweihua
 */

import type { ComponentSchema } from '../types/schema';
import { remapClipboardNodes, serializeSelection } from './clipboard';

export interface AltDragMember {
  id: string;
  startLeft: number;
  startTop: number;
}

export interface AltDragPrimaryGeometry {
  left: number;
  top: number;
  width: number;
  height: number;
  angle: number;
}

/**
 * 源节点（store 起手位）→ 终位副本；顺序与 sources 一致。
 * 位移为 0 或无可复制源时返回 null。
 */
export function planAltDragDuplicates(
  sources: ComponentSchema[],
  members: AltDragMember[],
  primaryId: string,
  primary: AltDragPrimaryGeometry,
  dx: number,
  dy: number
): ComponentSchema[] | null {
  if (sources.length === 0) return null;
  if (dx === 0 && dy === 0) return null;
  const payload = serializeSelection(sources);
  if (!payload) return null;
  const remapped = remapClipboardNodes(payload.nodes);
  const byId = new Map(members.map(m => [m.id, m]));
  for (let i = 0; i < remapped.length; i += 1) {
    const src = sources[i];
    if (!src) continue;
    const member = byId.get(src.id);
    if (!member) continue;
    if (src.id === primaryId) {
      remapped[i].left = primary.left;
      remapped[i].top = primary.top;
      remapped[i].width = primary.width;
      remapped[i].height = primary.height;
      remapped[i].rotate = primary.angle;
    } else {
      remapped[i].left = member.startLeft + dx;
      remapped[i].top = member.startTop + dy;
    }
  }
  return remapped;
}
