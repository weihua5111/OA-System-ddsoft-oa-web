/**
 * 20260922-chenweihua
 * L4 视口裁剪纯函数单测：世界矩形推导、相交判定、保活集、性能基线。
 * 对齐文档 11 §7.17 D19.4（只渲染视口内+缓冲带）。
 */
import { describe, expect, it } from 'vitest';
import { CULL_BUFFER_PX, cullVisibleNodes, rectsIntersect, viewportWorldRect } from './culling';
import { buildSpatialIndex } from './spatial';

describe('viewportWorldRect 视口世界矩形推导', () => {
  it('zoom=1 且 view 在原点：矩形即视口尺寸 + 缓冲带', () => {
    const rect = viewportWorldRect({ x: 0, y: 0, zoom: 1 }, { width: 1920, height: 1080 });
    expect(rect.left).toBe(-CULL_BUFFER_PX);
    expect(rect.top).toBe(-CULL_BUFFER_PX);
    expect(rect.width).toBe(1920 + CULL_BUFFER_PX * 2);
    expect(rect.height).toBe(1080 + CULL_BUFFER_PX * 2);
  });

  it('view 偏移后矩形随之平移：世界 = (0 - view) / zoom', () => {
    const rect = viewportWorldRect({ x: 300, y: 200, zoom: 1 }, { width: 800, height: 600 });
    expect(rect.left).toBe(-300 - CULL_BUFFER_PX);
    expect(rect.top).toBe(-200 - CULL_BUFFER_PX);
    expect(rect.width).toBe(800 + CULL_BUFFER_PX * 2);
  });

  it('zoom=0.5 时世界视野放大一倍（同一屏幕像素对应两倍世界距离）', () => {
    const rect = viewportWorldRect({ x: 100, y: 50, zoom: 0.5 }, { width: 800, height: 600 });
    expect(rect.left).toBe((-100 - CULL_BUFFER_PX) / 0.5);
    expect(rect.top).toBe((-50 - CULL_BUFFER_PX) / 0.5);
    expect(rect.width).toBe((800 + CULL_BUFFER_PX * 2) / 0.5);
  });

  it('负坐标 view（画布向右下偏移）世界矩形往负方向拉', () => {
    const rect = viewportWorldRect({ x: -120, y: -80, zoom: 1 }, { width: 640, height: 480 });
    expect(rect.left).toBe(120 - CULL_BUFFER_PX);
    expect(rect.top).toBe(80 - CULL_BUFFER_PX);
  });

  it('zoom 非法（0 / 负数）按 1 处理，不产生 Infinity', () => {
    const rect = viewportWorldRect({ x: 0, y: 0, zoom: 0 }, { width: 100, height: 100 });
    expect(Number.isFinite(rect.left)).toBe(true);
    expect(rect.width).toBe(100 + CULL_BUFFER_PX * 2);
  });

  it('视口尺寸未就绪（0×0）返回全量矩形，避免画布挂载前被裁剪清空', () => {
    const rect = viewportWorldRect({ x: 0, y: 0, zoom: 1 }, { width: 0, height: 0 });
    expect(rect.left).toBe(-Infinity);
    expect(rect.width).toBe(Infinity);
  });
});

describe('rectsIntersect 相交判定', () => {
  it('相交返回 true', () => {
    expect(rectsIntersect({ left: 0, top: 0, width: 10, height: 10 }, { left: 5, top: 5, width: 10, height: 10 })).toBe(
      true
    );
  });

  it('完全包含返回 true', () => {
    expect(
      rectsIntersect({ left: 0, top: 0, width: 100, height: 100 }, { left: 25, top: 25, width: 10, height: 10 })
    ).toBe(true);
  });

  it('完全不相交返回 false', () => {
    expect(
      rectsIntersect({ left: 0, top: 0, width: 10, height: 10 }, { left: 20, top: 0, width: 10, height: 10 })
    ).toBe(false);
  });

  it('边界相接（面积为零）不算相交', () => {
    expect(
      rectsIntersect({ left: 0, top: 0, width: 10, height: 10 }, { left: 10, top: 0, width: 10, height: 10 })
    ).toBe(false);
  });
});

describe('cullVisibleNodes 裁剪', () => {
  const rect = viewportWorldRect({ x: 0, y: 0, zoom: 1 }, { width: 800, height: 600 });
  const nodes = [
    { id: 'a', left: 0, top: 0, width: 50, height: 50 },
    // 1000 < 800 + 240 缓冲 → 视口外的缓冲带内，应保留
    { id: 'b', left: 1000, top: 0, width: 50, height: 50 },
    // 远离视口（> 800 + 240），应裁掉
    { id: 'c', left: 2000, top: 2000, width: 50, height: 50 }
  ];

  const force = { minCount: 0 };

  it('只保留视口内 + 缓冲带节点，且保持原有顺序', () => {
    const out = cullVisibleNodes(nodes, rect, new Set(), { width: 20000, height: 20000 }, undefined, force);
    expect(out.map(n => n.id)).toEqual(['a', 'b']);
  });

  it('保活集中的节点即使远离视口也强制保留', () => {
    const out = cullVisibleNodes(nodes, rect, new Set(['c']), { width: 20000, height: 20000 }, undefined, force);
    expect(out.map(n => n.id)).toEqual(['a', 'b', 'c']);
  });

  it('缓冲带完整覆盖画布时不做裁剪（全量放行，避免大画布整档拷贝）', () => {
    const full = viewportWorldRect({ x: 0, y: 0, zoom: 1 }, { width: 5000, height: 3000 });
    const out = cullVisibleNodes(nodes, full, new Set(), { width: 5000, height: 3000 }, undefined, force);
    expect(out).toEqual(nodes); // 同一引用，走快速返回
  });

  it('节点数低于阈值时跳过视口求交（只跑谓词）', () => {
    const out = cullVisibleNodes(nodes, rect, new Set(), { width: 20000, height: 20000 });
    expect(out.map(n => n.id)).toEqual(['a', 'b', 'c']);
  });

  it('谓词过滤（hidden 剔除）在裁剪前生效：视口内亦不渲染', () => {
    const out = cullVisibleNodes(
      nodes,
      viewportWorldRect({ x: 0, y: 0, zoom: 1 }, { width: 800, height: 600 }),
      new Set(),
      { width: 20000, height: 20000 },
      n => n.id !== 'b',
      force
    );
    expect(out.map(n => n.id)).toEqual(['a']);
  });

  it('谓词存在时快速返回失效：画布全覆盖也必须剔除 hidden 节点', () => {
    const full = viewportWorldRect({ x: 0, y: 0, zoom: 1 }, { width: 5000, height: 3000 });
    const out = cullVisibleNodes(
      nodes,
      full,
      new Set(),
      { width: 5000, height: 3000 },
      n => n.id !== 'a',
      force
    );
    // a 被谓词剔除；b、c 都在 5000×3000 视口矩形内，正常保留
    expect(out.map(n => n.id)).toEqual(['b', 'c']);
  });
});

describe('cullVisibleNodes 空间索引加速（P2-T38-01 二刀）', () => {
  it('有 index 时结果与线性裁剪一致（含保活）', () => {
    const many = Array.from({ length: 500 }, (_, i) => ({
      id: `n${i}`,
      left: (i % 50) * 200,
      top: Math.floor(i / 50) * 200,
      width: 80,
      height: 80
    }));
    const rect = { left: 0, top: 0, width: 800, height: 600 };
    const canvas = { width: 20000, height: 20000 };
    const keep = new Set(['n499']);
    const index = buildSpatialIndex(many);
    const linear = cullVisibleNodes(many, rect, keep, canvas, undefined, { minCount: 0 });
    const spatial = cullVisibleNodes(many, rect, keep, canvas, undefined, { minCount: 0, index });
    expect(spatial.map(n => n.id)).toEqual(linear.map(n => n.id));
    expect(spatial.some(n => n.id === 'n499')).toBe(true);
  });

  it('一万节点 + 索引：裁剪结果正确且耗时可控', () => {
    const many = Array.from({ length: 10_000 }, (_, i) => ({
      id: `n${i}`,
      left: (i % 100) * 200,
      top: Math.floor(i / 100) * 200,
      width: 80,
      height: 80
    }));
    const rect = { left: 0, top: 0, width: 1920, height: 1080 };
    const index = buildSpatialIndex(many);
    const start = performance.now();
    const out = cullVisibleNodes(many, rect, new Set(), { width: 20000, height: 20000 }, undefined, {
      minCount: 0,
      index
    });
    const cost = performance.now() - start;
    expect(out.length).toBeGreaterThan(0);
    expect(out.length).toBeLessThan(many.length);
    expect(cost).toBeLessThan(16);
  });
});
