/**
 * 模板 build / origin / 连线布局单测。
 * 20260919-chenweihua
 */

import { describe, expect, it } from 'vitest';
import { BOARD_TEMPLATES, findBoardTemplate } from './catalog';
import { layoutTemplateConnectors, nodesBounds, templateOrigin } from './apply';
import { mixTowardWhite } from './builders';

describe('templates/catalog', () => {
  it('内置 6 套且 id 唯一', () => {
    expect(BOARD_TEMPLATES).toHaveLength(6);
    const ids = BOARD_TEMPLATES.map(t => t.id);
    expect(new Set(ids).size).toBe(6);
    expect(findBoardTemplate('swot')?.name).toContain('SWOT');
  });

  it('每套 build 至少产出节点，且 id 不重复', () => {
    for (const t of BOARD_TEMPLATES) {
      const nodes = t.build(100, 200);
      expect(nodes.length).toBeGreaterThan(3);
      const ids = nodes.map(n => n.id);
      expect(new Set(ids).size).toBe(ids.length);
      expect(nodes.every(n => n.left !== undefined && n.width > 0)).toBe(true);
    }
  });

  it('思维导图与泳道含已挂端口的连线', () => {
    const mind = findBoardTemplate('mindmap')!.build(0, 0);
    layoutTemplateConnectors(mind);
    const connectors = mind.filter(n => n.type === 'connector');
    expect(connectors.length).toBeGreaterThan(0);
    expect(connectors.every(c => c.from?.id && c.to?.id && c.from.port && c.to.port)).toBe(true);

    const swim = findBoardTemplate('swimlane')!.build(0, 0);
    layoutTemplateConnectors(swim);
    expect(swim.some(n => n.type === 'shapeDiamond')).toBe(true);
    expect(swim.filter(n => n.type === 'connector').length).toBeGreaterThan(0);
  });
});

describe('templates/apply', () => {
  it('templateOrigin 落在视口中心偏左上', () => {
    const origin = templateOrigin({ x: 0, y: 0, zoom: 1 }, { width: 1400, height: 800 });
    expect(origin.left).toBe(0);
    expect(origin.top).toBe(0);
  });

  it('nodesBounds 包住全部节点', () => {
    const box = nodesBounds([
      { left: 10, top: 20, width: 100, height: 50 },
      { left: 50, top: 40, width: 200, height: 80 }
    ]);
    expect(box).toEqual({ left: 10, top: 20, width: 240, height: 100 });
  });

  it('mixTowardWhite 往白拉', () => {
    expect(mixTowardWhite('#000000', 0.5)).toBe('#808080');
  });
});
