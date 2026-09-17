import type { Canvas } from 'fabric/fabric-impl';
import {
  WorkSpaceClipType,
  WorkSpaceDrawType,
  WorkSpaceMaskType,
  WorkSpaceSafeType
} from '@/views/design/configs/canvas';
import type { CanvasElement } from '@/views/design/types/canvas';

export default () => {
  /** 2026-09-17 chenweihua：只校正工作区壳层；业务对象相对次序保持「后加在上」 */
  const setZindex = (canvas: Canvas) => {
    const objects = canvas.getObjects() as CanvasElement[];
    const draw = objects.find(ele => ele.id === WorkSpaceDrawType);
    const mask = objects.find(ele => ele.id === WorkSpaceMaskType);
    const clip = objects.find(ele => ele.id === WorkSpaceClipType);
    const safe = objects.find(ele => ele.id === WorkSpaceSafeType);
    if (draw) canvas.sendObjectToBack(draw);
    if (mask) canvas.bringObjectToFront(mask);
    if (clip) canvas.bringObjectToFront(clip);
    if (safe) canvas.bringObjectToFront(safe);
  };
  return {
    setZindex
  };
};
