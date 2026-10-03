/**
 * 20260913-chenweihua-工作区异常监测：WorkSpaceDrawType 不见时写详细落盘日志
 * - 视口/几何异常：先纠正，能恢复则不记「丢失」
 * - 真不见：先静默从当前模板补回；补不回才落盘
 * - 2026-09-16 chenweihua：监测路径不再弹 ElMessageBox（切页/clear 误报会打断编辑）
 */
import { WorkSpaceDrawType, WorkSpaceThumbType } from '@/views/design/configs/canvas';
import { getDesignAuditEntries, reportWorkSpaceLost } from '@/views/design/utils/designAudit';
import { isDesignCanvasPaintInFlight } from '@/views/design/store/modules/template';

let lastAlertAt = 0;
const ALERT_COOLDOWN_MS = 4000;
let monitoring = false;
let checkTimer: ReturnType<typeof setTimeout> | null = null;
/** 轮询句柄：离开设计器后必须能停掉，否则 3 秒一次的画布巡检会常驻到关页 */
let pollTimer: ReturnType<typeof setInterval> | null = null;
let monitoredCanvas: any = null;
let lastOk = true;
/** 最近一次 object:removed(WorkSpaceDrawType) 快照，便于丢失时对照 */
let lastRemovedWsSnapshot: Record<string, unknown> | null = null;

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
  viewportCorrupt?: boolean;
};

function geomTypeOf(v: unknown): string {
  if (v === null) return 'null';
  if (v === undefined) return 'undefined';
  return `${typeof v}:${String(v)}`;
}

function describeObject(o: any) {
  if (!o) return null;
  let br: { left: number; top: number; width: number; height: number } | null = null;
  try {
    o.setCoords?.();
    const r = o.getBoundingRect?.(true, true);
    if (r) {
      br = {
        left: Number(r.left),
        top: Number(r.top),
        width: Number(r.width),
        height: Number(r.height)
      };
    }
  } catch {
    /* ignore */
  }
  return {
    id: o.id,
    type: o.type,
    name: o.name,
    left: o.left,
    top: o.top,
    width: o.width,
    height: o.height,
    scaleX: o.scaleX,
    scaleY: o.scaleY,
    angle: o.angle,
    opacity: o.opacity,
    visible: o.visible,
    fill: typeof o.fill === 'string' ? o.fill : typeof o.fill,
    selectable: o.selectable,
    evented: o.evented,
    // 类型痕迹：排查 "0"+7 → "07" 字符串拼接
    leftType: geomTypeOf(o.left),
    topType: geomTypeOf(o.top),
    widthType: geomTypeOf(o.width),
    heightType: geomTypeOf(o.height),
    br
  };
}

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

/** 组装丢失时的详细诊断（落盘用） */
async function collectDetailedLossDiagnostics(canvas: any, trigger: string, health: WorkSpaceHealth) {
  const canvasObjects = (canvas?.getObjects?.() || []).map(describeObject);
  const wsOnCanvas = canvasObjects.find((o: any) => o?.id === WorkSpaceDrawType) || null;

  let storeSnap: Record<string, unknown> = {};
  let paintInFlight = false;
  let canvasBoundHint: string | null = null;
  try {
    const mod = await import('@/views/design/store/modules/template');
    paintInFlight = mod.isDesignCanvasPaintInFlight();
    canvasBoundHint = mod.isCanvasBoundToCurrentPage() ? 'bound-current' : 'not-bound-current';
    const { useTemplatesStore } = await import('@/views/design/store');
    const ts = useTemplatesStore();
    const page = ts.currentTemplate as any;
    const storeObjects = Array.isArray(page?.objects) ? page.objects : [];
    const storeWs = storeObjects.find((o: any) => o?.id === WorkSpaceDrawType);
    storeSnap = {
      projectId: ts.projectId,
      templateIndex: ts.templateIndex,
      templateId: ts.templateId,
      serverDataLoaded: ts.serverDataLoaded,
      templatesCount: ts.templates?.length ?? 0,
      pageId: page?.id,
      pageName: page?.name,
      pageWidth: page?.width,
      pageHeight: page?.height,
      objectsLoaded: page?.objectsLoaded,
      storeObjectCount: storeObjects.length,
      storeHasWorkSpace: Boolean(storeWs),
      storeWorkSpace: storeWs
        ? {
            left: storeWs.left,
            top: storeWs.top,
            width: storeWs.width,
            height: storeWs.height,
            fill: storeWs.fill,
            leftType: geomTypeOf(storeWs.left),
            widthType: geomTypeOf(storeWs.width)
          }
        : null,
      storeObjectIds: storeObjects.slice(0, 40).map((o: any) => ({ id: o?.id, type: o?.type }))
    };
  } catch (e) {
    storeSnap = { error: String(e) };
  }

  let vpt: unknown = null;
  try {
    vpt = canvas?.viewportTransform ? [...canvas.viewportTransform] : null;
  } catch {
    /* ignore */
  }

  const thumbIds = new Set(WorkSpaceThumbType as string[]);
  const nonThumb = canvasObjects.filter((o: any) => o && !thumbIds.has(o.id) && o.id !== WorkSpaceDrawType);

  return {
    kind: 'WorkSpaceDrawType.missing_or_invisible',
    trigger,
    health,
    summary: {
      onCanvas: health.onCanvas,
      reason: health.reason,
      viewportCorrupt: Boolean(health.viewportCorrupt),
      canvasObjectCount: canvasObjects.length,
      nonThumbCount: nonThumb.length,
      paintInFlight,
      canvasBoundHint,
      zoom: canvas?.getZoom?.(),
      canvasSize: { w: canvas?.getWidth?.(), h: canvas?.getHeight?.() },
      vpt
    },
    workSpaceOnCanvas: wsOnCanvas,
    lastRemovedWorkSpace: lastRemovedWsSnapshot,
    store: storeSnap,
    canvasObjects,
    href: typeof location !== 'undefined' ? location.href : '',
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
    screen:
      typeof window !== 'undefined'
        ? { innerWidth: window.innerWidth, innerHeight: window.innerHeight, dpr: window.devicePixelRatio }
        : null,
    time: new Date().toISOString()
  };
}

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

async function trySilentRecoverWorkSpace(canvas: any, trigger: string): Promise<boolean> {
  if (!canvas?.getObjects) return false;
  if (isDesignCanvasPaintInFlight()) return false;
  if (canvas.getObjects().some((o: any) => o?.id === WorkSpaceDrawType)) return true;
  // 空画布：多为 clear 中间态，交给灌画布，不在此抢补
  if ((canvas.getObjects()?.length ?? 0) === 0) return false;
  try {
    const { useTemplatesStore } = await import('@/views/design/store');
    const tpl = useTemplatesStore().currentTemplate;
    if (!tpl) return false;
    const { ensureWorkSpaceInTemplate, ensureWorkspaceFabricOnCanvasIfMissing } =
      await import('@/views/design/utils/designWorkspace');
    if (isDesignCanvasPaintInFlight()) return false;
    if (canvas.getObjects().some((o: any) => o?.id === WorkSpaceDrawType)) return true;
    ensureWorkSpaceInTemplate(tpl, `workSpaceMonitor.${trigger}`, {
      suppressModal: true,
      repairAllMissingIds: true
    });
    ensureWorkspaceFabricOnCanvasIfMissing(canvas, tpl, `workSpaceMonitor.${trigger}`, {
      paintInFlight: false,
      silentIfEmptyDuringPaint: true
    });
    return canvas.getObjects().some((o: any) => o?.id === WorkSpaceDrawType);
  } catch (e) {
    console.warn('[workspace.recover] monitor 静默补回失败', trigger, e);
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

  const diagnostics = await collectDetailedLossDiagnostics(canvas, trigger, health);
  const payload = {
    ...diagnostics,
    autoFixHint,
    stack: stack.split('\n').slice(0, 20).join('\n')
  };

  console.warn('[workspace.lost] WorkSpaceDrawType 不见/不可见，详细诊断：', payload);
  await reportWorkSpaceLost(payload);

  // 2026-09-16 chenweihua：只落盘+控制台，不再弹窗打断编辑
  const now = Date.now();
  if (now - lastAlertAt < ALERT_COOLDOWN_MS) return;
  lastAlertAt = now;
  const recent = getDesignAuditEntries()
    .slice(-3)
    .map(
      e =>
        `[${new Date(e.t).toLocaleTimeString()}] ${e.event} ${e.detail?.reason || (e.detail as any)?.health?.reason || ''}`
    )
    .join(' | ');
  console.warn(
    `[workspace.lost] ${health.onCanvas ? '不可见' : '丢失'} trigger=${trigger} reason=${health.reason}${
      autoFixHint ? ` fix=${autoFixHint}` : ''
    }${recent ? ` recent=${recent}` : ''}`
  );
}

/** 渲染结束后检查；视口问题先自动纠正；对象缺失先静默补回 */
export async function checkWorkSpaceAfterPaint(canvas: any, trigger: string) {
  if (!canvas) return;
  if (isDesignCanvasPaintInFlight()) return;

  let health = inspectWorkSpaceHealth(canvas);
  if (health.ok) {
    lastOk = true;
    return;
  }

  // 画布上空：切页 clear 中间态，不记丢失
  const canvasLen = canvas.getObjects?.()?.length ?? 0;
  if (!health.onCanvas && canvasLen === 0) {
    return;
  }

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

  if (!health.onCanvas) {
    const recovered = await trySilentRecoverWorkSpace(canvas, trigger);
    if (recovered) {
      lastOk = true;
      console.info('[workspace.recover]', { trigger, via: 'workSpaceMonitor' });
      return;
    }
  }

  if (!lastOk) return;
  lastOk = false;
  await emitLoss(
    canvas,
    trigger,
    health,
    health.onCanvas ? '已尝试规范化几何并重新居中仍异常' : '对象已不在画布上且静默补回失败'
  );
}

/** 挂 object:removed + 定时抽查；remove 瞬间判定是否灌画布，避免 100ms 后误报「非灌画布」 */
export function ensureWorkSpaceMonitor(canvas: any) {
  if (!canvas || monitoring) return;
  monitoring = true;
  monitoredCanvas = canvas;

  canvas.on('object:removed', (e: any) => {
    if (e.target?.id !== WorkSpaceDrawType) return;

    // 20260913-chenweihua-必须在 remove 当下读 paintInFlight：clear 后几百 ms 内灌画布可能已结束
    const duringPaint = isDesignCanvasPaintInFlight();
    lastRemovedWsSnapshot = {
      at: new Date().toISOString(),
      duringPaint,
      object: describeObject(e.target),
      canvasObjectCountAfter: canvas.getObjects?.()?.length ?? -1
    };

    if (duringPaint) {
      console.debug('[workspace] WorkSpaceDrawType remove（灌画布 clear，正常）', lastRemovedWsSnapshot);
      return;
    }

    if (checkTimer) clearTimeout(checkTimer);
    checkTimer = setTimeout(() => {
      // 延迟后再看：可能已被 object:removed 恢复逻辑补回
      if (canvas.getObjects?.().some((o: any) => o?.id === WorkSpaceDrawType)) {
        console.debug('[workspace] WorkSpaceDrawType remove 后已恢复，忽略');
        return;
      }
      if (isDesignCanvasPaintInFlight()) {
        console.debug('[workspace] WorkSpaceDrawType remove 后进入灌画布，忽略');
        return;
      }
      console.warn('[workspace] WorkSpaceDrawType 被 remove（非灌画布且未恢复）', lastRemovedWsSnapshot);
      void checkWorkSpaceAfterPaint(canvas, 'object:removed(WorkSpaceDrawType)');
    }, 150);
  });

  pollTimer = window.setInterval(() => {
    // 画布 DOM 脱离文档即说明编辑器已卸载，此时巡检没有意义，直接停表
    if (monitoredCanvas?.lowerCanvasEl && !monitoredCanvas.lowerCanvasEl.isConnected) {
      stopWorkSpaceMonitor();
      return;
    }
    if (isDesignCanvasPaintInFlight()) return;
    void checkWorkSpaceAfterPaint(canvas, 'interval.poll');
  }, 3000);
}

/** 停止巡检轮询。画布销毁或离开设计器时调用，monitoring 复位后下次进入可重新注册 */
export function stopWorkSpaceMonitor() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
  if (checkTimer) {
    clearTimeout(checkTimer);
    checkTimer = null;
  }
  monitoring = false;
  monitoredCanvas = null;
}
