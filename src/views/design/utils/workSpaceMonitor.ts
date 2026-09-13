/**
 * 20260913-chenweihua-工作区异常监测：WorkSpaceDrawType 真丢或视口飞出时处理
 * - 视口/几何异常：先规范化 Number + 重新居中，能恢复则不弹「丢失」
 * - 对象真不在画布上：落盘 + 弹框
 */
import { ElMessageBox } from 'element-plus';
import { WorkSpaceDrawType } from '@/views/design/configs/canvas';
import { getDesignAuditEntries, reportWorkSpaceLost } from '@/views/design/utils/designAudit';

let lastAlertAt = 0;
const ALERT_COOLDOWN_MS = 4000;
let monitoring = false;
let checkTimer: ReturnType<typeof setTimeout> | null = null;
let lastOk = true;

export type WorkSpaceHealth = {
  ok: boolean;
  reason: string;
  onCanvas: boolean;
  left?: number;
  top?: number;
  width?: number;
  height?: number;
  opacity?: number;
  visible?: boolean;
  /** 视口/缩放异常（对象仍在），可尝试自动纠正 */
  viewportCorrupt?: boolean;
};

/** 检查画布上工作区是否「看得见」 */
export function inspectWorkSpaceHealth(canvas: any): WorkSpaceHealth {
  if (!canvas?.getObjects) {
    return { ok: false, reason: 'canvas 未就绪', onCanvas: false };
  }
  const ws = canvas.getObjects().find((o: any) => o?.id === WorkSpaceDrawType);
  if (!ws) {
    return { ok: false, reason: '画布上无 WorkSpaceDrawType 对象（已被 remove/clear 或未灌入）', onCanvas: false };
  }
  if (ws.visible === false) {
    return { ok: false, reason: '工作区 visible=false', onCanvas: true, visible: false };
  }
  if ((Number(ws.opacity) ?? 1) <= 0.01) {
    return { ok: false, reason: `工作区 opacity≈0 (${ws.opacity})`, onCanvas: true, opacity: ws.opacity };
  }
  const w = (Number(ws.width) || 0) * (Number(ws.scaleX) || 1);
  const h = (Number(ws.height) || 0) * (Number(ws.scaleY) || 1);
  if (w < 2 || h < 2) {
    return { ok: false, reason: `工作区尺寸异常 ${w}x${h}`, onCanvas: true, width: w, height: h };
  }
  const fill = ws.fill;
  if (fill === 'transparent' || fill === 'rgba(0,0,0,0)' || fill === '') {
    return { ok: false, reason: '工作区 fill 透明/空（白色矩形不可见）', onCanvas: true };
  }

  const zoom = Number(canvas.getZoom?.() ?? 1);
  if (!Number.isFinite(zoom) || zoom > 20 || zoom < 0.01) {
    return {
      ok: false,
      reason: `画布缩放异常 zoom=${zoom}`,
      onCanvas: true,
      viewportCorrupt: true,
      left: Number(ws.left) || 0,
      top: Number(ws.top) || 0,
      width: w,
      height: h
    };
  }

  try {
    ws.setCoords?.();
    const br = ws.getBoundingRect?.(true, true);
    if (br) {
      const cw = canvas.getWidth?.() ?? 0;
      const ch = canvas.getHeight?.() ?? 0;
      const brW = Math.abs(Number(br.width) || 0);
      const brH = Math.abs(Number(br.height) || 0);
      // 20260913-chenweihua-br 上亿像素：典型字符串几何把 zoom 拉崩，属可纠正视口问题
      if (brW > 1e6 || brH > 1e6) {
        return {
          ok: false,
          reason: `工作区屏幕包围盒异常。br=(${Math.round(br.left)},${Math.round(br.top)},${Math.round(brW)}x${Math.round(brH)}) zoom=${zoom}`,
          onCanvas: true,
          viewportCorrupt: true,
          left: Number(ws.left) || 0,
          top: Number(ws.top) || 0,
          width: w,
          height: h
        };
      }
      const hit = br.left < cw && br.top < ch && br.left + br.width > 0 && br.top + br.height > 0;
      if (!hit) {
        return {
          ok: false,
          reason: `工作区不在当前视口内。br=(${Math.round(br.left)},${Math.round(br.top)},${Math.round(brW)}x${Math.round(brH)}) view=${Math.round(cw)}x${Math.round(ch)}`,
          onCanvas: true,
          viewportCorrupt: true,
          left: Number(ws.left) || 0,
          top: Number(ws.top) || 0,
          width: w,
          height: h
        };
      }
    }
  } catch {
    /* ignore */
  }
  return {
    ok: true,
    reason: 'ok',
    onCanvas: true,
    left: Number(ws.left) || 0,
    top: Number(ws.top) || 0,
    width: w,
    height: h,
    opacity: ws.opacity,
    visible: ws.visible
  };
}

function snapshotCanvas(canvas: any) {
  try {
    return (canvas.getObjects?.() || []).map((o: any) => ({
      id: o.id,
      type: o.type,
      left: o.left,
      top: o.top,
      w: o.width,
      h: o.height,
      visible: o.visible,
      opacity: o.opacity,
      fill: typeof o.fill === 'string' ? o.fill : typeof o.fill
    }));
  } catch {
    return [];
  }
}

/** 规范化几何 + 重新居中（视口飞出时可恢复） */
async function tryRepairViewport(canvas: any): Promise<boolean> {
  try {
    const { normalizeCanvasObjectsGeometry } = await import('@/views/design/utils/designWorkspace');
    normalizeCanvasObjectsGeometry(canvas, 'workSpaceMonitor.repair');
    const { default: useCanvasScale } = await import('@/views/design/hooks/useCanvasScale');
    useCanvasScale().setCanvasTransform();
    if (typeof canvas.requestRenderAll === 'function') canvas.requestRenderAll();
    else canvas.renderAll?.();
    return inspectWorkSpaceHealth(canvas).ok;
  } catch {
    return false;
  }
}

async function emitLoss(canvas: any, trigger: string, health: WorkSpaceHealth, autoFixHint?: string) {
  let stack = '';
  try {
    stack = new Error().stack || '';
  } catch {
    /* ignore */
  }

  await reportWorkSpaceLost({
    trigger,
    reason: health.reason,
    onCanvas: health.onCanvas,
    health,
    autoFixHint,
    canvasObjects: snapshotCanvas(canvas),
    stack: stack.split('\n').slice(0, 15).join('\n')
  });

  const now = Date.now();
  if (now - lastAlertAt < ALERT_COOLDOWN_MS) return;
  lastAlertAt = now;

  const recent = getDesignAuditEntries()
    .slice(-3)
    .map(e => `[${new Date(e.t).toLocaleTimeString()}] ${e.event} ${e.detail?.reason || ''}`)
    .join('\n');

  const title = health.onCanvas ? '工作区不可见' : '工作区丢失';
  const msg =
    `【WorkSpaceDrawType】\n\n` +
    `触发：${trigger}\n` +
    `原因：${health.reason}\n${
      autoFixHint ? `处理：${autoFixHint}\n` : ''
    }\n已写入磁盘：oa-web/logs/workspace-loss.log\n${
      recent ? `\n最近记录：\n${recent}\n` : ''
    }\n可用「工具 → 恢复工作区」强制重建。`;

  try {
    await ElMessageBox.alert(msg, title, {
      confirmButtonText: '知道了',
      type: 'error'
    });
  } catch {
    /* 用户关闭 */
  }
}

/** 渲染结束后检查；视口问题先自动纠正；仅纠正失败或真丢失才落盘弹框 */
export async function checkWorkSpaceAfterPaint(canvas: any, trigger: string) {
  if (!canvas) return;
  let health = inspectWorkSpaceHealth(canvas);
  if (health.ok) {
    lastOk = true;
    return;
  }

  // 对象还在：优先修视口/几何，成功则不当成「丢失」
  if (
    health.onCanvas &&
    (health.viewportCorrupt || health.reason.includes('不在当前视口') || health.reason.includes('缩放异常'))
  ) {
    const repaired = await tryRepairViewport(canvas);
    if (repaired) {
      lastOk = true;
      return;
    }
    health = inspectWorkSpaceHealth(canvas);
    if (health.ok) {
      lastOk = true;
      return;
    }
  }

  if (!lastOk) return;
  lastOk = false;
  await emitLoss(canvas, trigger, health, health.onCanvas ? '已尝试规范化几何并重新居中仍异常' : '对象已不在画布上');
}

/** 挂 object:removed + 定时抽查（仅丢失/纠正失败时落盘） */
export function ensureWorkSpaceMonitor(canvas: any) {
  if (!canvas || monitoring) return;
  monitoring = true;

  canvas.on('object:removed', (e: any) => {
    if (e.target?.id !== WorkSpaceDrawType) return;
    if (checkTimer) clearTimeout(checkTimer);
    checkTimer = setTimeout(() => {
      void import('@/views/design/store/modules/template').then(({ isDesignCanvasPaintInFlight }) => {
        if (isDesignCanvasPaintInFlight()) return;
        void checkWorkSpaceAfterPaint(canvas, 'object:removed(WorkSpaceDrawType)');
      });
    }, 100);
  });

  window.setInterval(() => {
    void import('@/views/design/store/modules/template').then(({ isDesignCanvasPaintInFlight }) => {
      if (isDesignCanvasPaintInFlight()) return;
      void checkWorkSpaceAfterPaint(canvas, 'interval.poll');
    });
  }, 3000);
}
