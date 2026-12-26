/**
 * 设计断点纯函数单测（P2-T34-01）。
 * 20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import type { ComponentSchema } from '../types';
import {
  DEFAULT_DESIGN_BREAKPOINTS,
  buildResponsiveArtboards,
  matchBreakpoint,
  normalizeBreakpoints,
  readFrameResponsive,
  rematchOrphanFrameBreakpoints,
  removeBreakpoint,
  syncFrameBreakpointId,
  upsertBreakpoint
} from './designBreakpoints';

function frame(
  id: string,
  patch: Partial<ComponentSchema> & { width: number; height: number; left?: number; top?: number }
): ComponentSchema {
  return {
    id,
    type: 'frame',
    name: '画板',
    left: patch.left ?? 0,
    top: patch.top ?? 0,
    // width/height 由末尾 ...patch 提供（patch 必含），显式写会触发 TS2783 且必被覆盖
    rotate: 0,
    zIndex: 1,
    locked: false,
    hidden: false,
    groupId: null,
    parentId: null,
    style: {},
    radius: 0,
    opacity: 1,
    props: {},
    ...patch
  };
}

describe('designBreakpoints', () => {
  it('normalize 空表回默认三档', () => {
    const list = normalizeBreakpoints(null);
    expect(list).toHaveLength(3);
    expect(list.map(b => b.id)).toEqual(DEFAULT_DESIGN_BREAKPOINTS.map(b => b.id));
  });

  it('matchBreakpoint 按 minWidth 命中', () => {
    const list = normalizeBreakpoints(DEFAULT_DESIGN_BREAKPOINTS);
    expect(matchBreakpoint(list, 390).id).toBe('bp_mobile');
    expect(matchBreakpoint(list, 800).id).toBe('bp_tablet');
    expect(matchBreakpoint(list, 1440).id).toBe('bp_desktop');
  });

  it('buildResponsiveArtboards 生成缺档并排画板', () => {
    const master = frame('fr_1', { width: 1440, height: 900, left: 0, top: 0 });
    const child: ComponentSchema = {
      ...frame('rc_1', { width: 200, height: 40, left: 20, top: 20 }),
      type: 'rect',
      parentId: 'fr_1',
      constraints: { horizontal: 'left', vertical: 'top' }
    };
    const result = buildResponsiveArtboards({
      components: [master, child],
      masterId: 'fr_1',
      breakpoints: DEFAULT_DESIGN_BREAKPOINTS
    });
    expect(result).not.toBeNull();
    expect(result!.masterPatch.breakpointId).toBe('bp_desktop');
    expect(result!.createdRootIds).toHaveLength(2);
    expect(result!.nodes.length).toBeGreaterThanOrEqual(2);

    const roots = result!.nodes.filter(n => !n.parentId);
    expect(roots).toHaveLength(2);
    const widths = roots.map(r => r.width).sort((a, b) => a - b);
    expect(widths).toEqual([390, 768]);
    expect(roots.every(r => readFrameResponsive(r)?.groupId === result!.masterPatch.groupId)).toBe(true);
    // 并排：第二块在第一块右侧
    const sorted = [...roots].sort((a, b) => a.left - b.left);
    expect(sorted[1].left).toBeGreaterThan(sorted[0].left + sorted[0].width);
  });

  it('已占满断点时 nodes 为空但仍回 masterPatch', () => {
    const groupId = 'rsg_x';
    const master = frame('fr_m', {
      width: 1440,
      height: 900,
      responsive: { groupId, breakpointId: 'bp_desktop' }
    });
    const tablet = frame('fr_t', {
      width: 768,
      height: 900,
      left: 1600,
      responsive: { groupId, breakpointId: 'bp_tablet' }
    });
    const mobile = frame('fr_p', {
      width: 390,
      height: 900,
      left: 2500,
      responsive: { groupId, breakpointId: 'bp_mobile' }
    });
    const result = buildResponsiveArtboards({
      components: [master, tablet, mobile],
      masterId: 'fr_m',
      breakpoints: DEFAULT_DESIGN_BREAKPOINTS
    });
    expect(result).not.toBeNull();
    expect(result!.nodes).toHaveLength(0);
    expect(result!.createdRootIds).toHaveLength(0);
  });

  it('upsert 新增 / 更新；满 12 拒绝新增', () => {
    let list = upsertBreakpoint([], { name: '自定义', minWidth: 0, width: 400 });
    expect(list.some(bp => bp.name === '自定义')).toBe(true);
    const id = list[0].id;
    list = upsertBreakpoint(list, { id, width: 420 });
    expect(list.find(bp => bp.id === id)?.width).toBe(420);

    list = DEFAULT_DESIGN_BREAKPOINTS.map(bp => ({ ...bp }));
    for (let i = 0; i < 20; i += 1) {
      list = upsertBreakpoint(list, { name: `X${i}`, minWidth: 2000 + i * 10, width: 2000 + i * 10 });
    }
    expect(list.length).toBeLessThanOrEqual(12);
  });

  it('remove 至少留 1；删空回默认', () => {
    const one = removeBreakpoint([{ id: 'a', name: 'A', minWidth: 0, width: 100 }], 'a');
    expect(one).toHaveLength(3);
    expect(one[0].id).toBe('bp_mobile');
    const two = removeBreakpoint(DEFAULT_DESIGN_BREAKPOINTS, 'bp_tablet');
    expect(two.map(b => b.id)).toEqual(['bp_mobile', 'bp_desktop']);
  });

  it('syncFrameBreakpointId / rematchOrphan', () => {
    const node = frame('fr_1', {
      width: 800,
      height: 600,
      responsive: { groupId: 'g1', breakpointId: 'bp_desktop' }
    });
    expect(syncFrameBreakpointId(node, DEFAULT_DESIGN_BREAKPOINTS)).toBe(true);
    expect(node.responsive?.breakpointId).toBe('bp_tablet');

    const orphan = frame('fr_2', {
      width: 400,
      height: 600,
      responsive: { groupId: 'g1', breakpointId: 'bp_gone' }
    });
    expect(rematchOrphanFrameBreakpoints([orphan], DEFAULT_DESIGN_BREAKPOINTS)).toBe(1);
    expect(orphan.responsive?.breakpointId).toBe('bp_mobile');
  });

  it('生成画板级联约束深层子节点', () => {
    const master = frame('fr_1', { width: 1440, height: 900, left: 0, top: 0 });
    const mid: ComponentSchema = {
      ...frame('fr_mid', { width: 400, height: 200, left: 100, top: 50 }),
      type: 'frame',
      parentId: 'fr_1',
      constraints: { horizontal: 'leftRight', vertical: 'top' }
    };
    const leaf: ComponentSchema = {
      ...frame('rc_leaf', { width: 100, height: 40, left: 120, top: 70 }),
      type: 'rect',
      parentId: 'fr_mid',
      constraints: { horizontal: 'right', vertical: 'top' }
    };
    const result = buildResponsiveArtboards({
      components: [master, mid, leaf],
      masterId: 'fr_1',
      breakpoints: DEFAULT_DESIGN_BREAKPOINTS,
      targetBreakpointIds: ['bp_mobile']
    });
    expect(result).not.toBeNull();
    const roots = result!.nodes.filter(n => !n.parentId);
    expect(roots).toHaveLength(1);
    expect(roots[0].width).toBe(390);
    const midClone = result!.nodes.find(n => n.parentId === roots[0].id && n.type === 'frame');
    expect(midClone).toBeTruthy();
    // leftRight 随父变宽：子宽应随根从 1440→390 收缩
    expect(midClone!.width).toBeLessThan(400);
  });
});
