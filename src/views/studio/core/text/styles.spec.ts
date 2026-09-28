/**
 * 文本样式库纯函数单测。20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import {
  createTextStyleDef,
  extractTextStylePayload,
  resolveNodeTextStyle,
  textStylePayloadToStylePatch
} from './styles';

describe('core/text/styles', () => {
  it('extract / payload patch 往返字段', () => {
    const payload = extractTextStylePayload({
      fontSize: 18,
      fontWeight: 600,
      color: '#222',
      fill: { type: 'solid', color: '#fff' }
    });
    expect(payload).toEqual({ fontSize: 18, fontWeight: 600, color: '#222' });
    expect(textStylePayloadToStylePatch(payload)).toEqual(payload);
  });

  it('createTextStyleDef 生成 id', () => {
    const def = createTextStyleDef('标题', { fontSize: 24, fontWeight: 700 }, { now: 1 });
    expect(def.name).toBe('标题');
    expect(def.id.startsWith('ts_')).toBe(true);
    expect(def.createdAt).toBe(1);
  });

  it('resolveNodeTextStyle 库底 + 节点覆盖', () => {
    const lib = [createTextStyleDef('H1', { fontSize: 32, color: '#000' }, { now: 1 })];
    lib[0]!.id = 'ts_fixed';
    const resolved = resolveNodeTextStyle({ fontSize: 20 }, 'ts_fixed', lib);
    expect(resolved.fontSize).toBe(20);
    expect(resolved.color).toBe('#000');
  });
});
