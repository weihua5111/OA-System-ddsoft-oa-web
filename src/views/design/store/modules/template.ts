import { defineStore } from 'pinia';
import { ElMessage } from 'element-plus';
import { nanoid } from 'nanoid';
import { Group } from 'fabric';
import type { FabricImage, FabricObject, SerializedImageProps, StaticCanvas } from 'fabric';
import { useAuthStore } from '@/store/modules/auth';
import { getSessionToken } from '@/utils/auth/tokenStore';
import { performanceMonitor } from '@/utils/performance';
import { ElementNames } from '@/views/design/types/elements';
import { RectElement } from '@/views/design/types/canvas';
import type { CanvasElement, GroupElement, ImageElement, Template } from '@/views/design/types/canvas';
import { WorkSpaceDrawType, propertiesToInclude } from '@/views/design/configs/canvas';
import { Templates } from '@/views/design/mocks/templates';
import type { Snapshot } from '@/views/design/types/history';
import { SnapshotType } from '@/views/design/types/history';
import useCanvasScale from '@/views/design/hooks/useCanvasScale';
import useCanvas from '@/views/design/views/Canvas/useCanvas';
import useHistorySnapshot from '@/views/design/hooks/useHistorySnapshot';
import {
  clearSelectionFillHighlight,
  syncSelectionFillHighlight
} from '@/views/design/hooks/useSelectionFillHighlight';
import useCommon from '@/views/design/views/Canvas/useCommon';
import { getDesignData, getDesignPage, saveDesignData } from '@/views/design/api/design';
import { materializeUnsafeMedia } from '@/views/design/api/file';
import { bizErrorMessage, isBizSuccess } from '@/views/design/utils/apiResponse';
import { canCurrentUserDeleteDesignPage } from '@/views/design/utils/designPageAuth';
import { waitDocumentFontsReady } from '@/views/design/utils/waitDocumentFonts';
import { maybeHintSplitLargePage, openLargePagePaintLoading } from '@/views/design/utils/largePagePaintHint';
import {
  enforceWorkSpaceDrawTypePermanentLock,
  ensureFabricObjectsHaveId,
  ensureSerializedHasId,
  ensureSerializedHasWorkspace,
  ensureWorkSpaceInTemplate,
  ensureWorkspaceFabricOnCanvasIfMissing,
  normalizeCanvasObjectsGeometry,
  normalizeWorkSpaceDrawLocksInSerialized
} from '@/views/design/utils/designWorkspace';
import { filterOutPersistedGridLines, isPersistedGridLine } from '@/views/design/utils/gridLineFilter';
import { createElementIdMap } from '@/views/design/utils/element';
import { getUserTemplateDetail } from '@/views/design/api/userTemplate';
import { useFabricStore } from './fabric';
import { useMainStore } from './main';

// 20260329-性能优化：开发时日志控制，开发环境自动打印
// 设置 __DEV__ 为 false 或删除此行即可要所有 debug 日志
// 20260329-性能优化：开发时日志控制，开发环境自动打印
const IS_DEV = import.meta.env.DEV;
const devLog = IS_DEV ? console.warn.bind(console) : () => {};
const devError = IS_DEV ? console.error.bind(console) : () => {};
const devInfo = IS_DEV ? console.info.bind(console) : () => {};
const devDebug = IS_DEV ? console.debug.bind(console) : () => {};

// 20260327-开发：从用户模板插入到工作区时，重构页面画布与元素 id，避免与已有页面冲突
function remapObjectsIdsForImport(objects: CanvasElement[]) {
  if (!objects?.length) return;
  const { groupIdMap, elIdMap } = createElementIdMap(objects as any) as {
    groupIdMap: Record<string, string>;
    elIdMap: Record<string, string>;
  };
  for (const element of objects) {
    const oldId = element.id;
    (element as any).id = elIdMap[oldId];
    if ((element as any).type === ElementNames.GROUP && groupIdMap[oldId]) {
      (element as any).id = groupIdMap[oldId];
    }
  }
}

function remapTemplateTreeForImport(node: Template) {
  node.id = nanoid(10);
  remapObjectsIdsForImport((node.objects || []) as CanvasElement[]);
  if (node.children?.length) {
    for (const child of node.children) {
      remapTemplateTreeForImport(child as Template);
    }
  }
}

// 20260108-开发：移除localStorage，改为从后端API存储
// const TEMPLATES_STORAGE_KEY = 'yft_templates_data'

// 验证并修复模板数据
const validateTemplate = (template: Template): Template => {
  // 确保尺寸数据有效
  if (!template.width || isNaN(template.width) || template.width <= 0) {
    template.width = 1920;
  }
  if (!template.height || isNaN(template.height) || template.height <= 0) {
    template.height = 1080;
  }
  if (!template.zoom || isNaN(template.zoom) || template.zoom <= 0) {
    template.zoom = 1;
  }
  applyPageExtraToTemplate(template, (template as any).extraJson);
  return template;
};

/**
 * 20260914-chenweihua-getDesignPage 仍返回 extraJson 字符串，拆回页事件/预览模式/每页网格
 */
function applyPageExtraToTemplate(template: Template, extraJson: unknown): void {
  const t = template as any;
  let extra: any = extraJson;
  if (typeof extra === 'string' && extra) {
    try {
      extra = JSON.parse(extra);
    } catch {
      return;
    }
  }
  if (!extra || typeof extra !== 'object' || Array.isArray(extra)) return;
  if (Array.isArray(extra.pageEvents)) t.pageEvents = extra.pageEvents;
  if (extra.previewDisplayMode === 'autoScale' || extra.previewDisplayMode === 'original') {
    t.previewDisplayMode = extra.previewDisplayMode;
  }
  if (extra.gridSettings && typeof extra.gridSettings === 'object') {
    t.gridSettings = extra.gridSettings;
  }
}

// 20260327-开发：后台 getDesignData 返回 objects 为 JSON 字符串；全量保存等处理数组，统一规范
const normalizeTemplateObjects = (template: Template): Template => {
  const t = template as any;
  const objs = t.objects;
  if (objs == null || objs === '') {
    t.objects = [];
    return template;
  }
  if (typeof objs === 'string') {
    try {
      const parsed = JSON.parse(objs);
      t.objects = Array.isArray(parsed) ? parsed : [];
    } catch {
      t.objects = [];
    }
  } else if (!Array.isArray(objs)) {
    t.objects = [];
  }
  // 20260913-chenweihua-灌画布前把 left/width 等转成 number，防止 Fabric 吃进字符串
  if (Array.isArray(t.objects)) {
    const geomKeys = [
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
    ];
    for (const o of t.objects) {
      if (!o || typeof o !== 'object') continue;
      for (const k of geomKeys) {
        const v = o[k];
        if (v == null || v === '' || typeof v === 'number') continue;
        const n = Number(v);
        if (Number.isFinite(n)) o[k] = n;
      }
    }
  }
  return template;
};

// 20260327-开发：递归规范化子模板，避免 children 中 objects 仍为 JSON 字符串时全量保存/覆盖等操作
// 20260327-开发：同时对每个节点（包含子模板）调用 ensureWorkSpaceInTemplate，修复子模板 objects=[] 问题
// 20260913-chenweihua-objectsLoaded=false 的 meta 占位页：不补工作区、不把 [] 当成真实内容
const normalizeTemplateTree = (template: Template, caller = 'normalizeTemplateTree'): Template => {
  const t = template as any;
  if (t.objectsLoaded === false) {
    if (!Array.isArray(t.objects)) {
      t.objects = [];
    }
    if (Array.isArray(t.children)) {
      for (const child of t.children) {
        normalizeTemplateTree(child as Template, caller);
      }
    }
    return template;
  }
  normalizeTemplateObjects(template);
  ensureWorkSpaceInTemplate(template, caller, { repairAllMissingIds: true });
  // 2026-09-16 chenweihua：清掉历史误入库的网格 Line，避免图层列表堆「Line[] xxxxx」而画布看似空
  if (Array.isArray((template as any).objects)) {
    (template as any).objects = filterOutPersistedGridLines((template as any).objects);
  }
  t.objectsLoaded = true;
  if (Array.isArray(t.children)) {
    for (const child of t.children) {
      normalizeTemplateTree(child as Template, caller);
    }
  }
  return template;
};

/**
 * 2026-09-16 chenweihua：按当前嵌套树重写 parentId。
 * 拖到一级后若不清除旧 parentId，落库仍挂旧父，刷新会变回子页。
 */
function stampTreeParentIds(list: Template[], parentId: string | null = null): void {
  for (const node of list) {
    const t = node as any;
    if (parentId) {
      t.parentId = parentId;
    } else {
      delete t.parentId;
    }
    if (Array.isArray(t.children) && t.children.length > 0 && t.id) {
      stampTreeParentIds(t.children as Template[], String(t.id));
    }
  }
}

/** 20260327-开发：在页面画布中按 id 查找（子页面与顶层共享） */
function findTemplateByIdInTree(list: Template[], id: string): Template | undefined {
  for (const item of list) {
    if (item.id === id) return item;
    if (item.children?.length) {
      const found = findTemplateByIdInTree(item.children as Template[], id);
      if (found) return found;
    }
  }
  return undefined;
}

/**
 * 20260327-开发：当前画布实际编辑的模板：没有 templateId 时为子页，否则为 templates[templateIndex]。
 * 注意 currentTemplate 仪表示顶层，导致子页面下层排序、RenderElement、ModifedElement 错配对象，工作区从数据中"消失"。
 */
function resolveCanvasEditingTemplate(
  templates: Template[],
  templateIndex: number,
  templateId: string
): Template | null {
  if (!templates.length) return null;
  if (templateId) {
    const sub = findTemplateByIdInTree(templates, templateId);
    if (sub) return sub;
  }
  return templates[templateIndex] ?? null;
}

// 20260108-开发：标记是否已从后台加载数据
let isLoadedFromServer = false;

/**
 * 20260913-chenweihua-单一渲染入口状态：
 * - pending：数据先到、canvas 未就绪时登记，canvas 就绪后 flush 一次
 * - paintSerial + paintToken：全局串行灌画布；新请求使旧 token 失效，避免多页并行 clear/load
 * - canvasBoundKey：canvas 当前内容对应的页；saveCurrentCanvas 仅在绑定一致时回写，防切页错写
 */
type PendingCanvasRender = false | 'top' | string;
let pendingCanvasRender: PendingCanvasRender = false;
let paintSerial: Promise<void> = Promise.resolve();
let paintToken = 0;
/** 正在执行的灌画布任务数（clear/load 期间 >0） */
let paintInFlight = 0;
/** 最近一次请求灌入的页 key；过期任务对照此值丢弃 */
let latestPaintRequestKey: string | null = null;
/** canvas 已成功灌入的页 key：`top:{id}` / `id:{id}` */
let canvasBoundKey: string | null = null;
/** 20260913-chenweihua-切页懒加载 in-flight，避免同页并发重复请求 */
const pageObjectsLoadInflight = new Map<string, Promise<boolean>>();

function resetDesignCanvasPaintState() {
  pendingCanvasRender = false;
  paintToken += 1;
  paintInFlight = 0;
  latestPaintRequestKey = null;
  canvasBoundKey = null;
  pageObjectsLoadInflight.clear();
}

function resolveStorePaintKey(templates: Template[], templateIndex: number, templateId: string): string | null {
  if (templateId) return `id:${templateId}`;
  const top = templates[templateIndex];
  if (!top) return null;
  return `top:${top.id || templateIndex}`;
}

function isPaintStillCurrent(token: number, paintKey: string): boolean {
  return token === paintToken && latestPaintRequestKey === paintKey;
}

function canvasHasWorkSpace(canvas: any): boolean {
  return Boolean(canvas?.getObjects?.().some((o: any) => o?.id === WorkSpaceDrawType));
}

/**
 * 20260913-chenweihua-loadFromJSON；参考线 fromObject 异常时去掉 ReferenceLine 再灌，避免整页失败只剩棋盘格
 */
async function loadTemplateJsonOntoCanvas(canvas: any, page: Template, caller: string): Promise<void> {
  try {
    await canvas.loadFromJSON(page);
  } catch (err) {
    const objs = Array.isArray(page.objects) ? page.objects : [];
    const withoutRef = objs.filter((o: any) => {
      const t = String(o?.type || '').toLowerCase();
      return t !== 'referenceline';
    });
    if (withoutRef.length === objs.length) {
      throw err;
    }
    devError(`[${caller}] loadFromJSON 失败，去掉 ReferenceLine 后重试`, err);
    await canvas.loadFromJSON({ ...page, objects: withoutRef });
  }
}

/**
 * 20260913-chenweihua-clear 之后若任务被顶替/失败，补回工作区，避免「右侧图层有、画布中央白块没了」
 */
function recoverWorkSpaceIfCanvasEmpty(canvas: any, page: Template, caller: string) {
  if (!canvas || canvasHasWorkSpace(canvas)) return;
  ensureWorkSpaceInTemplate(page, caller, { repairAllMissingIds: true });
  ensureWorkspaceFabricOnCanvasIfMissing(canvas, page, caller, {
    paintInFlight: paintInFlight > 0,
    silentIfEmptyDuringPaint: true
  });
  if (typeof canvas.requestRenderAll === 'function') {
    canvas.requestRenderAll();
  } else {
    canvas.renderAll?.();
  }
}

/**
 * 20260913-chenweihua-全局串行执行灌画布；token 过期则跳过。
 * work 返回 true 表示已成功灌入，才更新 canvasBoundKey。
 * 注意：不要在入队时清空 canvasBoundKey——须等 work 内即将 clear 再解绑，
 * 否则拉页失败/被顶替时会出现「画布仍是旧页但无法 saveCurrentCanvas」。
 */
function enqueueCanvasPaint(paintKey: string, work: (token: number) => Promise<boolean>): Promise<void> {
  const myToken = ++paintToken;
  latestPaintRequestKey = paintKey;
  const job = async () => {
    if (!isPaintStillCurrent(myToken, paintKey)) return;
    paintInFlight += 1;
    try {
      const applied = await work(myToken);
      if (applied && isPaintStillCurrent(myToken, paintKey)) {
        canvasBoundKey = paintKey;
      }
    } catch (err) {
      if (isPaintStillCurrent(myToken, paintKey)) {
        canvasBoundKey = null;
      }
      throw err;
    } finally {
      paintInFlight -= 1;
    }
  };
  const run = paintSerial.then(job, job);
  paintSerial = run.catch(() => {});
  return run;
}

/** 20260913-chenweihua-供 useCanvas 判断是否在 clear/load 中，避免 object:removed 抢补工作区 */
export function isDesignCanvasPaintInFlight(): boolean {
  return paintInFlight > 0;
}

/** 20260913-chenweihua-当前画布是否已绑定 store 当前页（initTemplate 避免与 flushPending 双灌） */
export function isCanvasBoundToCurrentPage(): boolean {
  const store = useTemplatesStore();
  const key = resolveStorePaintKey(store.templates, store.templateIndex, store.templateId);
  return Boolean(key && canvasBoundKey === key);
}

/** 20260913-chenweihua-全量保存串行队列，防止旧快照后返回软删新页 */
let saveSerial: Promise<unknown> = Promise.resolve();

function enqueueDesignSave<T>(work: () => Promise<T>): Promise<T> {
  const run = saveSerial.then(work, work);
  saveSerial = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

/**
 * 2026-09-16 chenweihua：入队瞬间冻结页面树，供本次 save 专用。
 * 避免 await 期间又拖层级，旧请求用到半新半旧树，刷新后偶发层级错乱。
 */
function cloneTemplatesForSave(list: Template[]): Template[] {
  try {
    return JSON.parse(JSON.stringify(list)) as Template[];
  } catch {
    return list.map(t => ({
      ...t,
      children: t.children ? cloneTemplatesForSave(t.children as Template[]) : undefined
    }));
  }
}

export type DesignSaveOptions = {
  /** 后台保存成功后的文字提示；不传则不弹成功（画布自动保存等静默） */
  successTip?: string;
  /** 指定本次落库的树；默认入队时从 store 冻结快照 */
  templatesSnap?: Template[];
};

/**
 * 20260913-chenweihua-若页为 meta 占位则 getDesignPage 灌入 objects；已加载则直接 true
 */
async function loadPageObjectsIntoTemplate(page: Template): Promise<boolean> {
  const t = page as any;
  if (t.objectsLoaded !== false) {
    return true;
  }
  const pageId = page.id;
  if (!pageId) {
    return false;
  }
  const existing = pageObjectsLoadInflight.get(pageId);
  if (existing) {
    return existing;
  }
  const task = (async () => {
    try {
      performanceMonitor.start('api.getDesignPage', { pageId });
      const response = await getDesignPage(pageId);
      performanceMonitor.end('api.getDesignPage');
      if (!isBizSuccess(response) || !response.data) {
        devError('[ensurePageObjectsLoaded] 拉取失败', pageId, bizErrorMessage(response));
        return false;
      }
      const remote = response.data as any;
      let objects = remote.objects;
      if (typeof objects === 'string') {
        try {
          objects = JSON.parse(objects);
        } catch {
          objects = [];
        }
      }
      if (!Array.isArray(objects)) {
        objects = [];
      }
      t.objects = objects;
      if (remote.backgroundImage != null) {
        t.backgroundImage =
          typeof remote.backgroundImage === 'string'
            ? (() => {
                try {
                  return JSON.parse(remote.backgroundImage);
                } catch {
                  return remote.backgroundImage;
                }
              })()
            : remote.backgroundImage;
      }
      if (typeof remote.width === 'number') t.width = remote.width;
      if (typeof remote.height === 'number') t.height = remote.height;
      if (remote.zoom != null) t.zoom = Number(remote.zoom) || t.zoom;
      if (remote.clip != null) t.clip = remote.clip;
      if (remote.name) t.name = remote.name;
      applyPageExtraToTemplate(page, remote.extraJson ?? remote.extra_json);
      t.objectsLoaded = true;
      normalizeTemplateObjects(page);
      ensureWorkSpaceInTemplate(page, 'ensurePageObjectsLoaded', { repairAllMissingIds: true });
      return true;
    } catch (e) {
      devError('[ensurePageObjectsLoaded] 异常', pageId, e);
      return false;
    } finally {
      pageObjectsLoadInflight.delete(pageId);
    }
  })();
  pageObjectsLoadInflight.set(pageId, task);
  return task;
}

/**
 * 20260913-chenweihua-单页拉齐 objects（缩略图空闲生成用，不递归子树）
 */
export async function ensurePageObjectsLoaded(page: Template): Promise<boolean> {
  return loadPageObjectsIntoTemplate(page);
}

/**
 * 20260913-chenweihua-复制页面前：递归拉齐 objects，避免 meta 占位被 INSERT 成空白页
 */
export async function ensureTemplateTreeObjectsLoaded(page: Template): Promise<boolean> {
  if (!(await loadPageObjectsIntoTemplate(page))) {
    return false;
  }
  const children = page.children;
  if (Array.isArray(children) && children.length > 0) {
    for (const child of children) {
      if (!(await ensureTemplateTreeObjectsLoaded(child as Template))) {
        return false;
      }
    }
  }
  return true;
}

/**
 * 20260913-chenweihua-loadFromJSON 后统一后处理（工作区去重 / evented / 内嵌文字关联 / 永久锁）
 * 合并原 renderTemplate 与 initTemplate 中的遍历，保证单一入口不丢嵌套文字能力
 */
function applyPostLoadCanvasFixes(canvas: any, caller: string) {
  // 20260913-chenweihua-先规范化几何 number，再算包围盒/居中（日志曾出现 left:"0" → "0"+clip="07.55"）
  normalizeCanvasObjectsGeometry(canvas, caller);

  const objects = canvas.getObjects() as any[];

  const workspaceObjects = objects.filter((obj: any) => obj.id === WorkSpaceDrawType);
  if (workspaceObjects.length > 1) {
    devLog(`[${caller}] 检测到 ${workspaceObjects.length} 个重复工作区，删除多余`);
    for (let i = 1; i < workspaceObjects.length; i++) {
      canvas.remove(workspaceObjects[i]);
    }
  }

  const objs = canvas.getObjects() as any[];
  objs.forEach((obj: any) => {
    if (obj.id === WorkSpaceDrawType) return;
    if (!obj.id?.includes('WorkSpace')) {
      obj.set({ evented: true });
      if (obj.type?.toLowerCase() === 'businesscontainer') {
        obj.evented = true;
      }

      const objType = obj.type?.toLowerCase();
      if (objType === 'rect' || objType === 'businesscontainer') {
        const center = obj.getCenterPoint();
        const objWidth = (obj.width || 100) * (obj.scaleX || 1);
        const objHeight = (obj.height || 100) * (obj.scaleY || 1);
        objs.forEach((textObj: any) => {
          if (textObj.type === 'i-text' && !textObj._parentRestored) {
            const textLeft = textObj.left || 0;
            const textTop = textObj.top || 0;
            const inRangeX = Math.abs(textLeft - center.x) < objWidth / 2 + 20;
            const inRangeY = Math.abs(textTop - center.y) < objHeight / 2 + 20;
            if (inRangeX && inRangeY) {
              obj._shapeTextObj = textObj;
              textObj._parentRestored = true;
              textObj.set({
                selectable: false,
                evented: false,
                hasControls: false,
                hasBorders: false
              });
            }
          }
        });
      }
    }
  });

  objs.forEach((obj: any) => {
    if (obj.type === 'i-text' && !obj._parentRestored) {
      if (obj.originX === 'center' && obj.originY === 'center') {
        obj.set({
          selectable: false,
          evented: false,
          hasControls: false,
          hasBorders: false
        });
      }
    }
  });

  enforceWorkSpaceDrawTypePermanentLock(canvas);
}

/**
 * 20260913-chenweihua-canvas 就绪后消费 pending（由 useCanvas.initEditor 调用）
 */
export function flushPendingDesignCanvasRender(): Promise<void> | undefined {
  const store = useTemplatesStore();
  if (pendingCanvasRender === 'top') {
    pendingCanvasRender = false;
    return store.renderTemplate();
  }
  if (typeof pendingCanvasRender === 'string' && pendingCanvasRender) {
    const id = pendingCanvasRender;
    pendingCanvasRender = false;
    return store.renderTemplateById(id);
  }
  return undefined;
}
// 20260109-开发：标记后台数据加载是否成功（用于控制是否允许新建页面）
let isServerDataLoaded = false;

// 20260329-Claude-性能优化，携带放缩时 modifedElement 高频调用（30娆/秒），但
// 每次都执行 toObject 序列化（expensive）， addHistorySnapshot（已有 debounce 10ms）。
// 将序列化结果缓存，只在 debounce 窗口结束后做一次怏速存储，除拖拽期间大量冗余序列化。
let _pendingModifyData: Snapshot | null = null;
let _modifySnapshotTimer: ReturnType<typeof setTimeout> | null = null;
const MODIFY_SNAPSHOT_DEBOUNCE = 100; // 100ms 内合并为一次历史记录
async function flushModifySnapshot() {
  if (!_pendingModifyData) return;
  const data = _pendingModifyData;
  _pendingModifyData = null;
  if (_modifySnapshotTimer) {
    clearTimeout(_modifySnapshotTimer);
    _modifySnapshotTimer = null;
  }
  // 延迟 import 避免循环依赖，template.ts → store/index.ts → snapshot.ts
  const { useSnapshotStore } = await import('./snapshot');
  useSnapshotStore().addSnapshot(data);
}

// 20260108-开发：移除localStorage加载，改为从后台API加载
// 初始化时使用默认模板，后续通过 loadFromServer 加载后台数据

interface UpdateElementData {
  id: string | string[];
  left?: number;
  top?: number;
  props: Partial<CanvasElement>;
}

export interface TemplatesState {
  templateId: string;
  // 20260821-陈伟华-当前设计数据所属项目ID（空表示全局编辑器），加载/保存时一并携带
  projectId: string;
  templates: Template[];
  templateIndex: number;
  templateCanvas: Map<string, StaticCanvas>;
  // 20260109-开发：正在编辑的用户模板ID（用于保存时更新模板数据）
  editingUserTemplateId: string;
  /** 打开用户模板时缓存元素数据，供"存模板"表与增量保存合并 */
  editingUserTemplateSnapshot: {
    category?: string;
    isPublic?: string;
    preview?: string;
    description?: string;
    extraJson?: string | null;
  } | null;
  // 20260109-开发：后台数据是否加载成功（用于控制是否允许新建页面）
  serverDataLoaded: boolean;
  /** 20260914-chenweihua-有未落库编辑，供离开页前提示 */
  editorDirty: boolean;
  // 20260109-开发：全局设置（单位模板等），持久化到后台
  globalSettings: {
    unitMode: number; // 单位模式，0=mm, 1=px, 2=%
    sizeMode: number; // 模板风格，0=名片, 1=单页, 2=自定义
    round: number; // 圆角尺寸
    diagonal: number; // 对角线尺寸
    opacity: number; // 透明度
    zoom: number; // 画布缩放比例
    showClip: boolean; // 显示裁剪线
    showSafe: boolean; // 显示安全线
    templateIndex: number; // 当前模板索引
    // 20260317-开发：网格对齐设置，持久化到后台
    gridEnabled: boolean; // 是否启用网格对齐
    gridSize: number; // 网格大小
    gridVisible: boolean; // 网格线是否可见
    gridStyle: 'dashed' | 'solid'; // 网格线样式
    gridColor: string; // 网格线颜色
  };
  // 20260109-开发：用户偏好设置，持久化到后台
  userPreferences: {
    recentGrids: string[][]; // 最近使用的网格颜色
    gridColorSelf: string[][]; // 自定义网格颜色
    tourCompleted: boolean; // 新手引导是否已完成
    pageCounter: number; // 20260109-开发：页面计数器（用于生成页面名称）
    recentColors: string[]; // 20260109-开发：最近使用的颜色
    /** 20260914-chenweihua-页面版本自动保存间隔（分钟），按项目进 workspace */
    pageVersionAutoIntervalMin?: number;
  };
}

export const useTemplatesStore = defineStore('Templates', {
  state: (): TemplatesState => ({
    // theme: theme, // 主题风格
    templateId: '',
    // 20260821-陈伟华-当前项目ID（由 /design/editor/:projectId 路由注入）
    projectId: '',
    templates: [], // 20260109-开发：初始为空，必须从后台加载成功后才有数据
    templateIndex: 0, // 当前页面索引
    templateCanvas: new Map(),
    // 20260109-开发：正在编辑的用户模板ID
    editingUserTemplateId: '',
    editingUserTemplateSnapshot: null,
    // 20260109-开发：后台数据是否加载成功
    serverDataLoaded: false,
    editorDirty: false,
    // 20260109-开发：全局设置，持久化到后台
    globalSettings: {
      unitMode: 1, // 默认px
      sizeMode: 0, // 默认名片
      round: 0, // 默认无圆角
      diagonal: 18, // 默认对角线尺寸
      opacity: 0.1, // 默认透明度
      zoom: 1, // 默认缩放比例
      showClip: false, // 默认不显示裁剪线
      showSafe: false, // 默认不显示安全线
      templateIndex: 0, // 默认第一个模板
      // 20260317-开发：网格对齐设置默认值
      gridEnabled: false, // 默认关闭网格对齐
      gridSize: 10, // 默认网格大小10px
      gridVisible: false, // 默认不显示网格线
      gridStyle: 'dashed', // 默认虚线样式
      gridColor: '#e0e0e0' // 默认灰色
    },
    // 20260109-开发：用户偏好设置，持久化到后台
    userPreferences: {
      recentGrids: [], // 最近使用的网格颜色
      gridColorSelf: [], // 自定义网格颜色
      tourCompleted: false, // 新手引导未完成
      pageCounter: 0, // 20260109-开发：页面计数器
      recentColors: [], // 20260109-开发：最近使用的颜色
      pageVersionAutoIntervalMin: 5 // 20260914-chenweihua-版本自动保存默认 5 分钟
    }
    // fixedRatio: false, // 固定比例
    // slideUnit: 'mm', // 尺寸单位
    // slideName: '', // 模板名称
    // slideId: '', // 模板id
  }),

  getters: {
    currentTemplate(state) {
      return resolveCanvasEditingTemplate(state.templates, state.templateIndex, state.templateId) as Template | null;
    },

    currentTemplateWidth(state) {
      const t = resolveCanvasEditingTemplate(state.templates, state.templateIndex, state.templateId);
      if (!t) return 1920;
      return t.width / t.zoom;
    },

    currentTemplateHeight(state) {
      const t = resolveCanvasEditingTemplate(state.templates, state.templateIndex, state.templateId);
      if (!t) return 1080;
      return t.height / t.zoom;
    }

    // currentTemplateElement(state) {
    //   const currentTemplate = state.templates[state.templateIndex]
    //   const [ canvas ] = useCanvas()
    //   const activeObject = canvas.getActiveObject() as CanvasElement
    //   return currentTemplate.objects.filter(ele => ele.id === activeObject.id)[0]
    // }
  },

  actions: {
    async renderTemplate() {
      const [canvas] = useCanvas();
      if (!canvas) {
        // 20260913-chenweihua-数据先于 canvas：登记 pending，initEditor 里 flush 一次，避免丢渲染
        pendingCanvasRender = 'top';
        devDebug('[renderTemplate] Canvas 未就绪，已登记 pending');
        return;
      }

      const topPage = this.templates[this.templateIndex];
      if (!topPage) {
        canvas.clear();
        if (typeof (canvas as any).clearGridState === 'function') (canvas as any).clearGridState();
        canvasBoundKey = null;
        return;
      }

      const paintKey = `top:${topPage.id || this.templateIndex}`;
      const pageRef = topPage;

      try {
        await enqueueCanvasPaint(paintKey, async token => {
          // 顶层切页：store 已指向其它页则丢弃
          if (resolveStorePaintKey(this.templates, this.templateIndex, this.templateId) !== paintKey) {
            return false;
          }
          if ((pageRef as any).objectsLoaded === false) {
            const ok = await loadPageObjectsIntoTemplate(pageRef);
            if (!ok) {
              ElMessage.error('页面数据加载失败，请重试');
              return false;
            }
          }
          if (!isPaintStillCurrent(token, paintKey)) return false;
          if (resolveStorePaintKey(this.templates, this.templateIndex, this.templateId) !== paintKey) {
            return false;
          }

          // 20260913-chenweihua-安全优化：字体就绪与准备工作并行，超时继续；不改 loadFromJSON 语义
          const fontsReady = waitDocumentFontsReady(800);
          const objectCount = pageRef.objects?.length;
          const paintLoading = openLargePagePaintLoading(objectCount);
          performanceMonitor.start('renderTemplate.loadFromJSON', {
            objectCount,
            paintKey
          });
          const prevRenderOnAddRemove = (canvas as any).renderOnAddRemove;
          try {
            const { initCommon } = useCommon();
            const { setCanvasSize, setCanvasTransform } = useCanvasScale();
            const fabricStore = useFabricStore();
            const gs = pageRef.gridSettings;
            if (gs) {
              fabricStore.gridEnabled = gs.gridEnabled;
              // 2026-09-16 chenweihua：历史/接口可能把 gridSize 存成字符串，ElInputNumber 要求 number
              const size = Number(gs.gridSize);
              fabricStore.gridSize = Number.isFinite(size) && size > 0 ? size : 10;
              fabricStore.gridVisible = gs.gridVisible;
              fabricStore.gridStyle = gs.gridStyle;
              fabricStore.gridColor = gs.gridColor;
            } else {
              fabricStore.gridEnabled = false;
              fabricStore.gridVisible = false;
              fabricStore.gridSize = 10;
              fabricStore.gridStyle = 'dashed';
              fabricStore.gridColor = '#e0e0e0';
            }

            // 即将改写 canvas：先解除绑定，避免半成品被 saveCurrentCanvas 写回
            canvasBoundKey = null;
            canvas.clear();
            if (typeof (canvas as any).clearGridState === 'function') (canvas as any).clearGridState();

            ensureWorkSpaceInTemplate(pageRef as Template, 'renderTemplate', { repairAllMissingIds: true });

            await fontsReady;
            if (!isPaintStillCurrent(token, paintKey)) return false;

            (canvas as any).renderOnAddRemove = false;
            await loadTemplateJsonOntoCanvas(canvas, pageRef as Template, 'renderTemplate');
            if (!isPaintStillCurrent(token, paintKey)) {
              // 20260913-chenweihua-已 clear 后被顶替：只要画布空就补工作区，不依赖 latest 是否仍等于本 key
              recoverWorkSpaceIfCanvasEmpty(canvas, pageRef, 'renderTemplate.stale');
              return false;
            }
            if (resolveStorePaintKey(this.templates, this.templateIndex, this.templateId) !== paintKey) {
              recoverWorkSpaceIfCanvasEmpty(canvas, pageRef, 'renderTemplate.keyMismatch');
              return false;
            }

            ensureWorkspaceFabricOnCanvasIfMissing(canvas, pageRef as Template, 'renderTemplate');
            ensureFabricObjectsHaveId(canvas, pageRef as Template, 'renderTemplate');
            applyPostLoadCanvasFixes(canvas, 'renderTemplate');

            // 20260913-chenweihua-库有 objects 但画布仍空：补工作区并落盘，避免首屏棋盘格「像没加载」
            const storeObjectCount = Array.isArray(pageRef.objects) ? pageRef.objects.length : 0;
            const canvasObjectCount = canvas.getObjects?.()?.length ?? 0;
            if (storeObjectCount > 0 && canvasObjectCount === 0) {
              recoverWorkSpaceIfCanvasEmpty(canvas, pageRef, 'renderTemplate.emptyAfterLoad');
              void import('@/views/design/utils/designAudit').then(({ reportWorkSpaceLost }) => {
                void reportWorkSpaceLost({
                  trigger: 'renderTemplate.emptyAfterLoad',
                  paintKey,
                  pageId: pageRef.id,
                  storeObjectCount,
                  canvasObjectCount: canvas.getObjects?.()?.length ?? 0
                });
              });
            } else if (storeObjectCount > 0 && !canvasHasWorkSpace(canvas)) {
              recoverWorkSpaceIfCanvasEmpty(canvas, pageRef, 'renderTemplate.missingWorkSpace');
            }

            this.setObjectFilter(pageRef.objects as CanvasElement[]);
            setCanvasSize();
            initCommon();

            // 20260913-chenweihua-切页后必须按工作区重新居中，否则沿用旧视口会像「白块消失」
            try {
              setCanvasTransform();
            } catch (e) {
              devDebug('[renderTemplate] setCanvasTransform 失败', e);
            }

            if (typeof (canvas as any).requestRenderAll === 'function') {
              canvas.requestRenderAll();
            } else {
              canvas.renderAll();
            }

            if (canvas.gridSize !== undefined) {
              canvas.gridSize = fabricStore.gridSize;
              canvas.gridStyle = fabricStore.gridStyle;
              canvas.gridColor = fabricStore.gridColor;
              canvas.gridEnabled = fabricStore.gridEnabled;
              canvas.gridVisible = fabricStore.gridVisible;
            }

            this.templateId = '';
            maybeHintSplitLargePage(objectCount);
            // 异步健康检查：飞出视口会自动居中；仍异常则弹框
            void import('@/views/design/utils/workSpaceMonitor').then(
              ({ checkWorkSpaceAfterPaint, ensureWorkSpaceMonitor }) => {
                ensureWorkSpaceMonitor(canvas);
                void checkWorkSpaceAfterPaint(canvas, `renderTemplate:${paintKey}`);
              }
            );
            return true;
          } catch (loadErr) {
            recoverWorkSpaceIfCanvasEmpty(canvas, pageRef, 'renderTemplate.loadError');
            throw loadErr;
          } finally {
            paintLoading?.close();
            (canvas as any).renderOnAddRemove = prevRenderOnAddRemove;
            performanceMonitor.end('renderTemplate.loadFromJSON');
          }
        });
      } catch (err) {
        devError('渲染模板失败', err);
      }
    },

    // 通过 ID 渲染模板（支持子页面）
    async renderTemplateById(templateId: string) {
      const [canvas] = useCanvas();
      if (!canvas) {
        pendingCanvasRender = templateId;
        devDebug('[renderTemplateById] Canvas 未就绪，已登记 pending');
        return;
      }

      try {
        const findTemplate = (list: Template[]): Template | undefined => {
          for (const item of list) {
            if (item.id === templateId) return item;
            if (item.children) {
              const found = findTemplate(item.children);
              if (found) return found;
            }
          }
        };

        const template = findTemplate(this.templates);
        if (!template) {
          devError('未找到模板', templateId);
          return;
        }

        const paintKey = `id:${templateId}`;
        // 子页渲染完成前 templateId 可能仍是旧值，过期判定只靠 paintToken / latestPaintRequestKey
        await enqueueCanvasPaint(paintKey, async token => {
          if ((template as any).objectsLoaded === false) {
            const ok = await loadPageObjectsIntoTemplate(template);
            if (!ok) {
              ElMessage.error('页面数据加载失败，请重试');
              return false;
            }
          }
          if (!isPaintStillCurrent(token, paintKey)) return false;

          // 20260913-chenweihua-安全优化：字体与准备并行；大页仅 UX 提示
          const fontsReady = waitDocumentFontsReady(800);
          const objectCount = template.objects?.length;
          const paintLoading = openLargePagePaintLoading(objectCount);
          performanceMonitor.start('renderTemplateById.loadFromJSON', {
            objectCount,
            paintKey
          });

          ensureWorkSpaceInTemplate(template, 'renderTemplateById', { repairAllMissingIds: true });

          const { initCommon } = useCommon();
          const { setCanvasSize, setCanvasTransform } = useCanvasScale();
          const prevRenderOnAddRemove = (canvas as any).renderOnAddRemove;
          try {
            // 即将改写 canvas：先解除绑定，避免半成品被 saveCurrentCanvas 写回
            canvasBoundKey = null;
            canvas.clear();
            (canvas as any).renderOnAddRemove = false;
            await fontsReady;
            if (!isPaintStillCurrent(token, paintKey)) return false;
            await loadTemplateJsonOntoCanvas(canvas, template, 'renderTemplateById');
            if (!isPaintStillCurrent(token, paintKey)) {
              recoverWorkSpaceIfCanvasEmpty(canvas, template, 'renderTemplateById.stale');
              return false;
            }

            ensureWorkspaceFabricOnCanvasIfMissing(canvas, template, 'renderTemplateById');
            ensureFabricObjectsHaveId(canvas, template, 'renderTemplateById');
            applyPostLoadCanvasFixes(canvas, 'renderTemplateById');

            // 20260913-chenweihua-与 renderTemplate 相同：灌入后空画布兜底
            const storeObjectCount = Array.isArray(template.objects) ? template.objects.length : 0;
            const canvasObjectCount = canvas.getObjects?.()?.length ?? 0;
            if (storeObjectCount > 0 && canvasObjectCount === 0) {
              recoverWorkSpaceIfCanvasEmpty(canvas, template, 'renderTemplateById.emptyAfterLoad');
              void import('@/views/design/utils/designAudit').then(({ reportWorkSpaceLost }) => {
                void reportWorkSpaceLost({
                  trigger: 'renderTemplateById.emptyAfterLoad',
                  paintKey,
                  pageId: template.id,
                  storeObjectCount,
                  canvasObjectCount: canvas.getObjects?.()?.length ?? 0
                });
              });
            } else if (storeObjectCount > 0 && !canvasHasWorkSpace(canvas)) {
              recoverWorkSpaceIfCanvasEmpty(canvas, template, 'renderTemplateById.missingWorkSpace');
            }

            this.setObjectFilter(template.objects as CanvasElement[]);
            setCanvasSize();
            initCommon();
            try {
              setCanvasTransform();
            } catch (e) {
              devDebug('[renderTemplateById] setCanvasTransform 失败', e);
            }
            if (typeof (canvas as any).requestRenderAll === 'function') {
              canvas.requestRenderAll();
            } else {
              canvas.renderAll();
            }
            this.templateId = templateId;
            maybeHintSplitLargePage(objectCount);
            void import('@/views/design/utils/workSpaceMonitor').then(
              ({ checkWorkSpaceAfterPaint, ensureWorkSpaceMonitor }) => {
                ensureWorkSpaceMonitor(canvas);
                void checkWorkSpaceAfterPaint(canvas, `renderTemplateById:${paintKey}`);
              }
            );
            return true;
          } catch (loadErr) {
            recoverWorkSpaceIfCanvasEmpty(canvas, template, 'renderTemplateById.loadError');
            throw loadErr;
          } finally {
            paintLoading?.close();
            (canvas as any).renderOnAddRemove = prevRenderOnAddRemove;
            performanceMonitor.end('renderTemplateById.loadFromJSON');
          }
        });
      } catch (err) {
        devError('渲染模板失败', err);
      }
    },

    async renderElement() {
      const [canvas] = useCanvas();
      const tpl = this.currentTemplate;
      if (!tpl) return;
      const { initCommon } = useCommon();
      const { setCanvasSize } = useCanvasScale();
      const mainStore = useMainStore();
      canvas.discardActiveObject();
      mainStore.setCanvasObject(undefined);
      ensureWorkSpaceInTemplate(tpl as Template, 'renderElement', { repairAllMissingIds: true });
      await canvas.loadFromJSON(tpl);
      ensureWorkspaceFabricOnCanvasIfMissing(canvas, tpl as Template, 'renderElement');
      // 第一层防护：loadFromJSON 后渲染上可能会漏 id 的对象补 nanoid
      ensureFabricObjectsHaveId(canvas, tpl as Template, 'renderElement');

      // 20260321-开发：修复重复工作区问题：检查并删除重复的工作区对象，只保留第一个
      const workspaceObjects = canvas.getObjects().filter((obj: any) => obj.id === WorkSpaceDrawType);
      if (workspaceObjects.length > 1) {
        devLog(
          `[renderElement] 检测到 ${workspaceObjects.length} 个重复的工作区对象，已删除多余的 ${workspaceObjects.length - 1} 个`
        );
        // 保留第一个，删除其余的
        for (let i = 1; i < workspaceObjects.length; i++) {
          canvas.remove(workspaceObjects[i]);
        }
      }

      setCanvasSize();
      initCommon();
      enforceWorkSpaceDrawTypePermanentLock(canvas);
    },

    modifedElement(target: FabricObject, options: Record<string, any>) {
      const [canvas] = useCanvas();
      const proxyEl: any = this.currentTemplate?.objects?.find(i => i.id === target.id);

      // 20260329-Claude：立即更新 UI，保存拖拽流畅
      target.set({ ...options });
      if (proxyEl) {
        Object.keys(options).forEach(key => {
          if (key in proxyEl) {
            proxyEl[key] = options[key];
          }
        });
      }
      if (options.filters) {
        (target as FabricImage).applyFilters();
      }
      canvas.setActiveObject(target);
      canvas.renderAll();

      // 20260329-Claude：节流历史快照，100ms 内合并，toObject 序列化只在最后做一次
      const index = canvas._objects.findIndex(item => item.id === target.id);
      _pendingModifyData = {
        type: SnapshotType.MODIFY,
        index,
        target: target.toObject(propertiesToInclude),
        tid: this.templateId
      };
      if (!_modifySnapshotTimer) {
        _modifySnapshotTimer = setTimeout(() => {
          _modifySnapshotTimer = null;
          flushModifySnapshot();
        }, MODIFY_SNAPSHOT_DEBOUNCE);
      }
    },

    addElement(target: FabricObject) {
      const [canvas] = useCanvas();
      const { addHistorySnapshot } = useHistorySnapshot();
      const data: Snapshot = {
        type: SnapshotType.ADD,
        index: canvas._objects.indexOf(target),
        target: target.toObject(propertiesToInclude),
        tid: this.templateId
      };
      addHistorySnapshot(data);
    },

    groupElement(target: FabricObject, objects: FabricObject[]) {
      const [canvas] = useCanvas();
      const { addHistorySnapshot } = useHistorySnapshot();
      const data: Snapshot = {
        type: SnapshotType.GROUP,
        index: canvas._objects.indexOf(target),
        target: target.toObject(propertiesToInclude),
        objects: objects.map(item => item.toObject(propertiesToInclude)),
        tid: this.templateId
      };
      addHistorySnapshot(data);
    },

    ungroupElement() {},

    deleteElement(target: FabricObject) {
      // 防止删除工作区
      if ((target as any).id === 'WorkSpaceDrawType') {
        return;
      }
      const [canvas] = useCanvas();
      const { addHistorySnapshot } = useHistorySnapshot();
      const data: Snapshot = {
        type: SnapshotType.DELETE,
        index: canvas._objects.indexOf(target),
        target: target.toObject(propertiesToInclude),
        tid: this.templateId
      };
      canvas.remove(target);
      canvas.renderAll();
      addHistorySnapshot(data);
    },

    setClip(clip: number) {
      const { addHistorySnapshot } = useHistorySnapshot();
      this.templates.forEach(template => {
        template.clip = clip;
      });
      // 20260108-开发：保存到后台
      this.saveToServer();
    },

    setSize(width: number, height: number, zoom: number) {
      const { initCommon } = useCommon();
      const { addHistorySnapshot } = useHistorySnapshot();
      this.templates.forEach(template => {
        normalizeTemplateTree(template, 'setSize');
        template.width = width;
        template.height = height;
        template.zoom = zoom;
        const objs = template.objects as CanvasElement[];
        if (Array.isArray(objs)) {
          objs
            .filter(item => item.id === WorkSpaceDrawType)
            .map(ele => {
              ele.width = width / zoom;
              ele.height = height / zoom;
            });
        }
      });
      initCommon();
      // 20260108-开发：保存到后台
      this.saveToServer();
    },

    setObjectFilter(objects: CanvasElement[]) {
      objects.forEach(ele => {
        if (ele.type.toLowerCase() === ElementNames.IMAGE) {
          this.setImageFilter(ele as ImageElement);
          // this.setImageMask(ele as ImageElement)
        }
        if (ele.type.toLowerCase() === ElementNames.GROUP) {
          this.setObjectFilter((ele as GroupElement).objects as CanvasElement[]);
        }
      });
    },

    // 从渲染同步模板数据（去除网格线后调用）
    syncTemplateFromCanvas() {
      const [canvas] = useCanvas();
      const tpl = this.currentTemplate;
      if (!tpl || !canvas) return;

      // 2026-09-16 chenweihua：切页 clear / 灌画布未完成时画布为空或不稳定，禁止同步，否则空 objects 盖模板并误报丢失
      const painting = isDesignCanvasPaintInFlight();
      const canvasLen = canvas.getObjects?.()?.length ?? 0;
      if (painting || canvasLen === 0) {
        console.info('[syncTemplateFromCanvas] skip', {
          painting,
          canvasLen,
          templateId: tpl.id,
          objectsLoaded: (tpl as any).objectsLoaded
        });
        return;
      }

      // 2026-09-15 chenweihua：同步前去掉选中临时 fill，避免高亮色进 JSON；写完再按选中恢复高亮
      clearSelectionFillHighlight();
      // 同步前静默确保画布有工作区
      ensureWorkspaceFabricOnCanvasIfMissing(canvas, tpl, 'syncTemplateFromCanvas', {
        paintInFlight: false,
        silentIfEmptyDuringPaint: true
      });
      const currentObjects = canvas.getObjects();
      const filteredObjects = currentObjects.filter((obj: any) => !isPersistedGridLine(obj));
      const serialized = filteredObjects
        .map(obj => {
          try {
            return obj.toObject(propertiesToInclude);
          } catch {
            return null;
          }
        })
        .filter(Boolean) as any[];
      ensureSerializedHasWorkspace(serialized, tpl, 'syncTemplateFromCanvas');
      // 第三层防护：写库前确保 serialized 中每个对象都有 id
      ensureSerializedHasId(serialized, 'syncTemplateFromCanvas');
      normalizeWorkSpaceDrawLocksInSerialized(serialized);
      tpl.objects = serialized as any;
      syncSelectionFillHighlight(canvas.getActiveObject() as any);
    },

    setImageFilter(image: ImageElement) {
      if (!image.pixiFilters) return;
      const [pixi] = usePixi();
      pixi.postMessage({
        id: image.id,
        type: 'filter',
        src: image.src,
        pixiFilters: JSON.stringify(image.pixiFilters),
        width: image.width,
        height: image.height
      });
    },

    setImageMask(image: ImageElement) {
      if (!image.mask) return;
      const [pixi] = usePixi();
      pixi.postMessage({
        id: image.id,
        type: 'mask',
        src: image.src,
        mask: JSON.stringify(image.mask),
        width: image.width,
        height: image.height
      });
    },

    /**
     * 切换/替换当前设计页面数据
     * @param options.fromUserTemplate 为 true 时：不依赖设计工作区 getDesignData 是否成功（用户模板独立打开）
     * @param options.skipWorkspaceSave 为 true 时：应用后不触发 saveToServer，避免用户模板覆盖云端工作
     */
    async changeTemplate(
      template: Template | Template[],
      options?: { fromUserTemplate?: boolean; skipWorkspaceSave?: boolean }
    ): Promise<boolean> {
      const fromUser = Boolean(options?.fromUserTemplate);
      if (!this.serverDataLoaded && !fromUser) {
        ElMessage.warning('后台服务连接失败，无法操作。请检测后台服务是否正常运行，然后刷新页面重试。');
        return false;
      }

      // 用户模板独立模式：视为本地可编辑，解锁 PageTree/缩略图等。未连接正常。
      if (fromUser) {
        this.serverDataLoaded = true;
      }

      const { setCanvasTransform } = useCanvasScale();
      const templates = Array.isArray(template) ? template : [template];
      this.templates = templates;
      this.templateIndex = 0;
      await this.renderTemplate();
      setCanvasTransform();

      const skipSave = Boolean(options?.skipWorkspaceSave) || fromUser;
      if (!skipSave) {
        this.saveToServer();
      }
      return true;
    },

    /**
     * 20260327-开发。"使用此模板"：后台已 duplicate 出新用户模板记录后，先拉取设计工作区 getDesignData，
     * 再将该数据的 data 改为新顶层页加到 templates，避免整表被 changeTemplate 替换为一、仅一页"的现象
     */
    async appendUserTemplateFromDuplicate(userTemplateId: string): Promise<boolean> {
      await this.loadFromServer(true);
      if (!this.serverDataLoaded) {
        ElMessage.error('未加载设计工作区，无法插入模板页');
        return false;
      }
      try {
        const response = await getUserTemplateDetail(userTemplateId);
        if (!isBizSuccess(response) || !response.data) {
          ElMessage.error(bizErrorMessage(response, '获取模板失败'));
          return false;
        }
        const fullTemplate = response.data as any;
        const raw = fullTemplate.data ? JSON.parse(fullTemplate.data) : null;
        if (!raw) {
          ElMessage.error('模板数据为空');
          return false;
        }
        const pages: Template[] = Array.isArray(raw)
          ? raw.map(t => normalizeTemplateTree(validateTemplate({ ...t } as Template), 'appendUserTemplate'))
          : [normalizeTemplateTree(validateTemplate({ ...raw } as Template), 'appendUserTemplate')];

        for (const p of pages) {
          remapTemplateTreeForImport(p);
        }

        this.templates.push(...pages);
        this.templateIndex = this.templates.length - 1;
        this.templateId = '';
        this.editingUserTemplateId = userTemplateId;
        this.editingUserTemplateSnapshot = {
          category: fullTemplate.category,
          isPublic: fullTemplate.isPublic != null ? String(fullTemplate.isPublic) : '0',
          preview: fullTemplate.preview || '',
          description: fullTemplate.description || '',
          extraJson: fullTemplate.extraJson ?? fullTemplate.extra_json ?? null
        };

        const { setCanvasTransform } = useCanvasScale();
        await this.renderTemplate();
        setCanvasTransform();
        await this.saveToServerImmediate();
        return true;
      } catch (e: any) {
        devError('[TemplateStore] appendUserTemplateFromDuplicate', e);
        ElMessage.error(e?.message || '插入模板页失败');
        return false;
      }
    },

    // 20260111：应用模板到当前页面（保持页面ID不变，只替换内容）
    async applyTemplateToCurrentPage(templateData: Template | Template[]) {
      if (!this.serverDataLoaded) {
        ElMessage.warning('后台服务连接失败，无法操作。请检测后台服务是否正常运行，然后刷新页面重试。');
        return;
      }

      const { setCanvasTransform } = useCanvasScale();

      // 取模板的第一个页面内容
      const sourceTemplate = Array.isArray(templateData) ? templateData[0] : templateData;
      if (!sourceTemplate) {
        ElMessage.error('模板数据为空');
        return;
      }

      // 20260327-开发。"当前页"含子页：必须用 currentTemplate，不只能依靠 templateIndex
      const currentPage = this.currentTemplate;
      if (!currentPage) {
        ElMessage.error('当前页面不存在');
        return;
      }

      // 保持当前页面ID和名称，用模板内容替换
      const currentPageId = currentPage.id;
      const currentPageName = currentPage.name;

      // 清理原始内容，使用模板内容（保持页面ID不变，子页为树形索引，就地替换字段）
      Object.assign(currentPage, {
        ...sourceTemplate,
        id: currentPageId,
        name: currentPageName
      });

      await this.renderTemplate();
      setCanvasTransform();
      this.saveToServer();
    },

    setTemplates(templates: Template[], options?: DesignSaveOptions) {
      // 20260109-开发：后台数据未加载成功时禁止操作
      if (!this.serverDataLoaded) {
        ElMessage.warning('后台服务连接失败，无法操作。请检测后台服务是否正常运行，然后刷新页面重试。');
        return Promise.resolve(undefined);
      }

      this.templates = templates;
      // 20260108-开发：保存到后台；入队时冻结当前树，成功后可按 options.successTip 提示
      return this.saveToServer(options);
    },

    // 20260108-开发：从后端加载模板数据
    // 20260109-开发：扩展支持加载 globalSettings 和 userPreferences
    // 20260913-chenweihua-同标签内存预取 / 新窗口 sessionStorage 预取均可命中一次
    // 20260914-chenweihua-forceReload 必须走后台，禁止吃过期预取
    async loadFromServer(forceReload: boolean = false) {
      const projectKey = this.projectId || '';

      if (forceReload) {
        const { discardDesignerDataPreload } = await import('@/utils/preload');
        discardDesignerDataPreload(projectKey);
        isLoadedFromServer = false;
      } else {
        const cacheProjectId = window.__DESIGNER_DATA_CACHE_PROJECT_ID__;
        const memHit =
          window.__DESIGNER_DATA_PRELOADED__ && window.__DESIGNER_DATA_CACHE__ != null && cacheProjectId === projectKey;

        let cachedPayload: unknown | null = null;
        if (memHit) {
          cachedPayload = window.__DESIGNER_DATA_CACHE__;
          window.__DESIGNER_DATA_PRELOADED__ = false;
          window.__DESIGNER_DATA_CACHE__ = undefined;
          window.__DESIGNER_DATA_CACHE_PROJECT_ID__ = undefined;
        } else {
          const { takeDesignerDataFromSession } = await import('@/utils/preload');
          cachedPayload = takeDesignerDataFromSession(projectKey);
        }

        if (cachedPayload != null) {
          try {
            const parsed = typeof cachedPayload === 'string' ? JSON.parse(cachedPayload) : cachedPayload;
            await this.processDesignData(parsed);
            isLoadedFromServer = true;
            return this.serverDataLoaded;
          } catch {
            // 缓存解析失败，继续从服务器加载
          }
        }
      }

      if (isLoadedFromServer) {
        return this.serverDataLoaded;
      }

      try {
        performanceMonitor.start('api.getDesignData', { projectId: this.projectId || '' });
        const response = await getDesignData(this.projectId || undefined, 'meta');
        performanceMonitor.end('api.getDesignData');

        const result = response;
        if (import.meta.env.DEV) {
          console.debug('[loadFromServer] 后端响应:', result);
        }

        // 20260326-开发：兼容 RuoYi R<T>，data 可能是 JSON 字符串，也可以是已解析的对象
        const bizOk =
          result.success === true || result.success === 'true' || result.code === 200 || result.code === '200';
        if (bizOk && result.data != null && result.data !== '') {
          let parsed: any;
          if (typeof result.data === 'string') {
            try {
              parsed = JSON.parse(result.data);
            } catch (parseErr) {
              devError('[template] 设计数据 JSON 解析失败:', parseErr);
              this.templates = [];
              this.serverDataLoaded = false;
              isServerDataLoaded = false;
              isLoadedFromServer = true;
              return false;
            }
          } else if (typeof result.data === 'object') {
            parsed = result.data;
          } else {
            this.templates = [];
            this.serverDataLoaded = false;
            isServerDataLoaded = false;
            isLoadedFromServer = true;
            devLog('[template] 后台 data 类型不支持', typeof result.data);
            return false;
          }

          // 20260913-性能优化：使用通用数据处理函数
          await this.processDesignData(parsed);
        } else {
          this.templates = [];
          this.serverDataLoaded = false;
          isServerDataLoaded = false;
          // 20260328-开发：用户无模板时后台返回空数据，属予正常情况，不再输出错误提示
        }

        isLoadedFromServer = true;
        return this.serverDataLoaded;
      } catch (e) {
        devError('从后端加载失败', e);
        this.templates = [];
        this.serverDataLoaded = false;
        isServerDataLoaded = false;
        isLoadedFromServer = true;
        // 20260129-开发：不显示错误消息，由调用方决定是否提示
        devLog('[template] 网络请求失败或接口不存在');
        return false;
      }
    },

    // 20260913-性能优化：通用数据处理函数，支持预加载缓存和直接加载
    async processDesignData(parsed: any) {
      // 20260109-开发：支持新版格式（含 globalSettings 和 userPreferences）和旧版格式（简单数组）
      let templatesData: any[];
      let globalSettings: any = null;
      let userPreferences: any = null;

      if (Array.isArray(parsed)) {
        // 旧版格式：简单数组
        templatesData = parsed;
        // console.log('[template] 使用旧版格式（简单数组），页面数量:', templatesData.length)
      } else if (parsed.templates && Array.isArray(parsed.templates)) {
        // 新版格式：包含 templates、globalSettings 和 userPreferences
        templatesData = parsed.templates;
        globalSettings = parsed.globalSettings;
        userPreferences = parsed.userPreferences;
        devLog('[template] 使用新版格式，页面数量:', templatesData.length);
      } else {
        templatesData = [];
      }

      if (templatesData.length > 0) {
        if (import.meta.env.DEV) {
          console.debug(
            '[loadFromServer] 解析得到',
            templatesData.length,
            '个顶层模板:',
            templatesData.map((t: any) => ({ id: t.id, name: t.name, children: t.children?.length || 0 }))
          );
        }
        this.templates = templatesData.map(raw => {
          const t = normalizeTemplateTree(validateTemplate({ ...raw } as Template), 'loadFromServer');
          return t;
        });
        this.serverDataLoaded = true;
        isServerDataLoaded = true;
        this.editorDirty = false;
        // 20260913-chenweihua-新数据到达，允许 renderTemplate 再灌一次
        resetDesignCanvasPaintState();
        this.templateId = '';

        // 20260109-开发：加载全局设置
        if (globalSettings) {
          this.globalSettings = { ...this.globalSettings, ...globalSettings };
          // 同步到 mainStore 和 fabricStore
          const mainStore = useMainStore();
          const fabricStore = useFabricStore();

          if (typeof globalSettings.unitMode === 'number') {
            mainStore.unitMode = globalSettings.unitMode;
          }
          if (typeof globalSettings.sizeMode === 'number') {
            mainStore.sizeMode = globalSettings.sizeMode;
          }
          if (typeof globalSettings.round === 'number') {
            fabricStore.round = globalSettings.round;
          }
          if (typeof globalSettings.diagonal === 'number') {
            fabricStore.diagonal = globalSettings.diagonal;
          }
          if (typeof globalSettings.opacity === 'number') {
            fabricStore.opacity = globalSettings.opacity;
          }
          if (typeof globalSettings.zoom === 'number') {
            fabricStore.zoom = globalSettings.zoom;
          }
          if (typeof globalSettings.showClip === 'boolean') {
            fabricStore.showClip = globalSettings.showClip;
          }
          if (typeof globalSettings.showSafe === 'boolean') {
            fabricStore.showSafe = globalSettings.showSafe;
          }
          // 20260317-开发：加载网格设置到 fabricStore
          if (typeof globalSettings.gridEnabled === 'boolean') {
            fabricStore.gridEnabled = globalSettings.gridEnabled;
          }
          // 2026-09-16 chenweihua：兼容 string "10"，避免右侧 ElInputNumber 类型告警
          {
            const size = Number(globalSettings.gridSize);
            if (Number.isFinite(size) && size > 0) {
              fabricStore.gridSize = size;
            }
          }
          if (typeof globalSettings.gridVisible === 'boolean') {
            fabricStore.gridVisible = globalSettings.gridVisible;
          }
          // 2026-09-14 chenweihua：网格固定实线，忽略后台历史虚线配置
          fabricStore.gridStyle = 'solid';
          if (typeof globalSettings.gridColor === 'string') {
            fabricStore.gridColor = globalSettings.gridColor;
          }
        }

        // 20260914-chenweihua-打开项目恢复上次编辑的顶层页（越界则回首页）
        const savedIdx =
          typeof globalSettings?.templateIndex === 'number' ? Math.floor(globalSettings.templateIndex) : 0;
        this.templateIndex = savedIdx >= 0 && savedIdx < this.templates.length ? savedIdx : 0;
        this.globalSettings.templateIndex = this.templateIndex;

        // 20260109-开发：加载用户偏好设置
        if (userPreferences) {
          this.userPreferences = { ...this.userPreferences, ...userPreferences };
          // 同步到 mainStore
          const mainStore = useMainStore();
          if (Array.isArray(userPreferences.gridColorSelf)) {
            mainStore.gridColorSelf = userPreferences.gridColorSelf;
          }
          // 20260914-chenweihua-版本自动间隔：偏好优先，并回写 LS 供本机即时读
          const interval = Number(userPreferences.pageVersionAutoIntervalMin);
          if (Number.isFinite(interval) && interval >= 1) {
            const m = Math.min(120, Math.floor(interval));
            this.userPreferences.pageVersionAutoIntervalMin = m;
            try {
              localStorage.setItem('yft_page_version_auto_interval_min', String(m));
            } catch {
              /* ignore */
            }
          }
        }

        devLog('加载成功，共', this.templates.length, '页');
      } else {
        // 20260110-开发：后台数据为空数组时，创建一个默认页面（工作区默认锁定）
        const defaultTemplate: any = {
          id: `default-page-${Date.now()}`,
          name: '未命名页面',
          version: '6.0.0-beta12',
          width: 1920,
          height: 1080,
          zoom: 1,
          previewDisplayMode: 'original', // 20260318-开发：默认预览为原始大小显示
          workSpace: {
            left: 0,
            top: 0,
            fillType: 0,
            angle: 0,
            scaleX: 1,
            scaleY: 1
          },
          clip: 0,
          objects: [
            {
              id: 'WorkSpaceDrawType',
              name: 'rect',
              type: 'Rect',
              version: '6.0.0-beta12',
              originX: 'left',
              originY: 'top',
              left: 0,
              top: 0,
              width: 1920,
              height: 1080,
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
              hoverCursor: 'default'
            }
          ]
        };
        this.templates = [defaultTemplate];
        this.serverDataLoaded = true;
        isServerDataLoaded = true;
      }
    },

    // 20260109-开发：保存单个页面到后端（高性能增量保存，立即执行）
    async saveCurrentPageToServer(): Promise<any> {
      // 20260810-陈伟华-关键修复：原代码调 saveDesignPage(json) 发单页对象，但后端没有
      // /menu/saveDesignPage 接口，请求被网关兜底返回空 body，request 拦截器又把它模拟成
      // {code:200, success:true}，导致"保存假成功"——刷新后页面丢失。
      // 修复方案：复用 saveToServerInternal 的全量保存逻辑（已经走 /menu/saveDesignData 真实接口）。
      // 自动保存和手动保存都是 persistEditorToServer → saveCurrentPageToServer
      // → 这里，必须让它真的持久化。
      // 保留 editingUserTemplateId 时的 saveUserTemplateData 调用（用户模板预览/加载链路）。
      try {
        // 2026-09-16 chenweihua：走 saveToServer 入队+冻结快照，勿直接 saveToServerInternal（会绕过串行队列）
        const result = await this.saveToServer();
        if (isBizSuccess(result) && this.editingUserTemplateId) {
          this.saveUserTemplateData();
        }
        return result;
      } catch (e: any) {
        devError('保存页面异常:', e);
        ElMessage.error(`保存失败: ${e?.message || '请检测网络或控制台日志'}`);
        return undefined;
      }
    },

    // 20260109-开发：保存用户模板数据（编辑用户模板时调用）
    // 20260327-开发：修正，saveUserTemplateData 必须保存中 saveDesignPage 完整的整数字段，
    //   否则 data 被不完整数据覆盖，currentPage.objects 等关键字段丢失，导致原始模板不同步更新。
    //   关键：id 必须保存（预览页和后续加载用 this.templates[0].id 依赖 templateId）
    async saveUserTemplateData() {
      if (!this.editingUserTemplateId) return;

      try {
        const currentPage = this.currentTemplate;
        if (!currentPage) return;

        const templateData = {
          id: currentPage.id ?? this.editingUserTemplateId, // 20260327-开发：必须保留 id，供预览页和后续加载使用
          version: currentPage.version || '6.0.0-beta12',
          objects: currentPage.objects || [],
          background: currentPage.background || 'rgba(255,255,255,0)',
          width: currentPage.width || 800,
          height: currentPage.height || 600,
          pageEvents: currentPage.pageEvents || [],
          previewDisplayMode: currentPage.previewDisplayMode === 'autoScale' ? 'autoScale' : 'original'
        };

        devLog('[TemplateStore] saveUserTemplateData 开启', {
          editingUserTemplateId: this.editingUserTemplateId,
          templateDataId: templateData.id,
          objectCount: templateData.objects.length,
          background: templateData.background,
          pageEvents: templateData.pageEvents?.length
        });

        const { saveUserTemplate } = await import('@/views/design/api/userTemplate');
        const result = await saveUserTemplate({
          id: this.editingUserTemplateId,
          name: currentPage.name || '未命名模板',
          data: JSON.stringify(templateData)
        });

        devLog('[TemplateStore] saveUserTemplateData 完成:', result);
        // 20260811-陈伟华-修复：严格判断后端是否成功，不允许前端"假装成功"。
        if (!isBizSuccess(result)) {
          ElMessage.error(`保存用户模板失败: ${bizErrorMessage(result)}`);
        }
      } catch (e) {
        devError('保存用户模板数据异常:', e);
        ElMessage.error(`保存用户模板失败: ${(e as Error)?.message}` || '请检测网络或控制台日志');
      }
    },

    // 查找页面的父ID
    findParentId(pageId: string): string | null {
      const findInChildren = (list: Template[], parentId: string | null): string | null => {
        for (const item of list) {
          if (item.id === pageId) return parentId;
          if (item.children) {
            const found = findInChildren(item.children, item.id);
            if (found !== undefined) return found;
          }
        }
        return undefined as any;
      };
      return findInChildren(this.templates, null);
    },

    // 20260108-开发：保存所有模板数据到后台（全量保存，立即执行）
    // 20260109-开发：扩展支持保存 globalSettings 和 userPreferences
    // 2026-09-16 chenweihua：入队时冻结树快照；可选 successTip 仅在后台成功后提示
    async saveToServer(options?: DesignSaveOptions) {
      const templatesSnap = options?.templatesSnap ?? cloneTemplatesForSave(this.templates);
      const successTip = options?.successTip;
      return await enqueueDesignSave(() => this.saveToServerInternal({ templatesSnap, successTip }));
    },

    async saveToServerInternal(options?: DesignSaveOptions) {
      const workingTemplates = options?.templatesSnap ?? this.templates;
      try {
        // 20260914-chenweihua-落库前把 blob/大 data URL 换成统一附件，失败则整次保存失败
        try {
          await materializeUnsafeMedia(workingTemplates);
        } catch (upErr: any) {
          ElMessage.error(`图片或附件上传失败，未保存: ${upErr?.message || '请重试'}`);
          return undefined;
        }

        // 20260109-开发：同步 mainStore 和 fabricStore 的状态到 globalSettings
        const mainStore = useMainStore();
        const fabricStore = useFabricStore();

        this.globalSettings.unitMode = mainStore.unitMode;
        this.globalSettings.sizeMode = mainStore.sizeMode;
        this.globalSettings.round = fabricStore.round;
        this.globalSettings.diagonal = fabricStore.diagonal;
        this.globalSettings.opacity = fabricStore.opacity;
        this.globalSettings.zoom = fabricStore.zoom;
        this.globalSettings.showClip = fabricStore.showClip;
        this.globalSettings.showSafe = fabricStore.showSafe;
        this.globalSettings.templateIndex = this.templateIndex;
        // 20260317-开发：同步网格设置到 globalSettings（持久化到后台）
        this.globalSettings.gridEnabled = fabricStore.gridEnabled;
        this.globalSettings.gridSize = fabricStore.gridSize;
        this.globalSettings.gridVisible = fabricStore.gridVisible;
        this.globalSettings.gridStyle = fabricStore.gridStyle;
        this.globalSettings.gridColor = fabricStore.gridColor;

        // 20260109-开发：同步 mainStore 的状态到 userPreferences
        this.userPreferences.gridColorSelf = mainStore.gridColorSelf;
        // 20260914-chenweihua-版本间隔以 workspace 偏好为准，LS 仅本机兜底（禁止 LS 盖掉后台）
        try {
          const fromPref = Number(this.userPreferences.pageVersionAutoIntervalMin);
          const raw = Number(localStorage.getItem('yft_page_version_auto_interval_min') || '');
          const fromLs = Number.isFinite(raw) && raw >= 1 ? Math.min(120, Math.floor(raw)) : 0;
          const m =
            Number.isFinite(fromPref) && fromPref >= 1 ? Math.min(120, Math.floor(fromPref)) : fromLs >= 1 ? fromLs : 5;
          this.userPreferences.pageVersionAutoIntervalMin = m;
          localStorage.setItem('yft_page_version_auto_interval_min', String(m));
        } catch {
          if (!this.userPreferences.pageVersionAutoIntervalMin) {
            this.userPreferences.pageVersionAutoIntervalMin = 5;
          }
        }

        // 2026-09-16 chenweihua：落库前按树结构校正 parentId（拖层级后内存树对、字段可能仍是旧父）
        stampTreeParentIds(workingTemplates);

        // 20260318-开发：保存时过滤掉网格线（不保存到模板数据里），并同步当前页网格设置到该页 gridSettings
        // 20260913-chenweihua-未加载页保留 objectsLoaded:false，后端 UPDATE 时跳过覆盖 objects
        const templatesToSave = workingTemplates.map((t: any, index: number) => {
          const tpl = { ...t } as any;
          // normalizeTemplateTree 会递归所有子页并对每个节点调用 ensureWorkSpaceInTemplate（含 repairAllMissingIds）
          normalizeTemplateTree(tpl as Template, 'saveToServer');
          // 第三层防护：写库前确保 serialized 中每个对象都有 id（已加载页）
          if (tpl.objectsLoaded !== false) {
            ensureWorkSpaceInTemplate(tpl as Template, 'saveToServer', { repairAllMissingIds: true });
          }
          let out = tpl;
          if (tpl.objectsLoaded !== false && Array.isArray(tpl.objects) && tpl.objects.length > 0) {
            out = { ...tpl, objects: filterOutPersistedGridLines(tpl.objects) };
          }
          if (index === this.templateIndex) {
            out = {
              ...out,
              gridSettings: {
                gridEnabled: fabricStore.gridEnabled,
                gridSize: fabricStore.gridSize,
                gridVisible: fabricStore.gridVisible,
                gridStyle: fabricStore.gridStyle,
                gridColor: fabricStore.gridColor
              }
            };
          }
          return out;
        });

        // 20260109-开发：使用新版格式保存（含 templates、globalSettings 和 userPreferences）
        const dataToSave = {
          templates: templatesToSave,
          globalSettings: this.globalSettings,
          userPreferences: this.userPreferences
        };
        const json = JSON.stringify(dataToSave);

        const result = await saveDesignData(json, this.projectId || undefined);
        // 20260327-开发：全量保存需用 code/success 判断，不能只依赖 success
        if (!isBizSuccess(result)) {
          ElMessage.error(`保存失败: ${bizErrorMessage(result)}`);
          return result;
        }

        // 2026-09-16 chenweihua：后端拦下的非本人删除，提示后建议刷新对齐库数据
        const skipped = (result as any)?.data?.skippedUnauthorizedDeletes;
        if (Array.isArray(skipped) && skipped.length > 0) {
          ElMessage.warning(`有 ${skipped.length} 个页面非创建人不可删除，已由服务端保留`);
        }

        const idMap: Record<string, string> | undefined = (result as any)?.data?.idMap || (result as any)?.idMap;
        if (idMap && Object.keys(idMap).length > 0) {
          this.replaceTemplateIds(idMap);
        }

        this.editorDirty = false;
        // 2026-09-16 chenweihua：仅后台成功后再提示（新建/删除/改层级等显式操作）
        if (options?.successTip) {
          ElMessage.success(options.successTip);
        }
        return result;
      } catch (e: any) {
        devError('全量保存异常:', e);
        const msg = e?.message || '请检测网络或控制台日志';
        // 20260913-chenweihua-401 已在 request 拦截器提示过，避免再叠一条「全量保存失败：认证失败」
        if (!/认证失败|登录已失效|会话已失效|未登录/.test(String(msg))) {
          ElMessage.error(`全量保存失败: ${msg}`);
        }
        return undefined;
      }
    },

    // 20260109-开发：立即保存到后台（与 saveToServer 相同，保留兼容）
    async saveToServerImmediate(options?: DesignSaveOptions) {
      return await this.saveToServer(options);
    },

    // 20260109-开发：更新最近使用的网格颜色并保存到后台
    updateRecentGrids(grids: string[][]) {
      this.userPreferences.recentGrids = grids;
      this.saveToServer();
    },

    // 20260109-开发：更新新手引导状态并保存到后台
    updateTourCompleted(completed: boolean) {
      this.userPreferences.tourCompleted = completed;
      this.saveToServer();
    },

    // 20260811-陈伟华-新增：替换 templates 中所有 nanoid id 为后端雪花 id（递归 children）。
    // 触发场景：saveDesignData 后端 UPDATE 0 行 → 转 INSERT 并返回 idMap，
    //          前端 store 必须把 nanoid id 全部替换为雪花 id，下次保存才能命中。
    replaceTemplateIds(idMap: Record<string, string>) {
      if (!idMap || Object.keys(idMap).length === 0) return;
      const replaceOne = (tpl: Template): Template => {
        if (tpl.id && idMap[tpl.id]) {
          tpl.id = idMap[tpl.id];
        }
        if (tpl.children && Array.isArray(tpl.children)) {
          tpl.children = tpl.children.map(replaceOne);
        }
        return tpl;
      };
      this.templates = this.templates.map(replaceOne);
      // 同步 templateId（如果有）
      if (this.templateId && idMap[this.templateId]) {
        this.templateId = idMap[this.templateId];
      }
    },

    // 20260109-开发：获取新手引导状态
    getTourCompleted(): boolean {
      return this.userPreferences.tourCompleted;
    },

    // 20260109-开发：获取最近使用的网格颜色
    getRecentGrids(): string[][] {
      return this.userPreferences.recentGrids;
    },

    // 20260109-开发：获取并递增页面计数器
    getNextPageNumber(): string {
      let counter = this.userPreferences.pageCounter || 0;
      counter++;
      // 超过999后从001开始循环
      if (counter > 999) {
        counter = 1;
      }
      this.userPreferences.pageCounter = counter;
      // 20260913-chenweihua-禁止在此单独 save：新建页时 generatePageName 会先于 addTemplate 触发，
      // 若此处全量保存，payload 尚无新页，后返回的请求会把刚 INSERT 的页软删掉，随后重灌/切页易空画布。
      // pageCounter 随下一次 addTemplate / 用户保存一并提交即可。
      return counter.toString().padStart(3, '0');
    },

    // 20260109-开发：更新最近使用的颜色并保存到后台
    updateRecentColors(colors: string[]) {
      this.userPreferences.recentColors = colors;
      this.saveToServer();
    },

    // 20260109-开发：获取最近使用的颜色
    getRecentColors(): string[] {
      return this.userPreferences.recentColors || [];
    },

    setTemplateId(templateId: string) {
      this.templateId = templateId;
    },

    // 20260821-陈伟华-设置当前项目ID，加载/保存设计数据时以此维度隔离
    setProjectId(projectId: string) {
      if (this.projectId !== projectId) {
        this.projectId = projectId;
        // 项目切换后重置加载标记，确保 loadFromServer 重新拉取新项目数据，而非复用旧项目缓存
        this.serverDataLoaded = false;
        isLoadedFromServer = false;
        isServerDataLoaded = false;
        // 20260913-chenweihua-切换项目后允许重新灌画布
        resetDesignCanvasPaintState();
      }
    },

    setTemplateIndex(index: number) {
      // 先保存当前编辑内容到当前模板
      this.saveCurrentCanvas();
      this.templateIndex = index;
      // 切换页面时清除 templateId
      this.templateId = '';
      // 20260108-开发：切换页面后保存到后台（saveCurrentCanvas 内部已调用 saveToServer）
    },

    // 保存当前画布内容到当前模板
    saveCurrentCanvas() {
      // 20260328-开发：新用户或数据未就绪时提前返回是正常行为，降为 debug
      if (!this.serverDataLoaded || this.templates.length === 0) {
        devDebug(
          '[TemplateStore] saveCurrentCanvas 跳过, serverDataLoaded:',
          this.serverDataLoaded,
          'templates.length:',
          this.templates.length
        );
        return;
      }

      const storeKey = resolveStorePaintKey(this.templates, this.templateIndex, this.templateId);
      // 20260913-chenweihua-canvas 内容必须与当前 store 页一致，否则快切页会把旧画布写进目标页
      if (!storeKey || canvasBoundKey !== storeKey) {
        devDebug('[TemplateStore] saveCurrentCanvas 跳过: canvas 未绑定当前页', {
          canvasBoundKey,
          storeKey
        });
        return;
      }

      const [canvas] = useCanvas();
      if (!canvas) {
        devError('[TemplateStore] Canvas 未找到');
        return;
      }

      try {
        // 2026-09-15 chenweihua：序列化前去掉选中临时 fill，写完再按选中恢复，避免高亮色入库
        clearSelectionFillHighlight();

        // 获取画布上的所有对象并保存到当前模板
        const objects = canvas.getObjects();

        // 过滤掉待办元素（裁剪线、安全线、辅助线等）与网格线，但保留工作区背景
        const userObjects = objects.filter(obj => {
          if (isPersistedGridLine(obj)) return false;
          const objId = (obj as any).id || '';
          // 保留 WorkSpaceDrawType（工作区背景），过滤掉其他 WorkSpace 相关的待办元素
          if (objId === 'WorkSpaceDrawType') return true;
          if (objId.includes('WorkSpace')) return false;
          return true;
        });

        // 20260109-开发：序列化对象时使用 propertiesToInclude 确保所有自定义属性都被保存
        const serializedObjects = userObjects
          .map((obj, index) => {
            try {
              // 使用 propertiesToInclude 确保所有自定义属性（样式、图片、事件等）都被保存
              const serialized = obj.toObject(propertiesToInclude);

              // 确保包含自定义属性（双重保险）
              if ((obj as any).events) {
                serialized.events = (obj as any).events;
              }
              if ((obj as any).id) {
                serialized.id = (obj as any).id;
              }
              if ((obj as any).linkData) {
                serialized.linkData = (obj as any).linkData;
              }
              if ((obj as any).businessContainerData) {
                serialized.businessContainerData = (obj as any).businessContainerData;
              }
              // 20260109-开发：保留阴影属性被保存
              if ((obj as any).shadow) {
                serialized.shadow = (obj as any).shadow;
              }
              // 20260109-开发：保留描边属性被保存
              if ((obj as any).stroke !== undefined) {
                serialized.stroke = (obj as any).stroke;
              }
              if ((obj as any).strokeWidth !== undefined) {
                serialized.strokeWidth = (obj as any).strokeWidth;
              }

              return serialized;
            } catch (err) {
              devLog('序列化对象失败', err);
              return null;
            }
          })
          .filter(Boolean);

        const wsTpl = this.currentTemplate;
        if (!wsTpl) return;
        ensureSerializedHasWorkspace(serializedObjects as any[], wsTpl as Template, 'saveCurrentCanvas');
        // 第三层防护：写库前确保 serialized 中每个对象都有 id
        ensureSerializedHasId(serializedObjects as any[], 'saveCurrentCanvas');
        normalizeWorkSpaceDrawLocksInSerialized(serializedObjects as any[]);

        // 如果有 templateId，说明当前查看的是子页面，需要找到对页的子页面并保存
        let saved = false;
        if (this.templateId) {
          const findAndSave = (list: Template[]): boolean => {
            for (const item of list) {
              if (item.id === this.templateId) {
                item.objects = serializedObjects;
                (item as any).objectsLoaded = true;
                return true;
              }
              if (item.children) {
                if (findAndSave(item.children)) return true;
              }
            }
            return false;
          };
          saved = findAndSave(this.templates);
        } else {
          // 否则保存到顶层页面
          // 20260109-开发：保留模板存在
          if (this.templates[this.templateIndex]) {
            this.templates[this.templateIndex].objects = serializedObjects;
            (this.templates[this.templateIndex] as any).objectsLoaded = true;
            // 20260327-开发：保留 id 不为失：编辑用户模板时若 data.id 丢失，用 editingUserTemplateId 兜底
            if (!this.templates[this.templateIndex].id && this.editingUserTemplateId) {
              this.templates[this.templateIndex].id = this.editingUserTemplateId;
            }
            saved = true;
          }
        }

        if (!saved) {
          devError(
            '[TemplateStore] saveCurrentCanvas 未找到目标模板 templates.length:',
            this.templates.length,
            'templateIndex:',
            this.templateIndex,
            'templateId:',
            this.templateId
          );
          return;
        }

        // 2026-09-15 chenweihua：序列化完成后再按当前选中恢复临时高亮
        syncSelectionFillHighlight(canvas.getActiveObject() as any);

        devDebug('[TemplateStore] saveCurrentCanvas 已同步到内存, objects:', serializedObjects.length);
        this.editorDirty = true;
        // 20260329-开发：仅同步内存，不落盘；平台用"保存"按钮或定时 persistEditorToServer
      } catch (err) {
        devError('[TemplateStore] 保存失败:', err);
      }
    },

    /** 20260329-开发：同步画布到当前页模板并 POST 单页（手动保存/ 定时自动保存）
     *  20260811-陈伟华-修复：返回 boolean 表示是否真的保存成功（不依赖前端"操作成功"假消息）。
     *          业务侧根据返回值决定是否弹 ElMessage.success。失败时由 saveCurrentPageToServer
     *          / saveToServerInternal 内部已弹 ElMessage.error。
     */
    async persistEditorToServer(): Promise<boolean> {
      this.saveCurrentCanvas();
      const result = await this.saveCurrentPageToServer();
      return isBizSuccess(result);
    },

    async addTemplate(template: Template | Template[]) {
      // 20260109-开发：后台数据未加载成功时禁止新建页面
      if (!this.serverDataLoaded) {
        ElMessage.warning('后台服务连接失败，无法新建页面。请检测后台服务是否正常运行，然后刷新页面重试。');
        return false;
      }

      // 20260913-chenweihua-serverDataLoaded 只表示「曾经拉到过数据」，会话过期后仍为 true；
      //          新建会先改本地再 save，认证失败时页面留在内存里、落库失败，切页/刷新易丢工作区。
      const token = (() => {
        try {
          const raw = getSessionToken();
          if (
            typeof raw === 'string' &&
            raw.length > 0 &&
            raw !== 'undefined' &&
            raw !== 'null' &&
            !raw.startsWith('{') &&
            !raw.startsWith('[')
          ) {
            return raw;
          }
        } catch {
          /* ignore */
        }
        return '';
      })();
      if (!token) {
        ElMessage.error('登录已失效，无法新建页面。请重新登录后再试。');
        return false;
      }

      const templates = Array.isArray(template) ? template : [template];
      const addIndex = this.templateIndex + 1;

      // 20260327-开发：先切换 index（setTemplateIndex 内部会 saveCurrentCanvas 保存旧页），
      // 再插入新模板，避免 saveCurrentCanvas 用旧 templateIndex 把旧页数据写进新页的 objects
      this.templates.splice(addIndex, 0, ...templates);
      this.templateIndex = addIndex;
      await this.renderTemplate();
      // 20260109-开发：新建页面立即保存，不使用节流，支持连续创建
      const result = await this.saveToServer({ successTip: '页面已创建' });
      if (!isBizSuccess(result)) {
        ElMessage.warning(
          '页面已在编辑器中创建，但保存到服务器失败（常见原因：登录过期）。请重新登录后点击保存，否则刷新可能丢失。'
        );
        return false;
      }
      return true;
    },

    updateTemplate(props: Partial<Template>) {
      const { addHistorySnapshot } = useHistorySnapshot();
      const templateIndex = this.templateIndex;
      this.templates[templateIndex] = { ...this.templates[templateIndex], ...props };
      // 20260108-开发：保存到后台
      this.saveToServer();
    },

    deleteTemplate(templateId: string | string[]) {
      const idSet = new Set((Array.isArray(templateId) ? templateId : [templateId]).filter(Boolean).map(String));
      if (idSet.size === 0) return;

      // 2026-09-16 chenweihua：store 层再拦一层仅创建人可删（与后端 DesignPageDeleteAuth 双端一致；以后角色扩展见 designPageAuth）
      const uid = useAuthStore().userInfo.user?.userId;
      const findPage = (list: Template[], id: string): Template | null => {
        for (const t of list) {
          if (String(t.id) === id) return t;
          if (t.children?.length) {
            const f = findPage(t.children as Template[], id);
            if (f) return f;
          }
        }
        return null;
      };
      for (const id of [...idSet]) {
        const page = findPage(this.templates, id);
        if (!canCurrentUserDeleteDesignPage(page, uid)) {
          idSet.delete(id);
        }
      }
      if (idSet.size === 0) return;

      // 2026-09-16 chenweihua：删父时只收录本人可删的子孙；他人子页不进删除集
      const collectDescendantIds = (node: Template) => {
        if (!canCurrentUserDeleteDesignPage(node, uid)) return;
        idSet.add(String(node.id));
        if (node.children?.length) {
          for (const c of node.children) collectDescendantIds(c as Template);
        }
      };
      const walkMark = (list: Template[]) => {
        for (const t of list) {
          if (idSet.has(String(t.id))) {
            collectDescendantIds(t);
          } else if (t.children?.length) {
            walkMark(t.children as Template[]);
          }
        }
      };
      walkMark(this.templates);

      // 2026-09-16 chenweihua：递归删可删节点；删父时把未删的子页提升到本层，避免误摘他人页
      const removeFromList = (list: Template[]): Template[] => {
        const out: Template[] = [];
        for (const item of list) {
          if (idSet.has(String(item.id))) {
            if (item.children?.length) {
              out.push(...removeFromList(item.children as Template[]));
            }
            continue;
          }
          if (item.children?.length) {
            out.push({ ...item, children: removeFromList(item.children as Template[]) });
          } else {
            out.push(item);
          }
        }
        return out;
      };

      const collectIds = (list: Template[], acc: string[] = []) => {
        for (const t of list) {
          acc.push(String(t.id));
          if (t.children?.length) collectIds(t.children, acc);
        }
        return acc;
      };
      const beforeIds = new Set(collectIds(this.templates));
      const hit = [...idSet].some(id => beforeIds.has(id));
      if (!hit) return;

      const curTopId = this.templates[this.templateIndex]?.id;
      const next = removeFromList(this.templates);

      if (this.templateId && idSet.has(String(this.templateId))) {
        this.templateId = '';
      }

      let newIndex = this.templateIndex;
      if (curTopId && idSet.has(String(curTopId))) {
        newIndex = Math.min(this.templateIndex, Math.max(0, next.length - 1));
      } else if (newIndex >= next.length) {
        newIndex = Math.max(0, next.length - 1);
      }

      this.templates = next;
      this.templateIndex = next.length === 0 ? 0 : newIndex;
      // 20260109-开发：删除页面立即保存；后台成功后再提示
      return this.saveToServerImmediate({ successTip: '页面已删除' });
    },

    clearTemplate() {
      // 过滤并只保留：只保留第一个工作区对象（当前编辑页，含子页，?
      const cur = this.currentTemplate;
      if (!cur) return;
      normalizeTemplateTree(cur, 'clearTemplate');
      const objects = (cur.objects as CanvasElement[]).filter(item => item.id === WorkSpaceDrawType);
      const firstWorkspace = objects[0];
      cur.objects = firstWorkspace ? [firstWorkspace] : [];
      const tid = this.templateId;
      if (tid) {
        void this.renderTemplateById(tid);
      } else {
        void this.renderTemplate();
      }
      // 20260321-开发：修正，工作区重置后只保留一个，重置删除多余的工作区
      this.saveToServer();
    },

    updateWorkSpace(props: Partial<Template>) {
      const t = this.currentTemplate;
      if (!t) return;
      Object.assign(t, props);
      // 20260108-开发：保存到后台
      this.saveToServer();
    },

    updateElement(data: UpdateElementData) {
      const { addHistorySnapshot } = useHistorySnapshot();
      const { id, props } = data;
      const elementIds = typeof id === 'string' ? [id] : id;
      if (!elementIds) return;
      const template = this.currentTemplate;
      if (!template) return;
      normalizeTemplateTree(template, 'updateElementProps');
      const elements = (template.objects as CanvasElement[]).map(el =>
        elementIds.includes(el.id) ? { ...el, ...props } : el
      );
      template.objects = elements as FabricObject[];
      // 20260329-开发：仅更新内存，避免磁盘频繁读写和高频触发 saveDesignPage
    },

    // addElement(element: FabricObject | FabricObject[]) {
    //   const { addHistorySnapshot } = useHistorySnapshot()
    //   const elements = Array.isArray(element) ? element : [element]
    //   const currentTemplateElements = this.templates[this.templateIndex].objects
    //   const newElements = [...currentTemplateElements, ...elements]
    //   this.templates[this.templateIndex].objects = newElements as FabricObject[]
    //   addHistorySnapshot()
    // },

    // deleteElement(elementId: string | string[]) {
    //   const { addHistorySnapshot } = useHistorySnapshot()
    //   const elementIds = Array.isArray(elementId) ? elementId : [elementId]
    //   const currentTemplateElements = this.templates[this.templateIndex].objects
    //   const newElements = currentTemplateElements.filter(item => !elementIds.includes(item.id))
    //   this.templates[this.templateIndex].objects = newElements
    //   addHistorySnapshot()
    // },

    setBackgroundImage(props: SerializedImageProps) {
      const t = this.currentTemplate;
      if (!t) return;
      t.backgroundImage = props;
      // 20260108-开发：保存到后台
      this.saveToServer();
    }
  }
});
