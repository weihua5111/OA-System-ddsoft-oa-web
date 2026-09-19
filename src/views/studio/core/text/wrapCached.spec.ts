/**
 * wrapCached 单测（无 Canvas 走估算路径，结果确定性）。
 * 20260919-chenweihua
 */

import { beforeEach, describe, expect, it } from 'vitest';
import { clearWrapCache, wrapCacheSizeForTest, wrapCached } from './wrapCached';

describe('wrapCached', () => {
  beforeEach(() => clearWrapCache());

  it('单行 hug：宽随内容，基线 > 0', () => {
    const r = wrapCached({
      text: 'Hello',
      style: { fontSize: 16, lineHeight: 1.2 }
    });
    expect(r.width).toBeGreaterThan(0);
    expect(r.height).toBe(Math.ceil(16 * 1.2));
    expect(r.lineCount).toBe(1);
    expect(r.baseline).toBeGreaterThan(0);
    expect(r.baseline).toBeLessThanOrEqual(r.height);
  });

  it('固定宽折行：行数增加、高度累加', () => {
    const r = wrapCached({
      text: '一二三四五六七八九十',
      style: { fontSize: 20, lineHeight: 1.5 },
      maxWidth: 40
    });
    expect(r.lineCount).toBeGreaterThan(1);
    expect(r.height).toBe(Math.ceil(r.lineCount * 20 * 1.5));
  });

  it('同参命中缓存（引用相等）', () => {
    const input = { text: 'cache', style: { fontSize: 14 } };
    const a = wrapCached(input);
    const b = wrapCached(input);
    expect(a).toBe(b);
  });

  it('空文本仍给一行高度', () => {
    const r = wrapCached({ text: '', style: { fontSize: 16 } });
    expect(r.lineCount).toBe(1);
    expect(r.height).toBeGreaterThan(0);
  });

  it('缓存有上限（LRU 淘汰）', () => {
    for (let i = 0; i < 600; i += 1) {
      wrapCached({ text: `t${i}`, style: { fontSize: 12 } });
    }
    expect(wrapCacheSizeForTest()).toBeLessThanOrEqual(512);
  });
});
