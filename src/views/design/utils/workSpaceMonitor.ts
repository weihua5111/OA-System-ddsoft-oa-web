/**
 * 20260913-chenweihua-工作区异常监测：白色 WorkSpaceDrawType 不见时弹框 + 落盘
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
};

/** 检查画布上白色工作区是否「看得见」 */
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
  if ((ws.opacity ?? 1) <= 0.01) {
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
  try {
    ws.setCoords?.();
    const br = ws.getBoundingRect?.(true, true);
    if (br) {
      const cw = canvas.getWidth?.() ?? 0;
      const ch = canvas.getHeight?.() ?? 0;
      const hit = br.left < cw && br.top < ch && br.left + br.width > 0 && br.top + br.height > 0;
      if (!hit) {
        return {
          ok: false,
          reason: `工作区不在当前视口内。br=(${Math.round(br.left)},${Math.round(br.top)},${Math.round(br.width)}x${Math.round(br.height)}) view=${Math.round(cw)}x${Math.round(ch)}`,
          onCanvas: true,
          left: ws.left,
          top: ws.top,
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
    left: ws.left,
    top: ws.top,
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

  const msg =
    `【白色工作区 WorkSpaceDrawType 不见了】\n\n` +
    `触发：${trigger}\n` +
    `原因：${health.reason}\n${
      autoFixHint ? `处理：${autoFixHint}\n` : ''
    }\n已写入磁盘：oa-web/logs/workspace-loss.log\n${
      recent ? `\n最近记录：\n${recent}\n` : ''
    }\n可用「工具 → 恢复工作区」强制重建。`;

  try {
    await ElMessageBox.alert(msg, '工作区丢失', {
      confirmButtonText: '知道了',
      type: 'error'
    });
  } catch {
    /* 用户关闭 */
  }
}

/** 渲染结束后检查；视口问题先自动居中再复查；仅「正常→丢失」落盘一次 */
export async function checkWorkSpaceAfterPaint(canvas: any, trigger: string) {
  if (!canvas) return;
  let health = inspectWorkSpaceHealth(canvas);
  if (health.ok) {
    lastOk = true;
    return;
  }

  if (health.onCanvas && health.reason.includes('不在当前视口')) {
    try {
      const { default: useCanvasScale } = await import('@/views/design/hooks/useCanvasScale');
      useCanvasScale().setCanvasTransform();
      if (typeof canvas.requestRenderAll === 'function') canvas.requestRenderAll();
      else canvas.renderAll?.();
      health = inspectWorkSpaceHealth(canvas);
      if (health.ok) {
        lastOk = true;
        return;
      }
    } catch {
      /* fall through */
    }
  }

  // 20260913-chenweihua-仍处于丢失态则跳过，避免 interval 每 3s 刷盘
  if (!lastOk) return;
  lastOk = false;
  await emitLoss(canvas, trigger, health, health.onCanvas ? '已尝试自动居中仍异常' : '对象已不在画布上');
}

/** 挂 object:removed + 定时抽查（仅丢失时落盘） */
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

  // 20260913-chenweihua-定时抽查：切菜单等未必走 remove，3s 看一次是否还看得见白色工作区
  window.setInterval(() => {
    void import('@/views/design/store/modules/template').then(({ isDesignCanvasPaintInFlight }) => {
      if (isDesignCanvasPaintInFlight()) return;
      void checkWorkSpaceAfterPaint(canvas, 'interval.poll');
    });
  }, 3000);
}
