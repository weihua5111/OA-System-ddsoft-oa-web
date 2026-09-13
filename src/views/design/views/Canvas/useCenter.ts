import { Group, Point } from 'fabric';
import type { CanvasElement } from '@/views/design/types/canvas';
import { WorkSpaceDrawType, WorkSpaceThumbType } from '@/views/design/configs/canvas';
import { getObjectsBoundingBox } from '@/views/design/extension/util/common';
import useCanvas from './useCanvas';

export default () => {
  const [canvas] = useCanvas();
  const workSpaceDraw = canvas
    .getObjects()
    .filter(item => (item as CanvasElement).id === WorkSpaceDrawType)[0] as CanvasElement;
  // 20260913-chenweihua-参考线宽约 2e6，若误入包围盒会把缩放算成接近 0，画布看起来「全空」
  const objects = canvas.getObjects().filter(ele => {
    const id = (ele as CanvasElement).id;
    if (WorkSpaceThumbType.includes(id)) return false;
    if (id === WorkSpaceDrawType) return false;
    const t = (ele as any).type;
    if (t === 'ReferenceLine' || t === 'referenceline') return false;
    const w = (Number((ele as any).width) || 0) * (Number((ele as any).scaleX) || 1);
    const h = (Number((ele as any).height) || 0) * (Number((ele as any).scaleY) || 1);
    if (w > 50000 || h > 50000) return false;
    return true;
  });
  // const boundingBox = Group.prototype.getObjectsBoundingBox(objects)
  const boundingBox = getObjectsBoundingBox(objects);

  let left = 0;
  let top = 0;
  let centerPoint = canvas.getCenterPoint();
  let width = canvas.getWidth();
  let height = canvas.getHeight();
  if (boundingBox) {
    centerPoint = new Point(boundingBox.centerX, boundingBox.centerY);
    width = boundingBox.width;
    height = boundingBox.height;
    left = boundingBox.centerX - boundingBox.width / 2;
    top = boundingBox.centerY - boundingBox.height / 2;
  }
  if (workSpaceDraw) {
    // 20260913-chenweihua-必须 Number()：字符串 left 会触发 "0"+960→"0960"，absolutePan/zoom 崩溃
    const wsLeft = Number(workSpaceDraw.left) || 0;
    const wsTop = Number(workSpaceDraw.top) || 0;
    const wsW = (Number(workSpaceDraw.width) || 0) * (Number((workSpaceDraw as any).scaleX) || 1);
    const wsH = (Number(workSpaceDraw.height) || 0) * (Number((workSpaceDraw as any).scaleY) || 1);
    if (wsW > 1 && wsH > 1) {
      centerPoint = new Point(wsLeft + wsW / 2, wsTop + wsH / 2);
      width = wsW;
      height = wsH;
      left = wsLeft;
      top = wsTop;
    }
  }

  return {
    // workSpaceDraw,
    width,
    height,
    left,
    top,
    centerPoint
  };
};
