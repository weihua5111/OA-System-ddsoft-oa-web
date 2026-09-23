/**
 * Token 绑定解析（Dom/Canvas2D 共用）+ L2 缓存。20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import {
  applyTokenPaintToCss,
  clearTokenPaintCache,
  nodeWithResolvedTokens,
  resolveTokenPaint
} from './applyBindings';
import { createToken, createTokenCollection } from './mutate';
import { clearTokenCache } from './resolve';
import type { ComponentSchema } from '../../types/schema';

function baseNode(partial: Partial<ComponentSchema> = {}): ComponentSchema {
  return {
    id: 'n1',
    type: 'rect',
    left: 0,
    top: 0,
    width: 100,
    height: 40,
    rotate: 0,
    name: 'r',
    zIndex: 0,
    locked: false,
    hidden: false,
    groupId: null,
    parentId: null,
    style: {
      fill: { type: 'solid', color: '#ffffff', opacity: 1 },
      stroke: { color: '#000000', width: 1 }
    },
    radius: 0,
    opacity: 1,
    props: {},
    ...partial
  };
}

describe('core/token/applyBindings', () => {
  it('resolveTokenPaint 解析 fill/radius/spacing', () => {
    clearTokenCache();
    const col = createTokenCollection('T');
    const fill = createToken('c/fill', 'color', col.modes);
    fill.values.light = { kind: 'literal', value: '#0d99ff' };
    const radius = createToken('r/md', 'radius', col.modes);
    radius.values.light = { kind: 'literal', value: 12 };
    const spacing = createToken('s/base', 'spacing', col.modes);
    spacing.values.light = { kind: 'literal', value: 8 };
    col.tokens = [fill, radius, spacing];
    const paint = resolveTokenPaint(
      {
        fillTokenId: fill.id,
        radiusTokenId: radius.id,
        spacingTokenId: spacing.id,
        strokeTokenId: 'missing'
      },
      [col],
      'light'
    );
    expect(paint).toEqual({ fill: '#0d99ff', radius: 12, spacing: 8 });
  });

  it('applyTokenPaintToCss', () => {
    const css = applyTokenPaintToCss({}, { fill: '#111', radius: 4, spacing: 8 });
    expect(css.background).toBe('#111');
    expect(css.borderRadius).toBe('4px');
    expect(css.padding).toBe('8px');
  });

  it('nodeWithResolvedTokens 无绑定返回原引用；L2 第二次同键同引用', () => {
    clearTokenCache();
    clearTokenPaintCache();
    const node = baseNode();
    expect(nodeWithResolvedTokens(node, [], 'light')).toBe(node);

    const col = createTokenCollection('T');
    const fill = createToken('c/fill', 'color', col.modes);
    fill.values.light = { kind: 'literal', value: '#112233' };
    col.tokens = [fill];
    const bound = baseNode({ tokenBindings: { fillTokenId: fill.id } });
    const a = nodeWithResolvedTokens(bound, [col], 'light');
    const b = nodeWithResolvedTokens(bound, [col], 'light');
    expect(a).not.toBe(bound);
    expect(a).toBe(b);
    expect(a.style?.fill).toEqual({ type: 'solid', color: '#112233', opacity: 1 });
  });
});
