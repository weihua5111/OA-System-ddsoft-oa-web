/**
 * 20260922-chenweihua
 * 复制/粘贴属性单测（P1-T13-02）。
 */

import { describe, expect, it } from 'vitest';
import type { ComponentSchema } from '../types';
import { cloneAttributes, extractAttributes } from './styleClipboard';

function node(partial: Partial<ComponentSchema> & Pick<ComponentSchema, 'id'>): ComponentSchema {
  return {
    // id 由末尾 ...partial 提供（partial 必含 id），此处不再显式声明，避免 TS2783 重复覆盖
    type: partial.type ?? 'rect',
    name: partial.name ?? '框',
    left: partial.left ?? 0,
    top: partial.top ?? 0,
    width: partial.width ?? 100,
    height: partial.height ?? 80,
    rotate: partial.rotate ?? 0,
    radius: partial.radius ?? 0,
    opacity: partial.opacity ?? 1,
    locked: false,
    hidden: false,
    style: partial.style,
    props: {},
    ...partial
  } as ComponentSchema;
}

describe('core/styleClipboard', () => {
  it('抽出样式与透明度圆角，不带几何与名称', () => {
    const source = node({
      id: 'a',
      name: '源',
      left: 40,
      top: 60,
      width: 200,
      height: 120,
      radius: 8,
      opacity: 0.7,
      style: {
        fill: { type: 'solid', color: '#ff0000', opacity: 1 },
        stroke: { color: '#000000', width: 2 },
        blendMode: 'multiply'
      }
    });
    const payload = extractAttributes(source);
    expect(payload.opacity).toBe(0.7);
    expect(payload.radius).toBe(8);
    expect(payload.style.fill).toEqual({ type: 'solid', color: '#ff0000', opacity: 1 });
    expect(payload.style.blendMode).toBe('multiply');
    // 改源不影响载荷
    source.style!.fill = { type: 'solid', color: '#00ff00', opacity: 1 };
    expect(payload.style.fill).toEqual({ type: 'solid', color: '#ff0000', opacity: 1 });
  });

  it('cloneAttributes 再改互不影响', () => {
    const payload = extractAttributes(
      node({
        id: 'b',
        style: { fill: { type: 'solid', color: '#112233', opacity: 1 } }
      })
    );
    const copy = cloneAttributes(payload);
    copy.style.fill = { type: 'solid', color: '#abcdef', opacity: 1 };
    copy.opacity = 0.2;
    expect(payload.style.fill).toEqual({ type: 'solid', color: '#112233', opacity: 1 });
    expect(payload.opacity).toBe(1);
  });
});
