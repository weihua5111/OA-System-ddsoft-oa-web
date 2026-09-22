/**
 * 视口本地缓存单测
 * 20260922-chenweihua
 */

import { afterEach, describe, expect, it } from 'vitest';
import { normalizeView, readViewSession, writeViewSession } from './viewSession';

describe('normalizeView', () => {
  it('合法三元组原样返回', () => {
    expect(normalizeView({ x: 10, y: -4, zoom: 1.5 })).toEqual({ x: 10, y: -4, zoom: 1.5 });
  });

  it('缺字段 / 非正 zoom / 非有限数 → null', () => {
    expect(normalizeView(null)).toBeNull();
    expect(normalizeView({ x: 1, y: 2 })).toBeNull();
    expect(normalizeView({ x: 1, y: 2, zoom: 0 })).toBeNull();
    expect(normalizeView({ x: Number.NaN, y: 0, zoom: 1 })).toBeNull();
  });
});

describe('viewSession storage', () => {
  afterEach(() => {
    localStorage.clear();
  });

  it('按项目+页写入后可读回', () => {
    writeViewSession('proj1', 'pg1', { x: 40, y: 50, zoom: 2 });
    expect(readViewSession('proj1', 'pg1')).toEqual({ x: 40, y: 50, zoom: 2 });
    expect(readViewSession('proj2', 'pg1')).toBeNull();
  });

  it('无缓存或坏数据返回 null', () => {
    expect(readViewSession('p', 'missing')).toBeNull();
    localStorage.setItem('studio.viewport.v1:p:bad', '{not-json');
    expect(readViewSession('p', 'bad')).toBeNull();
  });
});
