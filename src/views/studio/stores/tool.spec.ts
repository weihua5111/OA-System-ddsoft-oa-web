/**
 * 工具状态 store 的单测
 *
 * 20260917-chenweihua
 * 这里守四条不变式：
 *   1. 默认 select + rect：进编辑器不切工具时点击/框选/拖拽必须可用；
 *   2. 全部在用工具进 TOOL_GROUPS 且不重复、不漏配；
 *   3. 16 形状 SHAPE_TO_COMPONENT 映射唯一且都落在 schema 的 shape* 系列
 *      （工具条每个形状点击都必须能生成对应节点）；
 *   4. 裸键 TOOL_SHORTCUTS 覆盖除激光外全部在用工具（激光 Shift+K）；K→scale（D2.21）。
 */

import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ComponentType } from '../types/schema';
import { SHAPE_IDS, SHAPE_TO_COMPONENT, TOOL_GROUPS, TOOL_IDS, TOOL_SHORTCUTS, useToolStore } from './tool';

/** schema 里所有 shape* 系列节点类型 */
const SHAPE_COMPONENT_TYPES = new Set<ComponentType>([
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
  'shapeCapsule',
  'shapeHeart'
]);

/**
 * 评论入口已注释关闭（检索该关键字，同批次多处）：comment 既不在 TOOL_GROUPS 里、
 * 也没有裸键映射，但 StudioToolId 联合与 TOOL_ICONS 仍保留它（画布上历史评论钉要照常渲染）。
 * 因此下面两条「全覆盖」不变式只对在用工具成立 —— 漏配才是 bug，主动撤项不是。
 * 20261216-chenweihua
 */
const OFF_TOOLS = new Set(['comment']);
const ENABLED_TOOLS = TOOL_IDS.filter(id => !OFF_TOOLS.has(id));

describe('stores/tool', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('默认值是 select + rect', () => {
    const store = useToolStore();
    expect(store.tool).toBe('select');
    expect(store.shape).toBe('rect');
  });

  it('setTool 只切工具，不动形状子类型', () => {
    const store = useToolStore();
    store.pickShape('diamond');
    store.setTool('hand');
    expect(store.tool).toBe('hand');
    // 切走再切回图形，沿用上次选中的形状（与 miro 双状态一致）
    expect(store.shape).toBe('diamond');
  });

  it('pickShape 切到图形工具并记下子类型', () => {
    const store = useToolStore();
    store.pickShape('cloud');
    expect(store.tool).toBe('shape');
    expect(store.shape).toBe('cloud');
  });

  it('reset 回到默认状态', () => {
    const store = useToolStore();
    store.pickShape('star');
    store.setTool('laser');
    store.reset();
    expect(store.tool).toBe('select');
    expect(store.shape).toBe('rect');
  });

  it('TOOL_GROUPS 恰好覆盖全部工具：不重复、不漏配', () => {
    const flat = TOOL_GROUPS.flat();
    expect(flat).toHaveLength(ENABLED_TOOLS.length);
    expect(new Set(flat).size).toBe(ENABLED_TOOLS.length);
    for (const id of ENABLED_TOOLS) {
      expect(flat).toContain(id);
    }
    // 主动撤项不是漏配：工具条上不该再出现评论按钮
    expect(flat).not.toContain('comment');
  });

  it('SHAPE_TO_COMPONENT 18 种映射唯一且都在 schema 的 shape* 系列', () => {
    const values = Object.values(SHAPE_TO_COMPONENT);
    expect(values).toHaveLength(SHAPE_IDS.length);
    expect(new Set(values).size).toBe(SHAPE_IDS.length);
    for (const value of values) {
      expect(SHAPE_COMPONENT_TYPES.has(value)).toBe(true);
    }
  });

  it('TOOL_SHORTCUTS：裸键覆盖除激光外工具；K→scale', () => {
    const mapped = Object.values(TOOL_SHORTCUTS);
    expect(new Set(mapped).size).toBe(mapped.length);
    for (const id of ENABLED_TOOLS.filter(x => x !== 'laser')) {
      expect(mapped).toContain(id);
    }
    expect(mapped).not.toContain('laser');
    // 评论工具已撤，裸键 C 不再占用（恢复 TOOL_SHORTCUTS 里的 c 时记得一并取消本行注释）
    expect(mapped).not.toContain('comment');
    expect(TOOL_SHORTCUTS.k).toBe('scale');
  });
});
