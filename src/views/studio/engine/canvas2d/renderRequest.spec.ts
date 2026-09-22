/**
 * 四级渲染请求单测。20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import {
  clearFrameFlags,
  createRenderRequestState,
  invalidateBuffer,
  isZoomPreviewActive,
  requestPan,
  requestRender,
  requestRenderActive,
  requestZoom
} from './renderRequest';

describe('canvas2d/renderRequest', () => {
  it('requestRender 作废缓冲', () => {
    const s = createRenderRequestState();
    s.bufValid = true;
    requestRender(s);
    expect(s.bufValid).toBe(false);
    expect(s.needScene).toBe(true);
  });

  it('requestPan 不碰 bufValid', () => {
    const s = createRenderRequestState();
    s.bufValid = true;
    s.needScene = false;
    requestPan(s);
    expect(s.bufValid).toBe(true);
    expect(s.needScene).toBe(true);
  });

  it('requestZoom：大场景且缓冲有效才开预览窗', () => {
    const s = createRenderRequestState();
    s.bufValid = true;
    requestZoom(s, 1000, { objectCount: 500, previewMs: 180 });
    expect(isZoomPreviewActive(s, 1100)).toBe(true);
    expect(isZoomPreviewActive(s, 1200)).toBe(false);
    const s2 = createRenderRequestState();
    s2.bufValid = true;
    requestZoom(s2, 1000, { objectCount: 10 });
    expect(s2.zoomPreviewUntil).toBe(0);
  });

  it('requestRenderActive 记下 id；clearFrameFlags 清标志', () => {
    const s = createRenderRequestState();
    requestRenderActive(s, ['a', 'b']);
    expect(s.activeIds?.has('a')).toBe(true);
    clearFrameFlags(s);
    expect(s.needScene).toBe(false);
    expect(s.activeIds).toBeNull();
    invalidateBuffer(s);
    expect(s.bufValid).toBe(false);
  });
});
