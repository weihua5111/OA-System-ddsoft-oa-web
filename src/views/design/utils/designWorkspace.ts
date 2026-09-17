/**
 * 20260327-修复：设计器"工作区"矩形（id=WorkSpaceDrawType）必须始终存在于：
 * - 后台/历史数据可能缺 objects 或强工作区；
 * - loadFromJSON 锅发链还没写入 id；
 * - 组成等操作图论 WorkSpaceDrawType 与其他对象一起 remove。
 *
 * 2026-09-16 chenweihua：自动补回一律静默（控制台+落盘）；默认不弹「工作区丢失」窗，
 * 避免切页 clear / 灌画布 / 网格 sync 竞态误报。显式排查才 showModal:true。
 *
 * id 绝对不丢三重层保护：
 *   第一层：loadFromJSON 后为画布上所有无 id 的对象补 nanoid；
 *   第二层：ensureWorkSpaceInTemplate 修复 template.objects 中无 id 的对象；
 *   第三层：saveToServer 前确保 serialized 中每个对象都有 id。
 */
import { ElMessageBox } from 'element-plus';
import { Rect } from 'fabric';
import { nanoid } from 'nanoid';
import { WorkSpaceDrawType } from '@/views/design/configs/canvas';
import { DefaultVersion } from '@/views/design/configs/size';
import type { Template } from '@/views/design/types/canvas';

export type WorkSpaceDiagnostics = {
  /** 调用来源标识，便于对标代码 */
  caller?: string;
  template?: Template | null;
  /** saveCurrentCanvas 等序列化结果 */
  serialized?: any[];
  /** Fabric 画布实例 */
  canvas?: any;
  /** 调用方传入：是否正在灌画布（避免循环依赖读 store） */
  paintInFlight?: boolean;
  /** 额外排查字段 */
  extra?: Record<string, unknown>;
};

export type WarnWorkSpaceOptions = {
  /**
   * 仅当显式 true 才弹窗（工具菜单人工「恢复工作区」等）。
   * 2026-09-16 chenweihua：自动补回默认不弹——切页 clear / 灌画布竞态会误报「已自动恢复」。
   */
  showModal?: boolean;
};

/** 工作区缺失诊断：默认只打控制台+落盘；自动路径禁止弹窗 */
export function warnWorkSpaceMissing(
  reason: string,
  context?: string,
  diagnostics?: WorkSpaceDiagnostics,
  options?: WarnWorkSpaceOptions
): void {
  const caller = diagnostics?.caller ?? '(未传 caller)';
  const tpl = diagnostics?.template;
  const canvas = diagnostics?.canvas;
  const paintInFlight = Boolean(diagnostics?.paintInFlight);

  let stack = '';
  try {
    stack =
      new Error('workspace-missing').stack
        ?.split('\n')
        .slice(1, 16)
        .map(s => s.trim())
        .join('\n') || '';
  } catch {
    /* ignore */
  }

  const canvasLen = canvas?.getObjects?.()?.length ?? '(no canvas)';
  const tplObjLen = Array.isArray(tpl?.objects) ? tpl!.objects.length : '(no tpl.objects)';
  const objectsLoaded = (tpl as any)?.objectsLoaded;
  const detail: Record<string, unknown> = {
    reason,
    caller,
    context: context ?? '(无)',
    paintInFlight,
    templateId: tpl?.id,
    objectsLoaded,
    templateObjectsLength: tplObjLen,
    canvasObjectsLength: canvasLen,
    href: typeof location !== 'undefined' ? location.href : '',
    stack,
    ...(diagnostics?.extra || {})
  };

  console.warn('[workspace.lost]', detail);
  void import('@/views/design/utils/designAudit')
    .then(({ reportWorkSpaceLost, designAuditCritical }) => {
      designAuditCritical('workspace.lost', detail);
      return reportWorkSpaceLost(detail);
    })
    .catch(() => {});

  // 默认不弹窗；仅人工排查路径 showModal:true
  if (options?.showModal !== true) {
    return;
  }
  const msg = [
    '【工作区丢失检测】',
    `原因：${reason}`,
    `caller: ${caller}`,
    `context: ${context ?? '(无)'}`,
    `paintInFlight: ${paintInFlight}`,
    `templateId: ${tpl?.id ?? '(无)'}`,
    `objectsLoaded: ${String(objectsLoaded)}`,
    `template.objects.length: ${tplObjLen}`,
    `canvas.objects.length: ${canvasLen}`,
    '',
    '调用栈（节选）：',
    stack || '(无法采集)',
    '',
    '已自动恢复工作区。完整诊断见控制台 [workspace.lost] 与 logs/workspace-loss.log'
  ].join('\n');
  ElMessageBox.alert(msg, '工作区丢失（已自动恢复）', {
    confirmButtonText: '确定',
    type: 'warning'
  }).catch(() => {
    /* 用户关闭弹窗，忽略 */
  });
}

/**
 * 画布无工作区时静默补回（template + Fabric）。
 * 2026-09-16 chenweihua：一律静默——切页 clear、灌画布、网格 sync 都会短暂无工作区，弹窗必误报。
 */
export function ensureWorkspaceFabricOnCanvasIfMissing(
  canvas: any,
  template: Template,
  caller = 'ensureWorkspaceFabricOnCanvasIfMissing',
  opts?: { paintInFlight?: boolean; silentIfEmptyDuringPaint?: boolean }
): void {
  if (canvas.getObjects().some((o: any) => o.id === WorkSpaceDrawType)) return;

  const canvasLen = canvas.getObjects()?.length ?? 0;
  const painting = Boolean(opts?.paintInFlight);
  // 空画布 / 灌画布中：只补不记「丢失」（正常中间态）
  const transient = painting || canvasLen === 0 || opts?.silentIfEmptyDuringPaint === true;

  ensureWorkSpaceInTemplate(template, `${caller}>silentRecover`, {
    suppressModal: true,
    repairAllMissingIds: true
  });
  const ws = createDefaultWorkSpacePlainObject(template);
  // Fabric6 构造勿传 type，否则控制台 "Setting type has no effect Rect"
  const { type: _omitType, ...rectOpts } = ws;
  canvas.add(new Rect(rectOpts as any));
  canvas.renderAll();

  if (transient) {
    console.info('[workspace.recover]', {
      caller,
      silent: true,
      paintInFlight: painting,
      canvasLen,
      templateId: template.id
    });
    return;
  }

  // 稳定态仍缺：落盘诊断，不弹窗
  warnWorkSpaceMissing(
    '画布上无工作区对象，已静默补回',
    `templateId=${template.id || '未知'}, canvas.objects.length=${canvasLen}`,
    {
      caller,
      template,
      canvas,
      paintInFlight: painting,
      extra: { recovered: true }
    }
  );
}

/**
 * 修复 template.objects 中缺失的工作区。
 * 兼第三层防护：无 id 对象补 nanoid。
 */
export function ensureWorkSpaceInTemplate(
  template: Template | null | undefined,
  caller = 'ensureWorkSpaceInTemplate',
  opts?: { suppressModal?: boolean; repairAllMissingIds?: boolean }
): boolean {
  if (!template) return false;

  // 第一层防护：为所有无 id 的对象补 nanoid（不含工作区，因为工作区要单独处理）
  if (opts?.repairAllMissingIds) {
    (template.objects as any[]).forEach(o => {
      if (!o?.id || o.id === '') {
        o.id = nanoid(10);
      }
    });
  }

  const wsList: any[] = [];
  const rest: any[] = [];
  (template.objects as any[]).forEach(o => {
    if (o?.id === WorkSpaceDrawType) {
      wsList.push(o);
    } else {
      rest.push(o);
    }
  });

  if (wsList.length === 0) {
    const ws = createDefaultWorkSpacePlainObject(template);
    template.objects = [ws as any, ...rest];
    // 新建页 / 懒加载空 objects 会走这里，属正常补齐，不记「丢失」
    console.info('[workspace.recover]', { caller, templateId: template.id, via: 'template.objects' });
    return true;
  }

  // 多个工作区：去重
  if (wsList.length > 1) {
    console.warn('[WorkSpace] 检测到多个工作区对象，已去重', wsList.length, { caller });
    template.objects = [wsList[0], ...rest];
  } else {
    template.objects = [wsList[0], ...rest];
  }
  return false;
}

/** 确保画布上每个对象都有 id（第一层防护） */
export function ensureCanvasObjectsHaveId(canvas: any, template: Template, caller = 'ensureCanvasObjectsHaveId'): void {
  if (!canvas?.getObjects) return;
  const objs = canvas.getObjects();
  let repaired = 0;
  objs.forEach((obj: any) => {
    if (!obj.id) {
      const id = nanoid(10);
      obj.set({ id });
      repaired++;
    }
  });
  if (repaired > 0) {
    console.warn(`[WorkSpace] ${caller}：画布上 ${repaired} 个对象缺 id，已补 nanoid`, {
      templateId: template.id,
      name: template.name
    });
  }
}

/** saveToServer 前确保 serialized 中每个对象都有 id（第三层防护） */
export function ensureSerializedHasId(serialized: any[], caller = 'ensureSerializedHasId'): void {
  let repaired = 0;
  serialized.forEach(o => {
    if (o?.id) return;
    o.id = nanoid(10);
    repaired++;
  });
  if (repaired > 0) {
    console.warn(`${caller}：序列化数据中有 ${repaired} 个对象缺 id，已补 nanoid`, {
      repairedIds: serialized.filter(o => !o?.id).map(o => ({ type: o?.type, id: o?.id }))
    });
  }
}

/** 保存前确保 serialized 中有工作区对象，且宽高与 template 一致 */
export function ensureSerializedHasWorkspace(
  serialized: any[],
  tpl: Template,
  caller = 'ensureSerializedHasWorkspace'
): boolean {
  const wsIdx = serialized.findIndex(o => o?.id === WorkSpaceDrawType);
  const zoom = tpl.zoom && tpl.zoom > 0 ? tpl.zoom : 1;
  const targetW = (tpl.width || 1920) / zoom;
  const targetH = (tpl.height || 1080) / zoom;

  if (wsIdx === -1) {
    const ws = createDefaultWorkSpacePlainObject(tpl);
    serialized.unshift(ws);
    warnWorkSpaceMissing('serialized 中缺失工作区，已自动补入', `templateId=${tpl.id || '未知'}, caller=${caller}`, {
      caller,
      template: tpl
    });
    return true;
  }

  // 同步工作区宽高
  const ws = serialized[wsIdx];
  if (ws.width !== targetW || ws.height !== targetH) {
    ws.width = targetW;
    ws.height = targetH;
  }
  return false;
}

/** 校验 objects 中的 WorkSpaceDrawType 是否与宽高一致，不一致则同步 */
export function syncWorkSpaceSize(template: Template, caller = 'syncWorkSpaceSize'): boolean {
  const ws = (template.objects as any[])?.find(o => o?.id === WorkSpaceDrawType);
  if (!ws) return false;

  const zoom = template.zoom && template.zoom > 0 ? template.zoom : 1;
  const targetW = (template.width || 1920) / zoom;
  const targetH = (template.height || 1080) / zoom;

  if (ws.width !== targetW || ws.height !== targetH) {
    ws.width = targetW;
    ws.height = targetH;
    return true;
  }
  return false;
}

export function createDefaultWorkSpacePlainObject(template: Partial<Template>): Record<string, unknown> {
  const zoom = template.zoom && template.zoom > 0 ? template.zoom! : 1;
  const w = template.width && template.width > 0 ? template.width! : 1920;
  const h = template.height && template.height > 0 ? template.height! : 1080;
  // 20260913-chenweihua-勿再 spread propertiesToInclude→undefined：会盖掉 left/width/fill，工作区几何变成 NaN/字符串拼接
  return {
    id: WorkSpaceDrawType,
    name: 'rect',
    type: 'Rect',
    version: DefaultVersion,
    originX: 'left',
    originY: 'top',
    left: 0,
    top: 0,
    width: w / zoom,
    height: h / zoom,
    fill: '#ffffff',
    stroke: '',
    strokeWidth: 0,
    scaleX: 1,
    scaleY: 1,
    angle: 0,
    opacity: 1,
    visible: true,
    selectable: true,
    evented: true,
    hasControls: false,
    lockMovementX: true,
    lockMovementY: true,
    lockRotation: true,
    lockScalingX: true,
    lockScalingY: true,
    lockUniScaling: true,
    rx: 0,
    ry: 0
  };
}

/** 20260913-chenweihua-把几何字段强制为 number，避免 "0"+7.55→"07.55" 把视口算崩 */
const GEOM_KEYS = [
  'left',
  'top',
  'width',
  'height',
  'scaleX',
  'scaleY',
  'angle',
  'opacity',
  'skewX',
  'skewY',
  'strokeWidth'
] as const;

export function normalizeFabricObjectGeometry(obj: any): boolean {
  if (!obj) return false;
  let changed = false;
  const patch: Record<string, number> = {};
  for (const k of GEOM_KEYS) {
    const v = obj[k];
    if (v == null || v === '') continue;
    if (typeof v === 'number' && Number.isFinite(v)) continue;
    const n = Number(v);
    if (!Number.isFinite(n)) continue;
    patch[k] = n;
    changed = true;
  }
  if (changed) {
    if (typeof obj.set === 'function') obj.set(patch);
    else Object.assign(obj, patch);
  }
  return changed;
}

export function normalizeCanvasObjectsGeometry(canvas: any, caller = 'normalizeCanvasObjectsGeometry'): number {
  if (!canvas?.getObjects) return 0;
  let n = 0;
  for (const obj of canvas.getObjects()) {
    if (normalizeFabricObjectGeometry(obj)) n++;
  }
  if (n > 0) {
    console.warn(`[WorkSpace] ${caller}：已把 ${n} 个对象的字符串几何字段转为 number`);
  }
  return n;
}

/** 确保画布上所有 Fabric 对象都有 id（第一层防护） */
export function ensureFabricObjectsHaveId(canvas: any, template: Template, caller = 'ensureFabricObjectsHaveId'): void {
  if (!canvas?.getObjects) return;
  const objs = canvas.getObjects();
  let repaired = 0;
  objs.forEach((obj: any) => {
    if (!obj.id) {
      const id = nanoid(10);
      obj.set({ id });
      repaired++;
    }
  });
  if (repaired > 0) {
    console.warn(`[WorkSpace] ${caller}：画布上 ${repaired} 个对象缺 id，已补 nanoid`, {
      templateId: template.id,
      name: template.name
    });
  }
}

/** 工作区严禁锁定移动和缩放（用户不可解锁），每次渲染后强制执行 */
export function enforceWorkSpaceDrawTypePermanentLock(canvas: any): void {
  if (!canvas?.getObjects) return;
  const objs = canvas.getObjects();
  objs.forEach((obj: any) => {
    if (obj.id === WorkSpaceDrawType) {
      obj.set({
        lockMovementX: true,
        lockMovementY: true,
        lockRotation: true,
        lockScalingX: true,
        lockScalingY: true,
        lockUniScaling: true,
        hasControls: false,
        selectable: true,
        evented: true
      });
    }
  });
}

/** 规范化序列化数据中工作区的锁属性（保存前调用，防止历史数据缺少锁字段） */
export function normalizeWorkSpaceDrawLocksInSerialized(serialized: any[]): void {
  serialized.forEach(obj => {
    if (obj.id === WorkSpaceDrawType) {
      obj.lockMovementX = true;
      obj.lockMovementY = true;
      obj.lockRotation = true;
      obj.lockScalingX = true;
      obj.lockScalingY = true;
      obj.lockUniScaling = true;
      obj.hasControls = false;
      obj.selectable = true;
      obj.evented = true;
    }
  });
}

/**
 * 2026-09-17 chenweihua：元素不允许整块拖出工作区；允许部分出界，但 AABB 至少保留 minOverlap px 与工作区相交。
 * @returns 是否发生了位置纠正
 */
export function clampObjectKeepInWorkspace(obj: any, canvas: any, minOverlap = 1): boolean {
  if (!obj || !canvas?.getObjects) return false;
  if (obj.id === WorkSpaceDrawType) return false;
  if (obj.lockMovementX && obj.lockMovementY) return false;

  const ws = canvas.getObjects().find((o: any) => o?.id === WorkSpaceDrawType);
  if (!ws?.getBoundingRect) return false;

  try {
    obj.setCoords?.();
    const wr = ws.getBoundingRect();
    const br = obj.getBoundingRect();
    const w = br.width ?? 0;
    const h = br.height ?? 0;
    if (w <= 0 || h <= 0) return false;

    const wsLeft = wr.left;
    const wsTop = wr.top;
    const wsRight = wr.left + (wr.width ?? 0);
    const wsBottom = wr.top + (wr.height ?? 0);
    const brRight = br.left + w;
    const brBottom = br.top + h;
    const overlap = Math.max(1, minOverlap);

    let dx = 0;
    let dy = 0;
    // 完全在左外侧 → 拉回使右边压进 overlap
    if (brRight <= wsLeft) dx = wsLeft + overlap - brRight;
    // 完全在右外侧
    else if (br.left >= wsRight) dx = wsRight - overlap - br.left;
    // 完全在上外侧
    if (brBottom <= wsTop) dy = wsTop + overlap - brBottom;
    // 完全在下外侧
    else if (br.top >= wsBottom) dy = wsBottom - overlap - br.top;

    if (dx === 0 && dy === 0) return false;

    obj.set({
      left: (obj.left ?? 0) + dx,
      top: (obj.top ?? 0) + dy
    });
    obj.setCoords?.();
    return true;
  } catch {
    return false;
  }
}
