/**
 * 2026-09-15 chenweihua：预览场景扁平滑层（BC + 装饰同一顺序，零 Canvas）
 * Group 展开为多条 Primitive，仍挂在同一 objects 序位的 zIndex
 * 2026-09-16 chenweihua：组内 BC 同步产出 Overlay（与编辑器 collectBusinessContainers 对齐）
 */
import { WorkSpaceCommonType } from '@/views/design/configs/canvas';
import { isPersistedGridLine } from '@/views/design/utils/gridLineFilter';
import { buildOneOverlayFromSerialized, resolvePageLayoutFromObjects } from './buildOverlayFromData';
import { type AffineMatrix, localAffineMatrix, multiplyAffine } from './computePrimitiveStyle';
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

function isGroupType(raw: any): boolean {
  const t = String(raw?.type || '').toLowerCase();
  return t === 'group' || t === 'activeselection';
}

const IDENTITY: AffineMatrix = [1, 0, 0, 1, 0, 0];

/**
 * 按 objects 原始顺序构建预览节点；工作区 / 参考线 / 网格跳过；visible:false 跳过
 * 组内 BC 一并挂 Overlay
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

  const pushBc = (raw: any, order: number, parentWorld: AffineMatrix) => {
    bcIndex++;
    const matrixArg = parentWorld === IDENTITY ? null : multiplyAffine(parentWorld, localAffineMatrix(raw));
    const overlay = buildOneOverlayFromSerialized(raw, `bc_index_${bcIndex}`, workSpaceLeft, workSpaceTop, matrixArg);
    if (!overlay) return;
    overlay.style = { ...overlay.style, zIndex: String(order + 1) };
    nodes.push({
      key: `bc_${overlay.id}_${bcIndex}`,
      order,
      kind: 'bc',
      overlay
    });
  };

  const walkGroupForBc = (raw: any, parentWorld: AffineMatrix, order: number) => {
    if (!raw || raw.visible === false) return;
    const selfLocal = localAffineMatrix(raw);
    const world = multiplyAffine(parentWorld, selfLocal);
    if (isBusinessContainer(raw.type, raw.name)) {
      pushBc(raw, order, parentWorld);
      return;
    }
    if (isGroupType(raw) && Array.isArray(raw.objects)) {
      for (const child of raw.objects) {
        walkGroupForBc(child, world, order);
      }
    }
  };

  for (let i = 0; i < list.length; i++) {
    const raw = list[i];
    if (!raw || raw.visible === false) continue;
    if (raw.id && WorkSpaceCommonType.includes(raw.id)) continue;
    if (String(raw.type || '').toLowerCase() === 'referenceline') continue;
    if (isPersistedGridLine(raw)) continue;

    if (isBusinessContainer(raw.type, raw.name)) {
      pushBc(raw, i, IDENTITY);
      continue;
    }

    // 组：装饰 Primitive + 组内 BC Overlay
    if (isGroupType(raw)) {
      walkGroupForBc(raw, IDENTITY, i);
    }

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
