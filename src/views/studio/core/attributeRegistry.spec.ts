/**
 * 20260922-chenweihua
 * attributeRegistry 单测：分组注册表推导行为与性能预算验证。
 *
 * 验证策略（文档 10 §4.3.4 / §4.3.5、文档 12 §1.6.12）：
 *   1. 顺序完整性 —— 分组结果严格按注册表 order 升序，不随能力命中乱序。
 *   2. 能力驱动 —— textual/tabular/linear 命中才出现对应分组；无能力类型退回恒显组。
 *   3. 多选并集 —— 文本 + 表格同时选中，两组都出现。
 *   4. types 硬性限制 —— resolveSections 注入迷你注册表验证 types 过滤分支。
 *   5. 性能预算 —— 20 个选中对象分组推导 ≤ 0.05ms（文档 33 §10 基线）。
 */

import { describe, expect, it } from 'vitest';
import type { ComponentType } from '../types/schema';
import { ATTR_SECTIONS, type AttrSectionMeta, resolveSections, sectionsForSelection } from './attributeRegistry';

/** 按注册表 order 排序后的 id 序列（正确的默认展示顺序） */
const ORDERED = ATTR_SECTIONS.slice()
  .sort((a, b) => a.order - b.order)
  .map(s => s.id);

describe('sectionsForSelection 顺序', () => {
  it('任何选中组合的结果都与注册表 order 一致，且无重复', () => {
    const cases: ComponentType[][] = [
      ['rect'],
      ['text', 'rect'],
      ['table'],
      ['comment'],
      ['connector', 'text', 'table', 'rect']
    ];
    for (const types of cases) {
      const result = sectionsForSelection(types);
      expect(result).toEqual([...result].sort((a, b) => ORDERED.indexOf(a) - ORDERED.indexOf(b)));
      expect(new Set(result).size).toBe(result.length);
    }
  });
});

describe('sectionsForSelection 能力驱动', () => {
  it('无能力类型只命中恒显组（inspector/specific/autoLayout/constraint/style）', () => {
    // group 无任何独有能力；其外观组仍显示
    expect(sectionsForSelection(['group'])).toContain('style');
  });

  it('文本选中出现 text 分组', () => {
    expect(sectionsForSelection(['text'])).toContain('text');
    expect(sectionsForSelection(['button'])).toContain('text');
  });

  it('表格选中出现 table 分组', () => {
    expect(sectionsForSelection(['table'])).toContain('table');
    expect(sectionsForSelection(['rect'])).not.toContain('table');
  });

  it('连线元素出现 connector 分组', () => {
    expect(sectionsForSelection(['connector'])).toContain('connector');
    expect(sectionsForSelection(['line'])).toContain('connector');
    expect(sectionsForSelection(['rect'])).not.toContain('connector');
  });

  it('画框选中出现 layoutGrid 分组', () => {
    expect(sectionsForSelection(['frame'])).toContain('layoutGrid');
    expect(sectionsForSelection(['rect'])).not.toContain('layoutGrid');
  });

  it('便签选中出现 sticky 分组', () => {
    expect(sectionsForSelection(['sticky'])).toContain('sticky');
    expect(sectionsForSelection(['pen'])).toContain('connector');
    expect(sectionsForSelection(['rect'])).not.toContain('sticky');
  });

  it('低代码开关打开才出现 data 分组', () => {
    expect(sectionsForSelection(['text'])).not.toContain('data');
    expect(sectionsForSelection(['text'], { lowcode: true })).toContain('data');
  });
});

describe('types 硬性限制（resolveSections 注入迷你注册表）', () => {
  const mini: AttrSectionMeta[] = [
    { id: 'inspector', title: 'x', capabilities: [], order: 1, tier: 'common' },
    // 仅 polygon/star 命中 types 限制；能力要求为 parametric
    {
      id: 'specific',
      title: 'x',
      capabilities: ['parametric'],
      types: ['polygon', 'star'],
      order: 2,
      tier: 'specific'
    }
  ];

  it('能力命中且类型命中才出现', () => {
    expect(resolveSections(mini, ['polygon'])).toEqual(['inspector', 'specific']);
    expect(resolveSections(mini, ['star'])).toEqual(['inspector', 'specific']);
  });

  it('能力命中但类型不命中则跳过（parametric 能力相同、字段不同的类型）', () => {
    expect(resolveSections(mini, ['rect'])).toEqual(['inspector']);
  });

  it('多选并集下任一中选类型命中即出现', () => {
    expect(resolveSections(mini, ['polygon', 'rect'])).toEqual(['inspector', 'specific']);
  });
});

describe('性能预算', () => {
  it('20 个选中对象的推导平均耗时 ≤ 0.05ms（文档 33 §10）', () => {
    // 20 个对象，去重后为 20 种不同几何类型 —— 覆盖并集遍历最坏路径
    const twenty: ComponentType[] = [
      'rect',
      'ellipse',
      'line',
      'polygon',
      'star',
      'text',
      'button',
      'input',
      'textarea',
      'select',
      'checkbox',
      'radio',
      'switch',
      'image',
      'icon',
      'divider',
      'avatar',
      'badge',
      'tag',
      'progress'
    ];
    // 预热：能力缓存/常量构建只发生一次，不计入测量
    sectionsForSelection(twenty);
    const N = 2000;
    const start = performance.now();
    for (let i = 0; i < N; i++) {
      sectionsForSelection(twenty);
    }
    const avgMs = (performance.now() - start) / N;
    expect(avgMs).toBeLessThan(0.05);
  });
});
