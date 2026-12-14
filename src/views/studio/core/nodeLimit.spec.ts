/**
 * 20261214-chenweihua
 * 单页素材组件上限判定的单测。
 */

import { describe, expect, it } from 'vitest';
import type { ComponentSchema, ComponentType } from '../types/schema';
import { MAX_MATERIAL_NODES_PER_PAGE } from './constants';
import {
  canAddMaterialNodes,
  countMaterialNodes,
  isMaterialNode,
  materialLimitMessage,
  remainingMaterialSlots
} from './nodeLimit';

const node = (type: ComponentType): Pick<ComponentSchema, 'type'> => ({ type });

const fill = (count: number, type: ComponentType = 'rect'): Pick<ComponentSchema, 'type'>[] =>
  Array.from({ length: count }, () => node(type));

describe('nodeLimit 素材组件上限', () => {
  it('上限为 60', () => {
    expect(MAX_MATERIAL_NODES_PER_PAGE).toBe(60);
  });

  it('连线 / 画笔 / 画框 / 画板 / 分组 / 转曲 / 评论贴不占额度', () => {
    for (const type of ['connector', 'pen', 'frame', 'frameBoard', 'group', 'vector', 'comment'] as const) {
      expect(isMaterialNode(node(type))).toBe(false);
    }
    expect(countMaterialNodes(fill(9, 'connector'))).toBe(0);
  });

  it('组件类节点占额度，含业务组件与白板形状', () => {
    expect(isMaterialNode(node('rect'))).toBe(true);
    expect(isMaterialNode(node('text'))).toBe(true);
    expect(isMaterialNode(node('biz-todoData' as ComponentType))).toBe(true);
    expect(isMaterialNode(node('shapeDiamond'))).toBe(true);
    expect(countMaterialNodes([node('rect'), node('connector'), node('biz-menu')])).toBe(2);
  });

  it('正好加到 60 仍允许，第 61 个被拒', () => {
    const existing = fill(59);
    expect(canAddMaterialNodes(existing, [node('rect')])).toBe(true);
    expect(canAddMaterialNodes(fill(60), [node('rect')])).toBe(false);
  });

  it('批量整批判定：只剩 3 个名额时加 4 个，整批拒绝', () => {
    const existing = fill(57);
    expect(canAddMaterialNodes(existing, fill(3))).toBe(true);
    expect(canAddMaterialNodes(existing, fill(4))).toBe(false);
  });

  it('批量里混有不占额度的节点时，只按实际占用算', () => {
    const existing = fill(59);
    expect(canAddMaterialNodes(existing, [node('rect'), node('connector'), node('pen')])).toBe(true);
    expect(canAddMaterialNodes(existing, [node('rect'), node('rect')])).toBe(false);
  });

  it('存量已超限的页面：任何新增都被拒，剩余名额为 0 不给负数', () => {
    const existing = fill(75);
    expect(canAddMaterialNodes(existing, [node('rect')])).toBe(false);
    expect(canAddMaterialNodes(existing, [node('connector')])).toBe(true);
    expect(remainingMaterialSlots(existing)).toBe(0);
    expect(remainingMaterialSlots(fill(58))).toBe(2);
  });

  it('提示文案带上当前上限', () => {
    expect(materialLimitMessage()).toContain('60');
  });
});
