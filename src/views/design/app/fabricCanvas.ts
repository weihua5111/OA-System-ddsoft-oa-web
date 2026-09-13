import { shallowRef } from 'vue';
import type { FabricImage, FabricObject } from 'fabric';
import { Canvas, Line } from 'fabric';
import { useMainStore, useTemplatesStore } from '@/views/design/store';
import { check } from '@/views/design/utils/check';
import { nonid } from '@/views/design/utils/common';
import { WorkSpaceDrawType } from '@/views/design/configs/canvas';
import { dragSnapCoordinator } from '@/views/design/app/dragSnapCoordinator';
import { toRef } from './attribute/toRef';
import type { FabricRuler } from './fabricRuler';
import type { FabricSpacing } from './fabricSpacing';

export class FabricCanvas extends Canvas {
  public ruler?: FabricRuler;
  public spacing?: FabricSpacing;
  public loading?: FabricImage;
  public activeObject = shallowRef<FabricObject>();

  // 20260317-陈伟华-新增：网格对齐功能属性
  // 网格大小，默认 10px
  public gridSize: number = 10;
  // 是否启用网格对齐（拖拽时吸附），关闭时清除画布上的网格线
  private _gridEnabled: boolean = false;
  public get gridEnabled(): boolean {
    return this._gridEnabled;
  }
  public set gridEnabled(value: boolean) {
    this._gridEnabled = value;
    if (!value) {
      this.clearGrid();
    } else if (this._gridVisible) {
      this.drawGrid();
    }
  }
  // 网格线是否可见（由下层 getter/setter 提供）
  // 网格线样式固定实线（2026-09-14 chenweihua：不再提供虚线/用户设置）
  public gridStyle: 'solid' = 'solid';
  // 网格线颜色，默认浅灰色
  public gridColor: string = '#e0e0e0';
  // 存储网格线对象，用于显示/隐藏
  private gridLines: FabricObject[] = [];
  // 记录上次绘制时的网格参数，用于判断是否需要重绘
  private _lastGridParams: { size: number; color: string; style: string } | null = null;

  constructor(el: string | HTMLCanvasElement, options?: any) {
    super(el, options);
    // 20260317-陈伟华-新增：绑定移动事件，实现网格吸附（须在 note 之前，保证记下的是贴格后坐标）
    this.on('object:moving', this.handleObjectMoving);
    // 2026-09-14 chenweihua：每帧 moving 记下合法位置，松手 settleRelease 钉回
    this.on('object:moving', this.noteDragPosition);
    // 20260318-陈伟华-移动结束后清除上次吸附位置，确保下次移动时方向判断正确
    this.on('object:modified', this._clearGridSnapLastPosition);
    // 20260317-陈伟华-新增：缩放前设置 origin
    this.on('before:transform', this.handleBeforeTransform);
    // 20260317-陈伟华-新增：缩放结束后对齐到网格
    this.on('object:scaled', this.handleObjectScaled);
  }

  /** 2026-09-14 chenweihua：记录拖拽中元素位置，供松手钉位兜底 */
  private noteDragPosition = (e: any) => {
    if (e?.target) dragSnapCoordinator.notePosition(e.target);
  };

  // @ts-ignore
  public get _activeObject() {
    return this.activeObject ? this.activeObject.value : undefined;
  }

  public set _activeObject(value) {
    const mainStore = useMainStore();
    mainStore.setCanvasObject(value as FabricObject);
    this.activeObject.value = value;
  }

  override add(...objects: FabricObject[]): number {
    return super.add(
      ...objects.map(obj => {
        this.setDefaultAttr(obj);
        return toRef(obj);
      })
    );
  }

  // 20260319-陈伟华-修复首次加载第一个页面时错误 t2.canvas.remove is not a function
  // 原因：首次渲染时部分对象的 canvas 可能为 JSON 反序列化后的虚拟对象，不是真正的 Canvas 实例
  // 仅在对象引用有效（有 remove 方法）时才从旧画布移除，避免删除无效引用报错
  override _onObjectAdded(obj: FabricObject): void {
    const prevCanvas = obj.canvas as any;
    if (prevCanvas && prevCanvas !== this) {
      console.log('[FabricCanvas._onObjectAdded] 对象已有 canvas 引用:', {
        objId: obj.id,
        objType: obj.type,
        prevCanvasType: prevCanvas.constructor?.name,
        hasRemove: typeof prevCanvas.remove === 'function',
        prevCanvasIsThis: prevCanvas === this,
        prevCanvasKeys: prevCanvas ? Object.keys(prevCanvas).slice(0, 10) : []
      });
      if (typeof prevCanvas.remove === 'function') {
        console.log('[FabricCanvas._onObjectAdded] 从有效旧画布移除对象:', obj.id);
        prevCanvas.remove(obj);
      } else {
        console.warn(
          '[FabricCanvas._onObjectAdded] 检测到无效 canvas 引用（非 Canvas 实例），已清除。objId:',
          obj.id,
          'prevCanvas:',
          prevCanvas
        );
        obj._set('canvas', undefined);
      }
    }
    super._onObjectAdded(obj);
  }

  override insertAt(index: number, ...objects: FabricObject[]): number {
    return super.insertAt(
      index,
      ...objects.map(obj => {
        this.setDefaultAttr(obj);
        return toRef(obj);
      })
    );
  }

  private setDefaultAttr(target: FabricObject) {
    // 添加 name
    if (!target.name) {
      target.set({ name: target.type });
    }
    // 添加 id
    if (!target.id) {
      target.set({ id: nonid(8) });
    }
    if (check.isTextObject(target)) {
      target.set({ color: target.fill });
    }
    if (check.isCollection(target)) {
      target._objects.forEach(obj => {
        this.setDefaultAttr(obj);
      });
    }
  }

  // 20260317-陈伟华-新增：处理对象移动事件，实现网格吸附
  // 20260318-陈伟华-去掉节流，每次移动都吸附，确保拖拽时元素始终贴着网格线
  // 20260318-陈伟华-记录上次吸附后的对象位置，用于判断移动方向，实现"向哪边移动就吸附哪边网格线"
  // 20260319-陈伟华-修复累计误差：每次接受后立即更新 _lastMoveLeft 为接受后的新位置，而非接受前的 obj.left，确保 deltaX 能正确反映剩余移动
  private _lastMoveLeft: number | undefined = undefined;
  private _lastMoveTop: number | undefined = undefined;
  // 20260319-陈伟华-新增：记录移动开始时元素的原始位置，用于判断是否进入新移动
  private _dragStartObjLeft: number | undefined = undefined;
  private _dragStartObjTop: number | undefined = undefined;
  /** 2026-09-14 chenweihua：拖拽期间缓存工作区原点，避免每帧 getObjects().find */
  private _gridOriginCache: { x: number; y: number } | null = null;

  // 20260318-陈伟华-移动结束后清除移动开始时的元素位置，确保下次移动时方向判断正确
  // 20260319-陈伟华-同时清除移动开始时的元素位置
  private _clearGridSnapLastPosition = () => {
    this._lastMoveLeft = undefined;
    this._lastMoveTop = undefined;
    this._dragStartObjLeft = undefined;
    this._dragStartObjTop = undefined;
    this._gridOriginCache = null;
  };

  /** 工作区视觉左上角 = 网格原点（与格线绘制一致；拖拽内缓存） */
  public getGridOrigin(): { x: number; y: number } {
    if (this._gridOriginCache) return this._gridOriginCache;
    const ws = this.getWorkSpaceDraw() as FabricObject | undefined;
    if (ws?.getBoundingRect) {
      const r = ws.getBoundingRect();
      this._gridOriginCache = { x: r.left, y: r.top };
    } else {
      this._gridOriginCache = { x: (ws as any)?.left ?? 0, y: (ws as any)?.top ?? 0 };
    }
    return this._gridOriginCache;
  }

  /** 将世界坐标量化到当前格子 */
  private quantizeLeftTop(left: number, top: number): { left: number; top: number } {
    const gridSize = Math.max(this.gridSize, 1);
    const { x: ox, y: oy } = this.getGridOrigin();
    return {
      left: Math.round((left - ox) / gridSize) * gridSize + ox,
      top: Math.round((top - oy) / gridSize) * gridSize + oy
    };
  }

  /**
   * 2026-09-14 chenweihua：按视觉 AABB 左/上贴格（勿量化 obj.left/top——中心原点/描边会对不齐格线）。
   */
  public snapObjectAabbToGrid(obj: FabricObject): boolean {
    if (!this.gridEnabled || !obj?.getBoundingRect) return false;
    const rect = obj.getBoundingRect();
    const q = this.quantizeLeftTop(rect.left, rect.top);
    const dx = q.left - rect.left;
    const dy = q.top - rect.top;
    if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) return false;
    obj.set({
      left: (obj.left ?? 0) + dx,
      top: (obj.top ?? 0) + dy
    });
    obj.setCoords();
    return true;
  }

  /**
   * 2026-09-14 chenweihua：开网格后移动必须视觉左/上贴格，步进=当前 gridSize。
   */
  private handleObjectMoving = (e: any) => {
    if (!this.gridEnabled) return;

    const obj = e.target;
    if (!obj) return;

    const rawLeft = obj.left ?? 0;
    const rawTop = obj.top ?? 0;
    if (this._dragStartObjLeft === undefined) {
      this._dragStartObjLeft = rawLeft;
      this._dragStartObjTop = rawTop;
    }

    this.snapObjectAabbToGrid(obj);
    this._lastMoveLeft = obj.left ?? 0;
    this._lastMoveTop = obj.top ?? 0;
    // 硬贴格后只 ensureFrame；grid 提案在仅边/等距改位时由 flush 再钉，避免每帧重复候选
    dragSnapCoordinator.ensureFrame(obj);
  };

  // 缩放锚点由 Fabric transform 负责，不再改 object.origin
  // 2026-09-14 chenweihua：缩放松手不再改 left/top（网格改尺寸会整块跳）
  private handleBeforeTransform = (_e: any) => {
    // no-op：保留钩子以便后续扩展；热路径不打日志
  };

  private handleObjectScaled = (_e: any) => {
    // 故意不改 left/top/scale：用户要求固定边缩放绝对禁止整块位移/跳动
  };
  private getWorkSpaceDraw() {
    return this.getObjects().find((item: any) => item.id === WorkSpaceDrawType);
  }

  // 20260317-陈伟华-新增：将对象的坐标吸附到网格
  private snapObjectToGrid(obj: FabricObject, _options?: { adjustLeft?: boolean; adjustTop?: boolean }) {
    this.snapObjectAabbToGrid(obj);
  }

  // 20260319-陈伟华-重构：按移动方向将对象对角吸附到网格线（向右移动则靠右吸附，向左则左边贴网格，向上下同理）
  // 返回吸附后的新位置{newLeft, newTop}，供调用方更新位置
  // options.apply=false：只算不写，供拖拽多源 snap 合并（2026-09-13 chenweihua）
  // 2026-09-14 chenweihua：保留供兼容；移动主路径已改为 left/top 量化
  private snapObjectToGridByDirection(
    obj: FabricObject,
    currentLeft: number,
    currentTop: number,
    directionX?: 'left' | 'right',
    directionY?: 'up' | 'down',
    options?: { apply?: boolean }
  ): { newLeft: number; newTop: number } | null {
    if (!this.gridEnabled) return null;
    const gridSize = Math.max(this.gridSize, 1);
    const { x: offsetX, y: offsetY } = this.getGridOrigin();

    let newLeft: number = currentLeft;
    let newTop: number = currentTop;

    if (directionX === 'right') {
      const objWidth = (obj.width ?? 0) * (obj.scaleX ?? 1);
      const rightEdge = currentLeft + objWidth;
      const nextGridRight = Math.ceil((rightEdge - offsetX) / gridSize) * gridSize + offsetX;
      newLeft = nextGridRight - objWidth;
    } else if (directionX === 'left') {
      const leftEdge = currentLeft;
      const prevGridLeft = Math.floor((leftEdge - offsetX) / gridSize) * gridSize + offsetX;
      newLeft = prevGridLeft;
    }

    if (directionY === 'down') {
      const objHeight = (obj.height ?? 0) * (obj.scaleY ?? 1);
      const bottomEdge = currentTop + objHeight;
      const nextGridBottom = Math.ceil((bottomEdge - offsetY) / gridSize) * gridSize + offsetY;
      newTop = nextGridBottom - objHeight;
    } else if (directionY === 'up') {
      const topEdge = currentTop;
      const prevGridTop = Math.floor((topEdge - offsetY) / gridSize) * gridSize + offsetY;
      newTop = prevGridTop;
    }

    const apply = options?.apply !== false;
    if (apply && (newLeft !== currentLeft || newTop !== currentTop)) {
      obj.set({
        left: newLeft,
        top: newTop
      });
      obj.setCoords();
    }

    return { newLeft, newTop };
  }

  /**
   * 2026-09-14 chenweihua：键盘移动后视觉左/上贴格（步进已在热键侧取 gridSize）。
   */
  public snapActiveObjectToGrid() {
    if (!this.gridEnabled) return;
    const obj = this.getActiveObject();
    if (!obj) return;
    this._gridOriginCache = null;
    this.snapObjectAabbToGrid(obj);
  }

  // 20260318-陈伟华-响应式调用：将当前选中对象在指定方向上吸附到网格线（每次调用按 gridSize 移动）
  // 2026-09-14 chenweihua：按方向移一格后按 AABB 贴格
  public snapActiveObjectEdgeToGrid(direction: 'left' | 'right' | 'up' | 'down') {
    if (!this.gridEnabled) return;
    const obj = this.getActiveObject();
    if (!obj) return;
    const gridSize = Math.max(this.gridSize, 1);
    let left = obj.left ?? 0;
    let top = obj.top ?? 0;
    if (direction === 'left') left -= gridSize;
    else if (direction === 'right') left += gridSize;
    else if (direction === 'up') top -= gridSize;
    else if (direction === 'down') top += gridSize;
    obj.set({ left, top });
    obj.setCoords();
    this.snapObjectAabbToGrid(obj);
  }

  // 允许随时绘制网格，只有一层：先清除历史网格 Line，再只画一层
  public drawGrid() {
    // 1. 关闭网格时：移除画布上所有网格线并清空缓存
    if (!this.gridEnabled || !this.gridVisible) {
      this._removeAllGridLikeLines();
      this.requestRenderAll();
      return;
    }

    // 2. 要显示网格时：先彻底清掉画布上所有网格线，确保不会叠层
    this._removeAllGridLikeLines();
    // 3. 只画一层 Fabric Line（2026-09-14 chenweihua：回退 overlay，修复网格不显示）
    this._createGridLines();
    this._lastGridParams = { size: this.gridSize, color: this.gridColor, style: this.gridStyle };

    const pairs: Array<{ obj: FabricObject; parent: any }> = [];
    this._getAllObjects(this.getObjects(), pairs);
    const count = pairs.filter(({ obj }) => this._isGridLine(obj)).length;
    console.log(`[drawGrid] 绘制完成，共${count}条（仅一层），gridSize=${this.gridSize}，color=${this.gridColor}`);
  }

  // 清空网格状态（切换页面/清空画布后调用）
  public clearGridState() {
    this._removeAllGridLikeLines();
    this._lastGridParams = null;
  }

  // 获取所有对象（含嵌套在 Group 内的）
  private _getAllObjects(
    objects: FabricObject[],
    result: Array<{ obj: FabricObject; parent: any }>,
    parent: any = this
  ) {
    for (const obj of objects) {
      result.push({ obj, parent });
      const group = obj as any;
      if (group.type === 'group' && group._objects) {
        this._getAllObjects(group._objects, result, group);
      }
    }
  }

  // 隐藏网格线：仅从画布移除，不清除存储的网格线对象
  private _hideGridLines() {
    const pairs: Array<{ obj: FabricObject; parent: any }> = [];
    this._getAllObjects(this.getObjects(), pairs);

    const toHide = pairs.filter(({ obj }) => this._isGridLine(obj));
    let hidden = 0;
    for (const { obj, parent } of toHide) {
      if (parent === this) {
        this.remove(obj);
      } else if (parent && typeof parent.remove === 'function') {
        parent.remove(obj);
      }
      hidden++;
    }
    this.requestRenderAll();
    if (hidden > 0) {
      console.log(`[drawGrid] 隐藏网格线 ${hidden} 条（保留对象，gridLines 存储未清空）`);
    }
  }

  // 显示网格线：将存储的网格线重新添加到画布
  private _showGridLines() {
    if (this.gridLines.length === 0) return;

    for (const line of this.gridLines) {
      this.add(line);
    }
    this.requestRenderAll();
    console.log(`[drawGrid] 显示网格线 ${this.gridLines.length} 条`);
  }

  // 强制移除所有可疑线（关闭网格时的兜底清理）
  private _forceRemoveAllLine() {
    const pairs: Array<{ obj: FabricObject; parent: any }> = [];
    this._getAllWithParent(this.getObjects(), this, pairs);
    let removed = 0;
    for (const { obj, parent } of pairs) {
      const type = (obj.type || '').toLowerCase();
      if (type !== 'line') continue;
      // 可疑特征：不可选 + (线宽为 1 或无)
      if (obj.selectable === false) {
        const sw = (obj as any).strokeWidth;
        if (sw === 1 || sw === undefined || sw === null) {
          if (parent === this) {
            this.remove(obj);
          } else if (parent && typeof parent.remove === 'function') {
            parent.remove(obj);
          }
          removed++;
        }
      }
    }
    this.gridLines = [];
    this.requestRenderAll();
    if (removed > 0) {
      console.log(`[drawGrid] 移除网格线 ${removed} 条`);
      // 同步到本地模板（保存时会自动过滤）
      const templatesStore = useTemplatesStore();
      templatesStore.syncTemplateFromCanvas();
    }
  }

  // 递归收集 (对象, 父级) 列表，含 Group 内
  private _getAllWithParent(list: FabricObject[], parent: any, out: Array<{ obj: FabricObject; parent: any }>): void {
    for (const obj of list) {
      out.push({ obj, parent });
      const group = obj as any;
      if (group._objects && Array.isArray(group._objects)) {
        this._getAllWithParent(group._objects, group, out);
      }
    }
  }

  // 判断是否为网格线（必须带 gridLine 标记，排除误差）
  private _isGridLine(obj: FabricObject): boolean {
    if ((obj as any).gridLine === true) return true;
    return false;
  }

  // 判断是否为假网格线：带标记 或 符合特征（Line、不存在选中、线宽1），用于彻底清理避免多层
  private _isGridLikeLine(obj: FabricObject): boolean {
    if ((obj as any).gridLine === true) return true;
    const type = (obj.type || '').toLowerCase();
    if (type !== 'line') return false;
    if (obj.selectable !== false) return false;
    const sw = (obj as any).strokeWidth;
    if (sw !== 1 && sw !== undefined && sw !== null) return false;
    return true;
  }

  // 移除画布上所有网格线（仅带 gridLine 标记的）
  private _removeAllGridLines() {
    const pairs: Array<{ obj: FabricObject; parent: any }> = [];
    this._getAllWithParent(this.getObjects(), this, pairs);
    const toRemove = pairs.filter(({ obj }) => this._isGridLine(obj));
    let removed = 0;
    for (const { obj, parent } of toRemove) {
      if (parent === this) this.remove(obj);
      else if (parent && typeof parent.remove === 'function') parent.remove(obj);
      removed++;
    }
    this.gridLines = [];
    this.requestRenderAll();
    if (removed > 0) {
      const templatesStore = useTemplatesStore();
      templatesStore.syncTemplateFromCanvas();
    }
  }

  // 移除画布上所有像网格的线（含无标记的线/模板暂留），确保不会多层叠加
  private _removeAllGridLikeLines() {
    const pairs: Array<{ obj: FabricObject; parent: any }> = [];
    this._getAllWithParent(this.getObjects(), this, pairs);
    const toRemove = pairs.filter(({ obj }) => this._isGridLikeLine(obj));
    let removed = 0;
    for (const { obj, parent } of toRemove) {
      if (parent === this) this.remove(obj);
      else if (parent && typeof parent.remove === 'function') parent.remove(obj);
      removed++;
    }
    this.gridLines = [];
    this._lastGridParams = null;
    this.requestRenderAll();
    if (removed > 0) {
      const templatesStore = useTemplatesStore();
      templatesStore.syncTemplateFromCanvas();
    }
  }

  // 创建一层网格线（Fabric Line，可导出过滤）
  private _createGridLines() {
    const workSpaceDraw = this.getWorkSpaceDraw();
    let wsLeft: number;
    let wsTop: number;
    let wsWidth: number;
    let wsHeight: number;
    let insertIndex: number;

    if (workSpaceDraw) {
      // 2026-09-14 chenweihua：与吸附同源——用视觉 AABB，避免 origin=center 时格线错位
      const r = workSpaceDraw.getBoundingRect?.() ?? {
        left: workSpaceDraw.left || 0,
        top: workSpaceDraw.top || 0,
        width: (workSpaceDraw.width || 0) * (workSpaceDraw.scaleX || 1),
        height: (workSpaceDraw.height || 0) * (workSpaceDraw.scaleY || 1)
      };
      wsLeft = r.left;
      wsTop = r.top;
      wsWidth = r.width ?? 0;
      wsHeight = r.height ?? 0;
      const workSpaceIndex = this.getObjects().indexOf(workSpaceDraw);
      insertIndex = workSpaceIndex >= 0 ? workSpaceIndex + 1 : this.getObjects().length;
    } else {
      const w = this.getWidth() || 800;
      const h = this.getHeight() || 600;
      wsLeft = 0;
      wsTop = 0;
      wsWidth = w;
      wsHeight = h;
      insertIndex = this.getObjects().length;
    }

    const gridSize = Math.max(this.gridSize, 1);
    const gridColor = this.gridColor;
    // 2026-09-14 chenweihua：网格固定实线
    const lineDashArray = undefined;
    this.gridLines = [];

    const vCount = Math.ceil(wsWidth / gridSize) + 1;
    const hCount = Math.ceil(wsHeight / gridSize) + 1;
    console.log(`[drawGrid] 将创建垂直线${vCount}条，水平线${hCount}条，gridSize=${gridSize}`);

    for (let x = wsLeft; x <= wsLeft + wsWidth; x += gridSize) {
      const line = new Line([x, wsTop, x, wsTop + wsHeight], {
        stroke: gridColor,
        strokeWidth: 1,
        strokeDashArray: lineDashArray,
        selectable: false,
        evented: false,
        excludeFromExport: true,
        gridLine: true
      } as any);
      this.add(line);
      this.gridLines.push(line);
      if (line.moveTo) {
        line.moveTo(insertIndex);
      }
    }

    for (let y = wsTop; y <= wsTop + wsHeight; y += gridSize) {
      const line = new Line([wsLeft, y, wsLeft + wsWidth, y], {
        stroke: gridColor,
        strokeWidth: 1,
        strokeDashArray: lineDashArray,
        selectable: false,
        evented: false,
        excludeFromExport: true,
        gridLine: true
      } as any);
      this.add(line);
      this.gridLines.push(line);
      if (line.moveTo) {
        line.moveTo(insertIndex);
      }
    }

    this.requestRenderAll();
  }

  // 供外部调用的移除网格（关闭吸附时调用）
  public clearGrid() {
    this._removeAllGridLikeLines();
  }

  // 20260317-陈伟华-新增：设置网格可见性的监听器
  // 当 gridVisible 属性改变时，自动重绘网格
  public set gridVisible(value: boolean) {
    this._gridVisible = value;
    this.drawGrid();
  }

  public get gridVisible(): boolean {
    return this._gridVisible;
  }

  // 私有属性存储
  private _gridVisible: boolean = false;

  // 20260317-陈伟华-新增：网格配置持久化存储键名
  private static readonly GRID_STORAGE_KEY = 'editor_grid_config';

  // 20260317-陈伟华-新增：保存网格配置到 localStorage
  public saveGridConfig() {
    try {
      const config = {
        gridSize: this.gridSize,
        gridEnabled: this.gridEnabled,
        gridVisible: this.gridVisible,
        gridStyle: this.gridStyle,
        gridColor: this.gridColor
      };
      localStorage.setItem(FabricCanvas.GRID_STORAGE_KEY, JSON.stringify(config));
    } catch (e) {
      console.warn('[FabricCanvas] 保存网格配置失败:', e);
    }
  }

  // 20260317-陈伟华-新增：从 localStorage 加载网格配置
  public loadGridConfig(): boolean {
    try {
      const stored = localStorage.getItem(FabricCanvas.GRID_STORAGE_KEY);
      if (stored) {
        const config = JSON.parse(stored);
        this.gridSize = typeof config.gridSize === 'number' ? config.gridSize : 10;
        this.gridEnabled = typeof config.gridEnabled === 'boolean' ? config.gridEnabled : false;
        this._gridVisible = typeof config.gridVisible === 'boolean' ? config.gridVisible : false;
        this.gridStyle = 'solid';
        this.gridColor = typeof config.gridColor === 'string' ? config.gridColor : '#e0e0e0';
        return true;
      }
    } catch (e) {
      console.warn('[FabricCanvas] 加载网格配置失败:', e);
    }
    return false;
  }
}
