/**
 * 2026-09-15 chenweihua：预览场景扁平滑层（BC + 装饰同一顺序，零 Canvas）
 * 保证 objects 数组叠层与编辑器一致，避免 Primitive 层与 BC 层互相盖死
 */
import { WorkSpaceCommonType } from '@/views/design/configs/canvas';
import { buildOneOverlayFromSerialized, resolvePageLayoutFromObjects } from './buildOverlayFromData';
import {
  type DomPrimitiveItem,
  buildPrimitivesFromTemplateObjects,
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

  // 先批量建 primitive，用 id/顺序对齐
  const primItems = buildPrimitivesFromTemplateObjects(list, workSpaceLeft, workSpaceTop);
  const primBySourceIndex = new Map<number, DomPrimitiveItem>();
  // buildPrimitives 按可见装饰顺序生成；再扫一遍用相同规则对齐 index
  let primCursor = 0;
  for (let i = 0; i < list.length; i++) {
    const raw = list[i];
    if (!raw || raw.visible === false) continue;
    if (raw.id && WorkSpaceCommonType.includes(raw.id)) continue;
    if (isBusinessContainer(raw.type, raw.name)) continue;
    const item = primItems[primCursor];
    if (item) {
      item.style = { ...item.style, zIndex: String(i + 1) };
      primBySourceIndex.set(i, item);
      primCursor++;
    }
  }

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

    const item = primBySourceIndex.get(i);
    if (item) {
      nodes.push({
        key: `prim_${item.id}_${i}`,
        order: i,
        kind: 'prim',
        item
      });
    }
  }

  return {
    nodes,
    layout,
    unsupportedTypes,
    bcCount: nodes.filter(n => n.kind === 'bc').length,
    primCount: nodes.filter(n => n.kind === 'prim').length
  };
}
