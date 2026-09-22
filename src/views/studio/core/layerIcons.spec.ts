/**
 * 图层图标 / 缩略图单测（P1-T26-11）。20260922-chenweihua
 */
import { describe, expect, it } from 'vitest';
import { layerTypeIcon, layerTypeIconEntries } from './layerIcons';
import { layerThumbOf } from './layerThumb';
import type { ComponentSchema, ComponentType } from '../types/schema';

function node(partial: Partial<ComponentSchema> & { id: string; type: ComponentType }): ComponentSchema {
  return {
    name: partial.name ?? partial.id,
    left: 0,
    top: 0,
    width: 100,
    height: 40,
    rotate: 0,
    zIndex: 1,
    locked: false,
    hidden: false,
    groupId: null,
    parentId: null,
    ...partial
  } as ComponentSchema;
}

describe('layerTypeIcon', () => {
  it('覆盖全部 ComponentType 且类名为完整字面量', () => {
    const map = layerTypeIconEntries();
    for (const [type, icon] of Object.entries(map)) {
      expect(icon.startsWith('i-lucide-')).toBe(true);
      expect(layerTypeIcon(type as ComponentType)).toBe(icon);
    }
  });

  it('未知类型回退 box', () => {
    expect(layerTypeIcon('not-a-type')).toBe('i-lucide-box');
  });
});

describe('layerThumbOf', () => {
  it('纯色填充 → fill', () => {
    const t = layerThumbOf(
      node({
        id: 'a',
        type: 'rect',
        style: { fill: { type: 'solid', color: '#2563eb', opacity: 1 } }
      })
    );
    expect(t).toEqual({ kind: 'fill', color: '#2563eb' });
  });

  it('文本取首字', () => {
    const t = layerThumbOf(
      node({ id: 't', type: 'text', props: { text: '你好世界' }, style: { color: '#111' } })
    );
    expect(t).toEqual({ kind: 'text', letter: '你', color: '#111' });
  });

  it('图片取 src', () => {
    const t = layerThumbOf(node({ id: 'i', type: 'image', props: { src: 'https://x/a.png' } }));
    expect(t).toEqual({ kind: 'image', url: 'https://x/a.png' });
  });

  it('无信号 → none', () => {
    expect(layerThumbOf(node({ id: 'v', type: 'vector' }))).toEqual({ kind: 'none' });
  });

  it('线性渐变取首停靠色', () => {
    const t = layerThumbOf(
      node({
        id: 'g',
        type: 'rect',
        style: {
          fill: {
            type: 'linear',
            angle: 90,
            stops: [
              { pos: 0, color: '#ff0000' },
              { pos: 1, color: '#0000ff' }
            ]
          }
        }
      })
    );
    expect(t).toEqual({ kind: 'fill', color: '#ff0000' });
  });
});
