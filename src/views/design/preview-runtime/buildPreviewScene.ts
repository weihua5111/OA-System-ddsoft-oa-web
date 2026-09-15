/**
 * 2026-09-15 chenweihua：预览场景扁平滑层（BC + 装饰同一顺序，零 Canvas）
 * Group 展开为多条 Primitive，仍挂在同一 objects 序位的 zIndex
 */
import { WorkSpaceCommonType } from '@/views/design/configs/canvas';
import { buildOneOverlayFromSerialized, resolvePageLayoutFromObjects } from './buildOverlayFromData';
import {
  type DomPrimitiveItem,
  buildPrimitivesFromOneObject,
  listUnsupportedDecorativeTypes
} from './buildPrimitivesFromData';

export type PreviewSceneNode =
  | { key: string; order: number; kind: 'bc'; overlay: Record<string, any> }
  | { key: string; order: number; kind: 'prim'; item: DomPrimitiveItem };

function isBusinessContainer(type: unknown, name?: unknown): boolean {
  const t = String(type || '').toLowerCase();
  if (t === 'businesscontainer') return true;
  return String(name || '') === 'BusinessContainer';
}

/**
 * 按 objects 原始顺序构建预览节点；工作区跳过；visible:false 跳过
 */
export function buildPreviewSceneNodes(objects: any[] | undefined): {
  nodes: PreviewSceneNode[];
  layout: ReturnType<typeof resolvePageLayoutFromObjects>;
  unsupportedTypes: string[];
  bcCount: number;
  primCount: number;
} {
  const list = Array.isArray(objects) ? objects : [];
  const layout = resolvePageLayoutFromObjects(list);
  const { workSpaceLeft, workSpaceTop } = layout;
  const unsupportedTypes = listUnsupportedDecorativeTypes(list);

  const nodes: PreviewSceneNode[] = [];
  let bcIndex = 0;

  for (let i = 0; i < list.length; i++) {
    const raw = list[i];
    if (!raw || raw.visible === false) continue;
    if (raw.id && WorkSpaceCommonType.includes(raw.id)) continue;

    if (isBusinessContainer(raw.type, raw.name)) {
      bcIndex++;
      const overlay = buildOneOverlayFromSerialized(raw, `bc_index_${bcIndex}`, workSpaceLeft, workSpaceTop);
      if (overlay) {
        overlay.style = { ...overlay.style, zIndex: String(i + 1) };
        nodes.push({
          key: `bc_${overlay.id}`,
          order: i,
          kind: 'bc',
          overlay
        });
      }
      continue;
    }

    // 装饰（含 Group 展开）
    const prims = buildPrimitivesFromOneObject(raw, workSpaceLeft, workSpaceTop, i);
    prims.forEach((item, j) => {
      item.style = { ...item.style, zIndex: String(i + 1) };
      item.zIndex = i + 1;
      nodes.push({
        key: `prim_${item.id}_${i}_${j}`,
        order: i,
        kind: 'prim',
        item
      });
    });
  }

  return {
    nodes,
    layout,
    unsupportedTypes,
    bcCount: nodes.filter(n => n.kind === 'bc').length,
    primCount: nodes.filter(n => n.kind === 'prim').length
  };
}
