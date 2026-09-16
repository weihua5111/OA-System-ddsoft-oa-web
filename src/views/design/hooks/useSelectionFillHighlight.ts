/**
 * 2026-09-15 chenweihua：形状选中时临时改 fill，取消选中恢复；不写进模板
 * 仅矩形/Path/圆/三角等有填充的装饰；业务容器不改 fill（内容在 Overlay）
 */
import type { FabricObject } from 'fabric';
import { WorkSpaceDrawType } from '@/views/design/configs/canvas';

const BACKUP_KEY = '__selFillBackup';
/** 选中高亮色（临时，取消即恢复） */
const SELECT_FILL = 'rgba(64, 158, 255, 0.55)';

const SHAPE_TYPES = new Set(['rect', 'path', 'circle', 'triangle', 'ellipse', 'polygon', 'polyline', 'line']);

function typeOf(obj: any): string {
  return String(obj?.type || '').toLowerCase();
}

function isShapeHighlightable(obj: any): boolean {
  if (!obj || obj.id === WorkSpaceDrawType) return false;
  const t = typeOf(obj);
  if (t === 'businesscontainer' || t === 'activeselection' || t === 'textbox' || t === 'i-text') {
    return false;
  }
  if (t === 'group') return false;
  if (SHAPE_TYPES.has(t)) return true;
  // name:rect 等
  const n = String(obj.name || '').toLowerCase();
  return n === 'rect' || n === 'path' || n === 'line';
}

function restoreOne(obj: any) {
  if (!obj || obj[BACKUP_KEY] === undefined) return;
  obj.set('fill', obj[BACKUP_KEY]);
  delete obj[BACKUP_KEY];
}

function applyOne(obj: any) {
  if (!isShapeHighlightable(obj)) return;
  if (obj[BACKUP_KEY] === undefined) {
    // 2026-09-17 chenweihua：复制残留的高亮色不能当「原色」备份，否则取消选中仍是半透明蓝
    if (obj.fill === SELECT_FILL) return;
    obj[BACKUP_KEY] = obj.fill;
  }
  obj.set('fill', SELECT_FILL);
}

/**
 * 2026-09-17 chenweihua：克隆前用真实 fill（去掉选中临时色）。
 * propertiesToInclude 含 fill 不含 __selFillBackup，选中态直接 clone 会把半透明蓝写死。
 */
export async function cloneWithTrueFill<T extends FabricObject>(source: T, properties?: string[]): Promise<T> {
  const touched: any[] = [];
  const walk = (o: any) => {
    if (!o) return;
    const t = typeOf(o);
    if (t === 'activeselection' || t === 'activeSelection' || t === 'group') {
      const list = typeof o.getObjects === 'function' ? o.getObjects() : [];
      list.forEach(walk);
      return;
    }
    if (o[BACKUP_KEY] !== undefined) {
      o.set('fill', o[BACKUP_KEY]);
      touched.push(o);
    }
  };
  walk(source);
  try {
    return (await source.clone(properties)) as T;
  } finally {
    for (const o of touched) {
      if (o[BACKUP_KEY] !== undefined) o.set('fill', SELECT_FILL);
    }
  }
}

/** 展开 ActiveSelection / Group 得到可高亮叶子 */
function collectTargets(active: FabricObject | null | undefined): any[] {
  if (!active) return [];
  const t = typeOf(active);
  if (t === 'activeselection' || t === 'activeSelection') {
    const list = typeof (active as any).getObjects === 'function' ? (active as any).getObjects() : [];
    return list.filter(isShapeHighlightable);
  }
  if (t === 'group') {
    const list = typeof (active as any).getObjects === 'function' ? (active as any).getObjects() : [];
    return list.filter(isShapeHighlightable);
  }
  return isShapeHighlightable(active) ? [active] : [];
}

let highlighted: any[] = [];

/**
 * 按当前选中刷新临时填充；传入 null/空则全部恢复
 */
export function syncSelectionFillHighlight(active: FabricObject | null | undefined) {
  const next = collectTargets(active);
  const nextSet = new Set(next);

  for (const prev of highlighted) {
    if (!nextSet.has(prev)) restoreOne(prev);
  }
  for (const obj of next) {
    applyOne(obj);
  }
  highlighted = next;
}

/** 保存/同步模板前调用，避免把高亮色写进 JSON */
export function clearSelectionFillHighlight() {
  for (const obj of highlighted) {
    restoreOne(obj);
  }
  highlighted = [];
}
