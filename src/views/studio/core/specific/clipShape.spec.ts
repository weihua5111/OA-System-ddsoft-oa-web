/**
 * 图片形状裁剪（D3-3.19）纯函数单测。20260930-chenweihua
 */

import { describe, expect, it } from 'vitest';
import { IMAGE_CLIP_SHAPE_OPTIONS, imageClipShapePathD, readImageClipShape } from './clipShape';

describe('core/specific/clipShape', () => {
  it('readImageClipShape 合法形状原样返回', () => {
    expect(readImageClipShape('shapeEllipse')).toBe('shapeEllipse');
    expect(readImageClipShape('shapeCloud')).toBe('shapeCloud');
    expect(readImageClipShape('shapeHeart')).toBe('shapeHeart');
  });

  it('readImageClipShape 非法/缺省一律回退 none', () => {
    expect(readImageClipShape(undefined)).toBe('none');
    expect(readImageClipShape(null)).toBe('none');
    expect(readImageClipShape('')).toBe('none');
    expect(readImageClipShape('shapeRect')).toBe('none');
    expect(readImageClipShape('bogus')).toBe('none');
    expect(readImageClipShape(123)).toBe('none');
    expect(readImageClipShape('none')).toBe('none');
  });

  it('IMAGE_CLIP_SHAPE_OPTIONS 以 none 开头且全部可识别', () => {
    expect(IMAGE_CLIP_SHAPE_OPTIONS[0]!.type).toBe('none');
    for (const opt of IMAGE_CLIP_SHAPE_OPTIONS) {
      expect(readImageClipShape(opt.type)).toBe(opt.type);
      expect(opt.label.length).toBeGreaterThan(0);
    }
  });

  it('imageClipShapePathD none / 非法尺寸返回 null，形状返回 d', () => {
    expect(imageClipShapePathD('none', 100, 50)).toBeNull();
    expect(imageClipShapePathD('shapeEllipse', 0, 50)).toBeNull();
    expect(imageClipShapePathD('shapeEllipse', 100, -1)).toBeNull();
    const d = imageClipShapePathD('shapeTriangle', 100, 50);
    expect(d).toContain('M50 0');
    expect(d).toContain('Z');
  });

  it('形状 path 覆盖全部候选（云朵为多子路径非零填充）', () => {
    for (const opt of IMAGE_CLIP_SHAPE_OPTIONS) {
      if (opt.type === 'none') continue;
      const d = imageClipShapePathD(opt.type, 120, 80);
      expect(d).not.toBeNull();
      expect(d!.length).toBeGreaterThan(4);
    }
  });
});
