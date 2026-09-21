/**
 * 协作感知消息解析。内容通道已废止。
 * 20260919-chenweihua / 20260920
 */

import { describe, expect, it } from 'vitest';
import { parseCollabMessage } from './protocol';

describe('collab/protocol', () => {
  it('非法消息丢弃', () => {
    expect(parseCollabMessage(null)).toBeNull();
    expect(parseCollabMessage({ t: 'board' })).toBeNull();
    expect(parseCollabMessage({ t: 'board', from: 'a', pages: [] })).toBeNull();
    expect(parseCollabMessage({ t: 'cursor', from: 'a' })).toBeNull();
    expect(parseCollabMessage({ t: 'cursor', from: 'a', x: Number.NaN, y: 1 })).toBeNull();
  });

  it('leave / cursor / hello / view 可解析', () => {
    expect(parseCollabMessage({ t: 'leave', from: 'a' })).toEqual({ t: 'leave', from: 'a' });
    expect(parseCollabMessage({ t: 'hello', from: 'a' })).toEqual({ t: 'hello', from: 'a' });
    const cursor = parseCollabMessage({ t: 'cursor', from: 'a', x: 1, y: 2, name: '甲', color: '#fff' });
    expect(cursor?.t).toBe('cursor');
    const view = parseCollabMessage({ t: 'view', from: 'a', x: 1, y: 2, zoom: 1.5, pageId: 'p1' });
    expect(view).toEqual({ t: 'view', from: 'a', x: 1, y: 2, zoom: 1.5, pageId: 'p1' });
  });
});
