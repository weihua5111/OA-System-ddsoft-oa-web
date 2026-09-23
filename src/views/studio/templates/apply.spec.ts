/**
 * 模板 build / origin / 连线布局 / 钳画布单测。
 * 20260919-chenweihua；T28-08 prepareBoardTemplate。20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import { BOARD_TEMPLATES, findBoardTemplate } from './catalog';
import {
  clampTemplateGroupToCanvas,
  layoutTemplateConnectors,
  nodesBounds,
  orderBoardTemplateNodes,
  prepareBoardTemplate,
  prepareTemplateAtViewCenter,
  prepareTemplateNodes,
  templateOrigin
} from './apply';
import { mixTowardWhite } from './builders';

/** Canvas2D 白板模板允许的节点类型。20260923-chenweihua（T28-08） */
const CANVAS2D_BOARD_TYPES = new Set([
  'sticky',
  'text',
  'frame',
  'frameBoard',
  'connector',
  'shapeDiamond'
]);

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

  it('6 套节点类型均可被 Canvas2D 白板绘制', () => {
    for (const t of BOARD_TEMPLATES) {
      for (const n of t.build(0, 0)) {
        expect(CANVAS2D_BOARD_TYPES.has(n.type), `${t.id}:${n.type}`).toBe(true);
      }
    }
  });

  it('含帧的模板帧带 showLabel；思维导图与泳道含已挂端口的连线', () => {
    for (const t of BOARD_TEMPLATES) {
      const nodes = t.build(0, 0);
      for (const n of nodes) {
        if (n.type === 'frame' || n.type === 'frameBoard') {
          expect(n.props?.showLabel).toBe(true);
        }
      }
    }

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

  it('orderBoardTemplateNodes 帧垫底连线置顶', () => {
    const sticky = {
      id: 's1',
      type: 'sticky' as const,
      left: 10,
      top: 10,
      width: 40,
      height: 40,
      rotate: 0,
      name: 's',
      zIndex: 0,
      locked: false,
      hidden: false,
      groupId: null,
      parentId: null,
      style: {},
      radius: 0,
      opacity: 1,
      props: {}
    };
    const frame = { ...sticky, id: 'f1', type: 'frame' as const, name: 'f' };
    const conn = { ...sticky, id: 'c1', type: 'connector' as const, name: 'c' };
    const ordered = orderBoardTemplateNodes([sticky, conn, frame]);
    expect(ordered.map(n => n.id)).toEqual(['f1', 's1', 'c1']);
  });

  it('clampTemplateGroupToCanvas 越界平移进画布', () => {
    const nodes = findBoardTemplate('swot')!.build(-200, -100);
    layoutTemplateConnectors(nodes);
    clampTemplateGroupToCanvas(nodes, { width: 1920, height: 1080 });
    const box = nodesBounds(nodes.filter(n => n.type !== 'connector'));
    expect(box!.left).toBeGreaterThanOrEqual(0);
    expect(box!.top).toBeGreaterThanOrEqual(0);
    expect(box!.left + box!.width).toBeLessThanOrEqual(1920);
    expect(box!.top + box!.height).toBeLessThanOrEqual(1080);
  });

  it('prepareBoardTemplate 超画布贴左上且连线仍有效', () => {
    const nodes = prepareBoardTemplate(
      findBoardTemplate('journey')!,
      { x: 0, y: 0, zoom: 1 },
      { width: 1400, height: 800 },
      { width: 800, height: 600 }
    );
    const box = nodesBounds(nodes.filter(n => n.type !== 'connector'));
    expect(box!.left).toBe(0);
    expect(box!.top).toBe(0);
    const frames = nodes.filter(n => n.type === 'frame');
    const solids = nodes.filter(n => n.type !== 'connector' && n.type !== 'frame' && n.type !== 'frameBoard');
    const connectors = nodes.filter(n => n.type === 'connector');
    const firstFrame = nodes.findIndex(n => n.type === 'frame');
    const firstSolid = nodes.findIndex(n => n.type !== 'connector' && n.type !== 'frame' && n.type !== 'frameBoard');
    if (frames.length && solids.length) {
      expect(firstFrame).toBeLessThan(firstSolid);
    }
    if (connectors.length) {
      expect(nodes.findIndex(n => n.type === 'connector')).toBeGreaterThan(
        nodes.findIndex(n => n.type !== 'connector')
      );
    }
  });

  it('prepareBoardTemplate 视口外落点后钳入默认画布', () => {
    const nodes = prepareBoardTemplate(
      findBoardTemplate('mindmap')!,
      { x: -800, y: -600, zoom: 1 },
      { width: 800, height: 600 },
      { width: 1920, height: 1080 }
    );
    const box = nodesBounds(nodes.filter(n => n.type !== 'connector'));
    expect(box!.left).toBeGreaterThanOrEqual(0);
    expect(box!.top).toBeGreaterThanOrEqual(0);
    expect(box!.left + box!.width).toBeLessThanOrEqual(1920);
    expect(box!.top + box!.height).toBeLessThanOrEqual(1080);
    const connectors = nodes.filter(n => n.type === 'connector');
    expect(connectors.every(c => c.from?.port && c.to?.port)).toBe(true);
  });

  it('prepareTemplateNodes 以落点为左上角并钳画布', () => {
    const build = findBoardTemplate('swot')!.build;
    const nodes = prepareTemplateNodes(build, 50, 60, { width: 1920, height: 1080 });
    const box = nodesBounds(nodes.filter(n => n.type !== 'connector'));
    expect(box!.left).toBeGreaterThanOrEqual(0);
    expect(box!.top).toBeGreaterThanOrEqual(0);
  });

  it('prepareTemplateAtViewCenter 组中心对齐视口中心且不越画布', () => {
    const build = (l: number, t: number) => [
      {
        id: 'n1',
        type: 'sticky' as const,
        left: l,
        top: t,
        width: 100,
        height: 80,
        rotate: 0,
        name: 's',
        zIndex: 0,
        locked: false,
        hidden: false,
        groupId: null,
        parentId: null,
        style: {},
        radius: 0,
        opacity: 1,
        props: {}
      }
    ];
    const nodes = prepareTemplateAtViewCenter(
      build,
      { x: 0, y: 0, zoom: 1 },
      { width: 1000, height: 800 },
      { width: 1920, height: 1080 }
    );
    expect(nodes[0]!.left).toBe(450);
    expect(nodes[0]!.top).toBe(360);
  });

  it('prepareTemplateAtViewCenter 只 build 一次', () => {
    let builds = 0;
    const build = (l: number, t: number) => {
      builds += 1;
      return [
        {
          id: `n${builds}`,
          type: 'sticky' as const,
          left: l,
          top: t,
          width: 40,
          height: 40,
          rotate: 0,
          name: 's',
          zIndex: 0,
          locked: false,
          hidden: false,
          groupId: null,
          parentId: null,
          style: {},
          radius: 0,
          opacity: 1,
          props: {}
        }
      ];
    };
    prepareTemplateAtViewCenter(
      build,
      { x: 0, y: 0, zoom: 1 },
      { width: 800, height: 600 },
      { width: 1920, height: 1080 }
    );
    expect(builds).toBe(1);
  });
});
