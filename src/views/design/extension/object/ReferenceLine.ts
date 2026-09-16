import type { TPointerEvent, TPointerEventInfo } from 'fabric';
import { Line, Point, classRegistry } from 'fabric';
import type { ReferenceLineProps } from '@/views/design/types/canvas';
import type { FabricCanvas } from '@/views/design/app/fabricCanvas';

export class ReferenceLine extends Line {
  static type: string = 'ReferenceLine';
  public axis: string | undefined = '';

  constructor(point: number | [number, number, number, number], options: Partial<ReferenceLineProps> = {}) {
    // 璁剧疆鏂扮殑鐐?    // point += 100
    const size = 999999;
    let points = options.axis === 'horizontal' ? [-size, 0, size, 0] : [0, -size, 0, size];
    if (typeof point === 'object') {
      points = point;
    }
    if (typeof point === 'number') {
      points = options.axis === 'horizontal' ? [-size, point, size, point] : [point, -size, point, size];
    }

    const isHorizontal = options.axis === 'horizontal';
    options[isHorizontal ? 'lockMovementX' : 'lockMovementY'] = true;
    // 2026-09-16 chenweihua：Fabric6 type 只读，序列化带回的 type 传入会打 "Setting type has no effect"
    const { type: _omitType, ...safeOptions } = options as Record<string, unknown>;
    super(points as [number, number, number, number], safeOptions as Partial<ReferenceLineProps>);
    this.axis = options.axis;
    this.initEvent();
    this.hoverCursor = isHorizontal ? 'ns-resize' : 'ew-resize';
  }

  public initEvent() {
    const callback = () => {};

    this.on('mousedown:before', (e: TPointerEventInfo<TPointerEvent>) => {
      if (this.activeOn === 'down') {
        this.canvas?.setActiveObject(this, e.e);
      }
    });

    this.on('moving', (e: TPointerEventInfo<TPointerEvent>) => {
      if (this.isPointOnRuler(e.e)) {
        this.moveCursor = 'not-allowed';
      } else {
        this.moveCursor = this.isHorizontal() ? 'ns-resize' : 'ew-resize';
      }
      this.canvas?.fire('referenceline:moving', {
        target: this,
        e: e.e
      });
    });

    this.on('mouseup', (e: TPointerEventInfo<TPointerEvent>) => {
      if (this.isPointOnRuler(e.e)) {
        this.canvas?.remove(this);
        return;
      }
      this.moveCursor = this.isHorizontal() ? 'ns-resize' : 'ew-resize';
      this.selectable = false;
      this.canvas?.fire('referenceline:mouseup', {
        target: this,
        e: e.e
      });
      this.canvas?.fire('object:modified');
    });

    this.on('removed', () => {
      this.off('removed', callback);
      this.off('mousedown:before', callback);
      this.off('moving', callback);
      this.off('mouseup', callback);
      this.canvas?.fire('object:modified');
    });
  }

  isHorizontal() {
    return this.height === 0;
  }

  getBoundingRect(absolute?: boolean, calculate?: boolean) {
    this.canvas?.bringObjectToFront(this);
    const isHorizontal = this.isHorizontal();
    const rect = super.getBoundingRect();
    rect[isHorizontal ? 'top' : 'left'] += rect[isHorizontal ? 'height' : 'width'] / 2;
    rect[isHorizontal ? 'height' : 'width'] = 0;
    return rect;
  }

  isPointOnRuler(e: any) {
    const isHorizontal = this.isHorizontal();
    const fabricCanvas = this.canvas as FabricCanvas;
    const hoveredRuler = fabricCanvas.ruler?.getPointHover(new Point(e.offsetX, e.offsetY));
    if ((isHorizontal && hoveredRuler === 'horizontal') || (!isHorizontal && hoveredRuler === 'vertical')) {
      return hoveredRuler;
    }
    return false;
  }

  fire(eventName: any, options?: any) {
    super.fire(eventName, options);
  }

  /**
   * 20260913-chenweihua-须为 static：实例方法不会被 classRegistry 调用，
   * 错误 _fromObject(type, options) 会在 loadFromJSON 时弄挂参考线甚至整页灌入失败
   */
  static async fromObject(options: Record<string, any>): Promise<ReferenceLine> {
    const isHorizontal =
      options.axis === 'horizontal' ||
      options.height === 0 ||
      (typeof options.y1 === 'number' && typeof options.y2 === 'number' && options.y1 === options.y2);
    const axis = options.axis || (isHorizontal ? 'horizontal' : 'vertical');
    const size = 999999;
    let point: number | [number, number, number, number];
    if (
      typeof options.x1 === 'number' &&
      typeof options.y1 === 'number' &&
      typeof options.x2 === 'number' &&
      typeof options.y2 === 'number'
    ) {
      point = [options.x1, options.y1, options.x2, options.y2];
    } else if (isHorizontal && typeof options.top === 'number') {
      point = options.top;
    } else if (!isHorizontal && typeof options.left === 'number') {
      point = options.left;
    } else if (isHorizontal) {
      point = [-size, 0, size, 0];
    } else {
      point = [0, -size, 0, size];
    }
    const { type: _t, ...rest } = options;
    return new ReferenceLine(point, { ...rest, axis });
  }
}

classRegistry.setClass(ReferenceLine, 'ReferenceLine');
