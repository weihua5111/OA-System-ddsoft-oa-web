/**
 * 2026-09-14 chenweihua：角控制点仅在鼠标靠近该角时显示；选中静止默认不显示；移动中不显示。
 */
import type { Canvas, Object as FabricObject } from 'fabric';
import { Point } from 'fabric';
import { WorkSpaceDrawType } from '@/views/design/configs/canvas';

const CORNER_KEYS = ['tl', 'tr', 'bl', 'br'] as const;
type CornerKey = (typeof CORNER_KEYS)[number];

/** 视口像素：指针到角点的靠近半径 */
const CORNER_HOVER_PX = 28;

type HoverState = {
  nearCorner: CornerKey | null;
  moving: boolean;
};

const stateByCanvas = new WeakMap<object, HoverState>();

function getState(canvas: Canvas): HoverState {
  let s = stateByCanvas.get(canvas);
  if (!s) {
    s = { nearCorner: null, moving: false };
    stateByCanvas.set(canvas, s);
  }
  return s;
}

export function isCornerControlVisible(fabricObject: FabricObject, controlKey: string): boolean {
  if (!CORNER_KEYS.includes(controlKey as CornerKey)) return true;
  const canvas = fabricObject.canvas as Canvas | undefined;
  if (!canvas) return false;
  if (fabricObject.isMoving) return false;
  const s = getState(canvas);
  if (s.moving) return false;
  return s.nearCorner === controlKey;
}

function findNearestCorner(active: FabricObject, pointer: Point): CornerKey | null {
  const oCoords = active.oCoords;
  if (!oCoords) return null;
  let best: CornerKey | null = null;
  let bestDist = CORNER_HOVER_PX;
  for (const key of CORNER_KEYS) {
    const c = oCoords[key];
    if (!c) continue;
    const dx = pointer.x - c.x;
    const dy = pointer.y - c.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d <= bestDist) {
      bestDist = d;
      best = key;
    }
  }
  return best;
}

function isCornerKey(key: unknown): key is CornerKey {
  return typeof key === 'string' && CORNER_KEYS.includes(key as CornerKey);
}

/**
 * 挂到画布：跟踪指针与移动状态，驱动角点显隐
 */
export function installCornerHoverControls(canvas: Canvas) {
  const onMove = (e: any) => {
    const active = canvas.getActiveObject();
    const s = getState(canvas);
    if (!active || (active as any).id === WorkSpaceDrawType) {
      if (s.nearCorner) {
        s.nearCorner = null;
        canvas.requestRenderAll();
      }
      return;
    }

    const transforming = (canvas as any)._currentTransform as
      { action?: string; corner?: string; target?: FabricObject } | null | undefined;

    // 移动中：不显示角点
    if (active.isMoving || transforming?.action === 'drag') {
      if (s.nearCorner || !s.moving) {
        s.moving = true;
        s.nearCorner = null;
        canvas.requestRenderAll();
      }
      return;
    }

    // 正在拖角/边缩放：钉住当前角（若在缩角）
    if (transforming && transforming.target === active) {
      s.moving = false;
      const corner = transforming.corner;
      if (isCornerKey(corner) && s.nearCorner !== corner) {
        s.nearCorner = corner;
        canvas.requestRenderAll();
      }
      return;
    }

    s.moving = false;
    // oCoords 与 viewportPoint 同属视口平面，距离不随缩放漂移
    const vp = e.viewportPoint ?? canvas.getViewportPoint?.(e.e);
    if (!vp) return;
    const pt = new Point(Number(vp.x), Number(vp.y));
    const near = findNearestCorner(active, pt);
    if (near !== s.nearCorner) {
      s.nearCorner = near;
      canvas.requestRenderAll();
    }
  };

  const onMoving = () => {
    const s = getState(canvas);
    s.moving = true;
    if (s.nearCorner) {
      s.nearCorner = null;
      canvas.requestRenderAll();
    }
  };

  const onUp = () => {
    const s = getState(canvas);
    s.moving = false;
  };

  const onSelectionCleared = () => {
    const s = getState(canvas);
    s.nearCorner = null;
    s.moving = false;
  };

  canvas.on('mouse:move', onMove);
  canvas.on('object:moving', onMoving);
  canvas.on('mouse:up', onUp);
  canvas.on('selection:cleared', onSelectionCleared);
}
