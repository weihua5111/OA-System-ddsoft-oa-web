/**
 * savePatch.buildNodePatch 差分工具单测（方案 (b)）。
 *
 * 守六件最容易写错的事：
 *   ① 新增节点进 upserts；
 *   ② 字段变更的节点进 upserts（完整节点），未变的不进；
 *   ③ 被删节点进 deletes（只 id），其余不受影响；
 *   ④ 任一非 nodes 顶层字段变化 ⇒ 回退 full（patch 不带这些字段）；
 *   ⑤ 差分覆盖接近全量 ⇒ 回退 full（patch 白传全量）；
 *   ⑥ 数组顺序不参与比较（渲染按 zIndex 排序，重排不构成内容差异）。
 *
 * 20261006-chenweihua
 */

import { describe, expect, it } from 'vitest';
import type { ComponentSchema } from '../types/schema';
import type { NodePatch } from './savePatch';
import { buildNodePatch } from './savePatch';

function node(id: string, left = 0, top = 0): ComponentSchema {
  return {
    id,
    type: 'rect',
    left,
    top,
    width: 100,
    height: 80,
    rotate: 0
  } as ComponentSchema;
}

/** 用同一构造顺序产出 content 字符串（与 buildPageContent/JSON.stringify 口径一致） */
function content(nodes: ComponentSchema[], extra?: Record<string, unknown>): string {
  return JSON.stringify({ nodes, comments: [], view: { width: 1200, height: 800 }, ...extra });
}

function assertPatch(result: ReturnType<typeof buildNodePatch>): NodePatch {
  if (result.mode !== 'patch') throw new Error('expected patch, got full');
  return result.patch;
}

describe('core/savePatch buildNodePatch', () => {
  it('新增节点进 upserts', () => {
    const prev = content([node('a')]);
    const curr = content([node('a'), node('b')]);
    const patch = assertPatch(buildNodePatch(prev, curr));
    expect(patch.deletes).toEqual([]);
    expect(patch.upserts.map(n => n.id)).toEqual(['b']);
  });

  it('字段变更的节点进 upserts（完整节点），未变的不进', () => {
    const prev = content([node('a', 0, 0), node('b', 10, 10)]);
    const movedA = node('a', 300, 200);
    const curr = content([movedA, node('b', 10, 10)]);
    const patch = assertPatch(buildNodePatch(prev, curr));
    expect(patch.deletes).toEqual([]);
    expect(patch.upserts).toHaveLength(1);
    expect(patch.upserts[0].id).toBe('a');
    expect(patch.upserts[0].left).toBe(300);
    expect(patch.upserts[0].top).toBe(200);
  });

  it('被删节点进 deletes（只 id），其余不受影响', () => {
    const prev = content([node('a'), node('b'), node('c')]);
    const curr = content([node('a'), node('c')]);
    const patch = assertPatch(buildNodePatch(prev, curr));
    expect(patch.deletes).toEqual(['b']);
    expect(patch.upserts).toEqual([]);
  });

  it('非 nodes 顶层字段变化 ⇒ 回退 full', () => {
    const prev = content([node('a')], { background: '#fff' });
    const curr = content([node('a')], { background: '#000' });
    expect(buildNodePatch(prev, curr).mode).toBe('full');
  });

  it('顶层字段一边缺失 ⇒ 回退 full', () => {
    const prev = content([node('a')], { guides: [{ id: 'g1', axis: 'v', value: 100 }] });
    const curr = content([node('a')]); // 无 guides
    expect(buildNodePatch(prev, curr).mode).toBe('full');
  });

  it('差分覆盖接近全量 ⇒ 回退 full（patch 白传全量）', () => {
    const prev = content([node('a'), node('b'), node('c'), node('d'), node('e')]);
    // 全部 5 个都移动 ⇒ upserts 覆盖 100% ≥ 阈值
    const curr = content([node('a', 1, 1), node('b', 1, 1), node('c', 1, 1), node('d', 1, 1), node('e', 1, 1)]);
    expect(buildNodePatch(prev, curr).mode).toBe('full');
  });

  it('仅视口变化不回退：patch 带 view，upserts/deletes 均空', () => {
    const prev = content([node('a')], { view: { x: 0, y: 0, zoom: 1 } });
    const curr = content([node('a')], { view: { x: 10, y: 20, zoom: 3 } });
    const patch = assertPatch(buildNodePatch(prev, curr));
    expect(patch.upserts).toEqual([]);
    expect(patch.deletes).toEqual([]);
    expect(patch.view).toEqual({ x: 10, y: 20, zoom: 3 });
  });

  it('视口与节点同变：patch 同时携带变更节点与新视口', () => {
    // 两节点只改一个：避开 FULL_COVERAGE_THRESHOLD（单节点页改唯一节点即全量，回退 full 是既有设计）
    const prev = content([node('a'), node('b')], { view: { x: 0, y: 0, zoom: 1 } });
    const curr = content([node('a', 10), node('b')], { view: { x: 10, y: 20, zoom: 3 } });
    const patch = assertPatch(buildNodePatch(prev, curr));
    expect(patch.upserts).toHaveLength(1);
    expect(patch.view).toEqual({ x: 10, y: 20, zoom: 3 });
  });

  it('视口有变但当前值不是对象 ⇒ 保守回退 full', () => {
    const prev = content([node('a')], { view: { x: 0, y: 0, zoom: 1 } });
    const curr = content([node('a')], { view: null });
    expect(buildNodePatch(prev, curr).mode).toBe('full');
  });

  it('数组顺序不参与比较（渲染按 zIndex 排序，重排不构成内容差异）', () => {
    const prev = content([node('a'), node('b'), node('c')]);
    // 仅重排，字段全等
    const curr = content([node('c'), node('a'), node('b')]);
    const patch = assertPatch(buildNodePatch(prev, curr));
    expect(patch.deletes).toEqual([]);
    expect(patch.upserts).toEqual([]);
  });

  it('无上次落库内容 ⇒ 回退 full（首次保存走整页 PUT）', () => {
    expect(buildNodePatch(null, content([node('a')])).mode).toBe('full');
    expect(buildNodePatch('', content([node('a')])).mode).toBe('full');
    expect(buildNodePatch(undefined, content([node('a')])).mode).toBe('full');
  });

  it('JSON 解析失败 ⇒ 回退 full', () => {
    expect(buildNodePatch('not-json{', content([node('a')])).mode).toBe('full');
    expect(buildNodePatch(content([node('a')]), 'not-json{').mode).toBe('full');
  });

  it('坏 nodes（非数组）按空处理：不抛异常，覆盖全量则回退 full', () => {
    const prev = JSON.stringify({ nodes: 'bad', comments: [] });
    const curr = content([node('a')]);
    // 坏 nodes 视为空 ⇒ 当前 1 个节点全是“新增”⇒ 覆盖 100% ⇒ 回退 full（安全）
    expect(buildNodePatch(prev, curr).mode).toBe('full');
  });
});
