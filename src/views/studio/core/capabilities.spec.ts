/**
 * 20260922-chenweihua
 * capabilities 单测：能力注册表覆盖性与关键类型语义验证。
 *
 * 验证策略（文档 12 §1.6.12）：
 *   1. 全覆盖 —— 遍历 ComponentType 全部 51 种类型，每个都必须有非空能力集
 *      （含 4 项隐含基础能力），防止未来新增类型时漏配。
 *   2. 关键类型语义 —— 抽查文档 10 §4.5 的典型映射：
 *      形状可填充、线性元素不可填充、文本类含 textual、评论含 commentable+textual。
 *   3. 纯函数 —— capabilitiesOf 相同入参返回相同结果（引用缓存不影响语义）。
 */

import { describe, expect, it } from 'vitest';
import type { ComponentType } from '../types/schema';
import { capabilitiesOf, capabilityTable } from './capabilities';

/** 隐含基础能力（文档 10 §4.5）：每个类型都必须具备 */
const BASE = ['identity', 'arrange', 'geometry', 'appearance'] as const;

/** 全部组件类型（与 schema ComponentType 同步；P2-T33-02 起 66 种） */
const ALL_TYPES: ComponentType[] = [
  // 设计/原型类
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
  'slider',
  'rate',
  'date',
  'upload',
  'cascader',
  'treeSelect',
  'image',
  'icon',
  'divider',
  'avatar',
  'badge',
  'tag',
  'progress',
  'steps',
  'timeline',
  'notification',
  'tree',
  'transfer',
  'popover',
  'richText',
  'table',
  'frame',
  'group',
  'scroll',
  'modal',
  'drawer',
  'tabs',
  'nav',
  'card',
  'collapse',
  // 矢量路径
  'vector',
  // 白板类
  'sticky',
  'pen',
  'connector',
  'comment',
  'shapeRect',
  'shapeRound',
  'shapeEllipse',
  'shapeTriangle',
  'shapeDiamond',
  'shapeHexagon',
  'shapePentagon',
  'shapeStar',
  'shapeCross',
  'shapeArrow',
  'shapeTerminator',
  'shapeParallelogram',
  'shapeDocument',
  'shapeDatabase',
  'shapeCallout',
  'shapeCloud',
  // 20260929-chenweihua（D3-3.17 形状快速预设）：胶囊/心形
  'shapeCapsule',
  'shapeHeart',
  'frameBoard',
  'textBoard'
];

describe('capabilityTable', () => {
  it('覆盖全部组件类型', () => {
    const table = capabilityTable();
    expect(table.size).toBe(ALL_TYPES.length);
    for (const type of ALL_TYPES) {
      expect(table.has(type), `缺少类型 ${type} 的能力映射`).toBe(true);
    }
  });

  it('每个类型的能力集非空且必含 4 项隐含基础能力', () => {
    const table = capabilityTable();
    for (const [type, caps] of table) {
      expect(caps.size).toBeGreaterThan(0);
      for (const base of BASE) {
        expect(caps.has(base), `类型 ${type} 缺少基础能力 ${base}`).toBe(true);
      }
    }
  });

  it('纯函数语义：重复调用返回等价结果', () => {
    const a = capabilitiesOf('rect');
    const b = capabilitiesOf('rect');
    expect(a.has('fillable')).toBe(true);
    expect(b.has('fillable')).toBe(true);
  });
});

describe('能力语义抽查', () => {
  it('基础形状：rect 可填充/描边/加效果，不含文本能力', () => {
    const caps = capabilitiesOf('rect');
    expect(caps.has('fillable')).toBe(true);
    expect(caps.has('strokeable')).toBe(true);
    expect(caps.has('effectable')).toBe(true);
    expect(caps.has('textual')).toBe(false);
  });

  it('线性元素：line/divider/pen/connector 有 linear，无 fillable', () => {
    for (const type of ['line', 'divider', 'pen', 'connector'] as ComponentType[]) {
      const caps = capabilitiesOf(type);
      expect(caps.has('linear'), `${type} 应有 linear`).toBe(true);
      expect(caps.has('fillable'), `${type} 不应可填充`).toBe(false);
    }
  });

  it('文本类：text/button/input 均有 textual', () => {
    for (const type of ['text', 'button', 'input', 'textarea', 'select'] as ComponentType[]) {
      expect(capabilitiesOf(type).has('textual'), `${type} 应有 textual`).toBe(true);
    }
  });

  it('评论：comment 必含 commentable 与 textual（TextPanel 依赖后者的语义）', () => {
    const caps = capabilitiesOf('comment');
    expect(caps.has('commentable')).toBe(true);
    expect(caps.has('textual')).toBe(true);
  });

  it('表单控件：switch 含 formControl 但无 textual', () => {
    const caps = capabilitiesOf('switch');
    expect(caps.has('formControl')).toBe(true);
    expect(caps.has('textual')).toBe(false);
  });

  it('容器：frame/scroll/modal/card 可做容器且可滚动，group 无独有能力', () => {
    for (const type of ['frame', 'scroll', 'modal', 'card'] as ComponentType[]) {
      expect(capabilitiesOf(type).has('container'), `${type} 应为容器`).toBe(true);
      expect(capabilitiesOf(type).has('scrollable'), `${type} 应可滚动`).toBe(true);
    }
    // group 只含基础能力（不做容器判定，避免嵌套画布语义回归）
    expect(capabilitiesOf('group').has('container')).toBe(false);
  });

  it('矢量/白板：vector 含 vectorPath，sticky 含 stickyOwned，textBoard 含 textual', () => {
    expect(capabilitiesOf('vector').has('vectorPath')).toBe(true);
    expect(capabilitiesOf('sticky').has('stickyOwned')).toBe(true);
    expect(capabilitiesOf('sticky').has('container')).toBe(true);
    expect(capabilitiesOf('textBoard').has('textual')).toBe(true);
  });
});
