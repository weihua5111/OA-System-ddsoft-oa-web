/**
 * 封面占位图：稳定映射 + 出图。
 *
 * 重点是「稳定」——同一项目每次必须拿到同一张，否则列表一重渲染就换图，
 * 看起来像加载出错。
 */

import { describe, expect, it } from 'vitest';
import { coverArtFor } from './coverArt';

describe('coverArtFor', () => {
  it('同一项目 id 每次都拿到同一张图', () => {
    const first = coverArtFor('2100402580249108482');
    expect(coverArtFor('2100402580249108482')).toBe(first);
  });

  it('返回可直接给 img 用的 svg data URI', () => {
    expect(coverArtFor('2105683095155867650')).toMatch(/^data:image\/svg\+xml,/);
  });

  it('不同项目之间会分到不同封面（否则等于所有卡片一张图）', () => {
    const ids = ['1', '9', '21', '33', '44', '57', '68', '77'];
    const distinct = new Set(ids.map(coverArtFor));
    expect(distinct.size).toBeGreaterThan(1);
  });

  it('空 id 也要出图，调用方不必先判空', () => {
    expect(coverArtFor('')).toContain('data:image/svg+xml');
  });
});
