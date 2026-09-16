import { watch } from 'vue';
import { useElementBounding } from '@vueuse/core';
import { storeToRefs } from 'pinia';
import type { ModifiedEvent } from 'fabric';
import { ActiveSelection, Canvas, FabricObject, Group, IText, Line, Point, Textbox } from 'fabric';
import { nanoid } from 'nanoid';
import { WorkSpaceDrawType, propertiesToInclude } from '@/views/design/configs/canvas';
import { useFabricStore } from '@/views/design/store/modules/fabric';
import { FabricTool } from '@/views/design/app/fabricTool';
import { FabricGuide } from '@/views/design/app/fabricGuide';
import { WheelScroll } from '@/views/design/app/wheelScroll';
import { FabricRuler } from '@/views/design/app/fabricRuler';
import { FabricSpacing } from '@/views/design/app/fabricSpacing';
import { FabricTouch } from '@/views/design/app/fabricTouch';
import { installCornerHoverControls } from '@/views/design/app/cornerHoverControls';
import { isMobile } from '@/views/design/utils/common';
import { FabricCanvas } from '@/views/design/app/fabricCanvas';
import { Keybinding } from '@/views/design/app/keybinding';
import { defaultControls, textboxControls } from '@/views/design/app/fabricControls';
import { getObjectsBoundingBox } from '@/views/design/extension/util/common';
import { useMainStore, useTemplatesStore } from '@/views/design/store';
import type { Snapshot } from '@/views/design/types/history';
import { SnapshotType } from '@/views/design/types/history';
import useHistorySnapshot from '@/views/design/hooks/useHistorySnapshot';
import { syncSelectionFillHighlight } from '@/views/design/hooks/useSelectionFillHighlight';
import { isDesignCanvasPaintInFlight } from '@/views/design/store/modules/template';
import useCommon from './useCommon';

let canvas: null | FabricCanvas = null;

// 20260317-陈伟华：新增，文字同步节流变量
let _lastTextSyncTime = 0;
const _textSyncThrottle = 50;

// 20260321-陈伟华：性能优化，工作区对象缓存，避免在 before:render 每次调用 getObjects().find() 遍历整个数组
let _cachedWorkSpaceDraw: FabricObject | null = null;

// 初始化配置
const initConf = () => {
  FabricObject.ownDefaults.objectCaching = true; // 开启缓存，大幅提升移动性能
  // 20260913-chenweihua-Fabric6：自定义字段须登记，否则 loadFromJSON 后 id 丢失，工作区识别/居中失效
  const prevCustom = FabricObject.customProperties || [];
  FabricObject.customProperties = Array.from(
    new Set([...prevCustom, 'id', 'name', 'axis', 'events', 'linkData', 'businessContainerData'])
  );
  FabricObject.ownDefaults.borderColor = 'transparent';
  FabricObject.ownDefaults.cornerColor = 'white';
  FabricObject.ownDefaults.cornerStrokeColor = '#c0c0c0';
  FabricObject.ownDefaults.borderOpacityWhenMoving = 1;
  FabricObject.ownDefaults.borderScaleFactor = 1;
  FabricObject.ownDefaults.cornerSize = 8;
  FabricObject.ownDefaults.cornerStyle = 'rect';
  FabricObject.ownDefaults.centeredScaling = false;
  FabricObject.ownDefaults.centeredRotation = true;
  FabricObject.ownDefaults.transparentCorners = false;
  // 2026-09-14 chenweihua：禁止拖角越过对角后翻转/负缩放，避免整块元素被「拖走」
  FabricObject.ownDefaults.lockScalingFlip = true;
  FabricObject.ownDefaults.minScaleLimit = 0.01;
  // 2026-09-14 chenweihua：选中不用蓝色边框；靠控制点表示选中
  FabricObject.ownDefaults.hasBorders = false;
  // 选择框与元素贴合，无可点击间隔（内边）
  FabricObject.ownDefaults.padding = 0;
  // FabricObject.ownDefaults.rotatingPointOffset = 1
  // FabricObject.ownDefaults.lockUniScaling = true
  // FabricObject.ownDefaults.hasRotatingPoint = false
  FabricObject.ownDefaults.controls = defaultControls();

  // 多选框同样不要蓝色边框，并禁止翻转
  Object.assign(ActiveSelection.ownDefaults, {
    hasBorders: false,
    lockScalingFlip: true,
    minScaleLimit: 0.01
  });

  Object.assign(Textbox.ownDefaults, { controls: textboxControls(), breakWords: true });
  // 20260106-陈伟华：设置 Textbox 全局默认配置，启用 breakWords 确保文本换行行为一致
  Object.assign(IText.ownDefaults, { controls: textboxControls() });

  // 选择框按元素内边绘制：控制框尺寸不包含 strokeWidth，避免选择框与元素边框之间出现白边
  const origCalculateCurrentDimensions = FabricObject.prototype._calculateCurrentDimensions;
  FabricObject.prototype._calculateCurrentDimensions = function (options?: any) {
    const innerOptions = { ...(options || {}), strokeWidth: 0 };
    return origCalculateCurrentDimensions.call(this, innerOptions);
  };

  const mixin = {
    getWidthHeight(noFixed = false): Point {
      const objScale = (this as FabricObject).getObjectScaling();
      const point = (this as FabricObject)._getTransformedDimensions({
        scaleX: objScale.x,
        scaleY: objScale.y
      });
      if (!noFixed) {
        point.setX(point.x);
        point.setY(point.y);
      }
      return point;
    },
    getHeight() {
      return this.getWidthHeight().y;
    },
    getWidth() {
      return this.getWidthHeight().x;
    }
  };

  Object.assign(FabricObject.prototype, mixin);
};

// 设置画布拖放功能
const setupCanvasDragDrop = () => {
  if (!canvas) return;
  const fabricStore = useFabricStore();
  const { wrapperRef } = storeToRefs(fabricStore);
  const wrapperElement = wrapperRef.value;
  if (!wrapperElement) return;

  // 拖拽处理已由 dropImage.ts 命令统一处理，这里不再重复处理
  // 只保留基本的 dragover 阻止默认行为
  wrapperElement.addEventListener('dragover', (e: DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = 'copy';
    }
  });
};

// 更新视图尺寸
const setCanvasTransform = () => {
  if (!canvas) return;
  const fabricStore = useFabricStore();
  const { zoom, wrapperRef, scalePercentage } = storeToRefs(fabricStore);
  const { width, height } = useElementBounding(wrapperRef.value);
  canvas.setDimensions({ width: width.value, height: height.value });

  // 获取工作区
  const workSpaceDraw = canvas.getObjects().filter(item => item.id === WorkSpaceDrawType)[0];
  if (!workSpaceDraw) return;

  const centerX = (Number(workSpaceDraw.left) || 0) + (Number(workSpaceDraw.width) || 0) / 2;
  const centerY = (Number(workSpaceDraw.top) || 0) + (Number(workSpaceDraw.height) || 0) / 2;

  // 默认使用100%缩放（scalePercentage / 100）
  let nextZoom = scalePercentage.value / 100;
  if (!Number.isFinite(nextZoom) || nextZoom <= 0) nextZoom = 1;
  nextZoom = Math.min(Math.max(nextZoom, 0.01), 20);
  zoom.value = nextZoom;
  canvas.setZoom(nextZoom);
  canvas.absolutePan(new Point(centerX, centerY).scalarMultiply(nextZoom).subtract(canvas.getCenterPoint()), true);
};

const initCanvas = () => {
  const fabricStore = useFabricStore();
  const { canvasRef } = storeToRefs(fabricStore);
  const fabricWidth = fabricStore.getWidth();
  const fabricHeight = fabricStore.getHeight();
  if (!canvasRef.value) return;
  canvas = new FabricCanvas(canvasRef.value, {
    width: fabricWidth,
    height: fabricHeight,
    // 2026-09-14 chenweihua：默认自由缩放（对角固定跟手）；按住 Shift 才等比，避免拖角整块位移
    uniformScaling: false
  });

  // 20260811-陈伟华：新 canvas 实例创建，清空工作区缓存（灌画布已改走 renderTemplate）
  _cachedWorkSpaceDraw = null;

  // 20260317-陈伟华：新增，网格以 fabricStore 为准（来自模板或后端），统一调用 drawGrid 确保与开充一致
  const fabricStoreInit = useFabricStore();
  canvas.gridSize = fabricStoreInit.gridSize;
  canvas.gridEnabled = fabricStoreInit.gridEnabled;
  canvas.gridVisible = fabricStoreInit.gridVisible;
  canvas.gridStyle = fabricStoreInit.gridStyle;
  canvas.gridColor = fabricStoreInit.gridColor;
  canvas.drawGrid();

  // 设置键盘移动单位为 1 像素（移除无效配置）
  // ;(FabricObject.ownDefaults as any).keyboardMovementAmount = 1

  // const keybinding = new Keybinding()
  new FabricTool(canvas);
  new FabricGuide(canvas);
  // 2026-09-14 chenweihua：悬停也不画蓝框（与选中态一致，只用淡色罩/控制点）
  new WheelScroll(canvas);
  new FabricRuler(canvas);
  new FabricSpacing(canvas);
  new FabricTouch(canvas);
  // 2026-09-14 chenweihua：角控制点仅靠近时显示
  installCornerHoverControls(canvas);
  canvas.preserveObjectStacking = true;

  // 2026-09-14 chenweihua：历史/模板反序列化可能带 hasBorders:true 或未带 lockScalingFlip，入画统一纠正
  canvas.on('object:added', (e: any) => {
    const obj = e?.target;
    if (!obj) return;
    if ((obj as any).id === WorkSpaceDrawType) {
      _cachedWorkSpaceDraw = obj;
      return;
    }
    const patch: Record<string, any> = {};
    if (obj.lockScalingFlip !== true) patch.lockScalingFlip = true;
    if (obj.hasBorders !== false) patch.hasBorders = false;
    if (obj.borderColor && obj.borderColor !== 'transparent') patch.borderColor = 'transparent';
    if ((obj as any).minScaleLimit == null || (obj as any).minScaleLimit < 0.01) {
      patch.minScaleLimit = 0.01;
    }
    // 2026-09-14 chenweihua：业务容器内容走 Overlay，入画强制透明 fill + 关缓存，杜绝蓝底脏缓存大三角
    const isBC =
      obj.type === 'BusinessContainer' || obj.type === 'businesscontainer' || (obj as any).name === 'BusinessContainer';
    if (isBC) {
      patch.fill = 'rgba(0,0,0,0)';
      patch.objectCaching = false;
    }
    if (Object.keys(patch).length) obj.set(patch);
    if (isBC) {
      (obj as any).objectCaching = false;
      (obj as any).fill = 'rgba(0,0,0,0)';
    }
    // 2026-09-14 chenweihua：反序列化可能仍带 scale≠1，入画立刻折进宽高，避免刷新后标题默认歪
    if (isBC && typeof (obj as any).bakeScaleIntoDimensions === 'function') {
      (obj as any).bakeScaleIntoDimensions();
    } else if (isBC) {
      obj.setCoords?.();
    }
  });

  canvas.renderAll();

  // 添加拖放支持
  setupCanvasDragDrop();
};

const initEvent = () => {
  if (!canvas) return;
  console.log('[initEvent] 初始化事件监听');
  const templatesStore = useTemplatesStore();
  const mainStore = useMainStore();
  const { templateId } = storeToRefs(templatesStore);

  // 监听对象修改事件
  canvas.on('object:modified', (e: ModifiedEvent) => {
    const { transform, action } = e;
    const target = canvas?._activeObject?.toObject(propertiesToInclude);
    const index = canvas?._objects.findIndex(item => item.id === target.id);
    if (!index) return;
    const data: Snapshot = {
      type: SnapshotType.MODIFY,
      index,
      target,
      transform,
      action,
      tid: templateId.value
    };
    const { addHistorySnapshot } = useHistorySnapshot();
    addHistorySnapshot(data);

    // 20260109-陈伟华：移除自动保存，改为用户手动点保存按钮才保存到后端，避免频繁调用API影响性能
  });

  // 双击矩形/业务容器进入文字编辑模式
  canvas.on('mouse:dblclick', (opt: any) => {
    const target = opt.target;
    if (!target) return;

    const targetType = target.type?.toLowerCase();
    // 支持矩形和业务容器
    const supportedTypes = ['rect', 'businesscontainer'];
    if (!supportedTypes.includes(targetType)) return;

    // 排除工作区
    if (target.id === WorkSpaceDrawType) return;

    // 计算元素中心点
    const centerPoint = target.getCenterPoint();

    // 获取或创建内嵌文字对象
    let textObj = (target as any)._shapeTextObj;

    if (!textObj) {
      // 创建新的文字对象
      textObj = new IText('', {
        fontSize: 14,
        fill: '#333333',
        fontFamily: '微软雅黑',
        textAlign: 'center',
        originX: 'center',
        originY: 'center',
        left: centerPoint.x,
        top: centerPoint.y,
        selectable: false,
        evented: false,
        id: nanoid(10)
      });

      // 保存引用
      (target as any)._shapeTextObj = textObj;
      canvas!.add(textObj);
    }

    // 更新文字位置到容器中心点
    textObj.set({
      left: centerPoint.x,
      top: centerPoint.y,
      visible: true,
      selectable: true,
      evented: true
    });

    // 进入编辑模式
    canvas!.setActiveObject(textObj);
    textObj.enterEditing();
    textObj.selectAll();
    mainStore.setCanvasObject(textObj);
    canvas!.renderAll();

    // 监听文字编辑结束
    const onEditingExited = () => {
      const text = textObj.text || '';

      if (!text) {
        // 如果文字为空，隐藏文字对象
        textObj.set({ visible: false, selectable: false, evented: false, hasControls: false, hasBorders: false });
      } else {
        // 文字不可单独选中，始终跟随容器
        textObj.set({ selectable: false, evented: false, hasControls: false, hasBorders: false });
      }

      canvas!.setActiveObject(target);
      mainStore.setCanvasObject(target);
      canvas!.renderAll();

      textObj.off('editing:exited', onEditingExited);
    };

    textObj.on('editing:exited', onEditingExited);
  });

  // 阻止选中内嵌文字对象；形状选中临时改背景色
  canvas.on('selection:created', (e: any) => {
    const selected = e.selected || [];
    // 检查是否选中了内嵌文字
    for (const obj of selected) {
      if ((obj as any).type === 'i-text') {
        // 找到父元素
        const objects = canvas!.getObjects();
        for (const parent of objects) {
          if ((parent as any)._shapeTextObj === obj) {
            // 选中父元素而不是文字
            canvas!.setActiveObject(parent);
            mainStore.setCanvasObject(parent);
            syncSelectionFillHighlight(parent as any);
            canvas!.requestRenderAll();
            return;
          }
        }
      }
    }
    syncSelectionFillHighlight(canvas!.getActiveObject() as any);
    canvas!.requestRenderAll();
  });

  // 2026-09-15 chenweihua：多选切换 / 取消选中时恢复或换高亮填充
  canvas.on('selection:updated', () => {
    syncSelectionFillHighlight(canvas!.getActiveObject() as any);
    canvas!.requestRenderAll();
  });
  canvas.on('selection:cleared', () => {
    syncSelectionFillHighlight(null);
    canvas!.requestRenderAll();
  });

  // 监听元素移动，同步更新内嵌文字位置
  // 20260317-陈伟华：优化，使用节流减少更新频率，每 50ms 更新一次文字位置
  canvas.on('object:moving', (e: any) => {
    const now = Date.now();
    // 20260317-陈伟华：节流：每 50ms 更新一次文字位置
    if (now - _lastTextSyncTime < _textSyncThrottle) {
      return;
    }
    _lastTextSyncTime = now;

    const target = e.target;
    if (!target) return;
    const textObj = (target as any)._shapeTextObj;
    if (textObj) {
      const center = target.getCenterPoint();
      textObj.set({ left: center.x, top: center.y });
      textObj.setCoords();
      // 20260317-陈伟华：移动时不立即渲染，由其他事件统一触发渲染
    }
  });

  canvas.on('object:scaling', (e: any) => {
    const target = e.target;
    if (!target) return;
    const textObj = (target as any)._shapeTextObj;
    if (textObj) {
      const center = target.getCenterPoint();
      textObj.set({ left: center.x, top: center.y });
      textObj.setCoords();
    }
  });

  canvas.on('object:rotating', (e: any) => {
    const target = e.target;
    if (!target) return;
    const textObj = (target as any)._shapeTextObj;
    if (textObj) {
      const center = target.getCenterPoint();
      textObj.set({ left: center.x, top: center.y });
      textObj.setCoords();
    }
  });

  // 拦截工作区的删除操作
  // 20260321-陈伟华：性能优化，使用缓存的工作区对象，避免每次都调用 getObjects().find() 遍历整个数组
  canvas.on('before:render', () => {
    if (!canvas) return;
    const workSpaceDraw = (_cachedWorkSpaceDraw ||=
      canvas.getObjects().find(item => item.id === WorkSpaceDrawType) || null);
    if (workSpaceDraw) {
      // 确保工作区始终可选中但有正确的属性
      if (!workSpaceDraw.selectable) {
        workSpaceDraw.set({ selectable: true, evented: true });
      }
    }
  });

  // 20260321-陈伟华：性能优化：对象增减时清空工作区缓存引用（入画纠正已在 initCanvas object:added）
  // 20260913-chenweihua-工作区被误删时从当前模板补回（原先只清缓存，中央白块会一直空着）
  // 2026-09-16 chenweihua：切页 canvas.clear 会触发本事件；灌画布期间禁止抢补，避免误弹「工作区丢失」
  canvas.on('object:removed', (e: any) => {
    if (e.target?.id !== WorkSpaceDrawType) return;
    _cachedWorkSpaceDraw = null;
    void import('@/views/design/utils/designAudit').then(({ designAuditCritical }) => {
      designAuditCritical('workspace.object:removed', {
        left: e.target?.left,
        top: e.target?.top,
        width: e.target?.width,
        height: e.target?.height
      });
    });
    // 同步判断：clear/loadFromJSON 期间不补（勿等动态 import，否则 paint 已结束会误判）
    if (isDesignCanvasPaintInFlight()) return;
    const templatesStore = useTemplatesStore();
    const tpl = templatesStore.currentTemplate;
    if (!tpl || !canvas) return;
    queueMicrotask(() => {
      if (isDesignCanvasPaintInFlight()) return;
      if (!canvas) return;
      if (canvas.getObjects().some((o: any) => o.id === WorkSpaceDrawType)) return;
      // 空画布：留给后续 loadFromJSON，勿抢补以免与灌画布打架
      if (canvas.getObjects().length === 0) return;
      void import('@/views/design/utils/designWorkspace').then(
        ({ ensureWorkspaceFabricOnCanvasIfMissing, ensureWorkSpaceInTemplate }) => {
          if (isDesignCanvasPaintInFlight()) return;
          if (!canvas) return;
          if (canvas.getObjects().some((o: any) => o.id === WorkSpaceDrawType)) return;
          if (canvas.getObjects().length === 0) return;
          ensureWorkSpaceInTemplate(tpl, 'useCanvas.object:removed', {
            suppressModal: true,
            repairAllMissingIds: true
          });
          ensureWorkspaceFabricOnCanvasIfMissing(canvas, tpl, 'useCanvas.object:removed', {
            paintInFlight: false,
            silentIfEmptyDuringPaint: true
          });
          void import('@/views/design/utils/workSpaceMonitor').then(({ checkWorkSpaceAfterPaint }) => {
            void checkWorkSpaceAfterPaint(canvas, 'object:removed.recovered');
          });
        }
      );
    });
  });
};

// 初始化模板（事件 / 变换）；灌画布只走 templatesStore.renderTemplate*
// 20260913-chenweihua-单一渲染入口：不再在此 loadFromJSON，避免与 renderTemplate 双灌
const initTemplate = async (templateId?: number) => {
  if (!canvas) return;
  const { initCommon } = useCommon();
  const templatesStore = useTemplatesStore();
  if (templateId && Number(templateId) > 0) return;

  setCanvasTransform();
  initCommon();
  initEvent();

  const { performanceMonitor } = await import('@/utils/performance');
  performanceMonitor.start('initTemplate.skipLoad', {
    serverDataLoaded: templatesStore.serverDataLoaded,
    hasTemplate: Boolean(templatesStore.currentTemplate)
  });
  performanceMonitor.end('initTemplate.skipLoad');

  if (templatesStore.serverDataLoaded && templatesStore.currentTemplate) {
    // 20260913-chenweihua-flushPending 已灌过当前页则跳过，避免 clear→空窗→再灌
    const { isCanvasBoundToCurrentPage } = await import('@/views/design/store/modules/template');
    if (!isCanvasBoundToCurrentPage()) {
      await templatesStore.renderTemplate();
    }
  }
};

export const initEditor = async (templateId?: number) => {
  const fabricStore = useFabricStore();
  const { wrapperRef } = storeToRefs(fabricStore);
  initConf();
  initCanvas();
  // 20260321-陈伟华：性能优化，Canvas 初始化完成后触发事件，CanvasCenter 网格设置监听器收到后将同步
  window.dispatchEvent(new CustomEvent('__canvas_ready__'));

  // 20260913-chenweihua-消费「数据先于 canvas」的 pending；与 initTemplate 并发同页靠 paintSerial/token 合并
  const { flushPendingDesignCanvasRender } = await import('@/views/design/store/modules/template');
  await flushPendingDesignCanvasRender();

  await initTemplate(templateId);
  const { width, height } = useElementBounding(wrapperRef.value);
  watch([width, height], () => {
    setCanvasTransform();
  });
};

export default (): [FabricCanvas] => [canvas as FabricCanvas];
