/**
 * 图层多选批量目标 id（P1-T26-11）。20260922-chenweihua
 */
import { describe, expect, it } from 'vitest';
import { resolveLayerToggleIds } from './layerBatch';

describe('resolveLayerToggleIds', () => {
  it('被点行不在选中内 → 仅本行', () => {
    const selected = ['a', 'b'];
    expect(resolveLayerToggleIds('c', selected, id => selected.includes(id))).toEqual(['c']);
  });

  it('单选且点自己 → 仅本行', () => {
    const selected = ['a'];
    expect(resolveLayerToggleIds('a', selected, id => selected.includes(id))).toEqual(['a']);
  });

  it('多选且点选中内某行 → 整批', () => {
    const selected = ['a', 'b', 'c'];
    expect(resolveLayerToggleIds('b', selected, id => selected.includes(id))).toEqual(['a', 'b', 'c']);
  });
});
