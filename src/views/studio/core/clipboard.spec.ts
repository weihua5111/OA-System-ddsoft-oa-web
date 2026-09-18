/**
 * 剪贴板纯函数单测：序列化隔离、id 重映射、偏移与锚点。
 * 20260918-chenweihua
 */

import { describe, expect, it } from 'vitest';
import type { ComponentSchema } from '../types';
import {
  PASTE_OFFSET,
  STUDIO_CLIPBOARD_PREFIX,
  decodeSystemClipboard,
  encodeSystemClipboard,
  idPrefix,
  offsetNodes,
  pasteDelta,
  remapClipboardNodes,
  serializeSelection
} from './clipboard';

function makeNode(partial: Partial<ComponentSchema> & { id: string }): ComponentSchema {
  return {
    type: 'rect',
    left: 0,
    top: 0,
    width: 10,
    height: 10,
    rotate: 0,
    name: partial.id,
    zIndex: 0,
    locked: false,
    hidden: false,
    groupId: null,
    parentId: null,
    style: {},
    radius: 0,
    opacity: 1,
    props: {},
    ...partial
  };
}

describe('core/clipboard', () => {
  it('idPrefix 取业务前缀', () => {
    expect(idPrefix('txt_abc1')).toBe('txt');
    expect(idPrefix('n_x')).toBe('n');
    expect(idPrefix('plain')).toBe('n');
  });

  it('serializeSelection 深拷贝且算包围盒；空选为 null', () => {
    expect(serializeSelection([])).toBeNull();
    const a = makeNode({ id: 'txt_a', left: 10, top: 20, width: 30, height: 40 });
    const b = makeNode({ id: 'txt_b', left: 50, top: 60, width: 10, height: 10 });
    const payload = serializeSelection([a, b]);
    expect(payload).not.toBeNull();
    if (!payload) return;
    payload.nodes[0].left = 999;
    expect(a.left).toBe(10);
    expect(payload.bounds).toEqual({ left: 10, top: 20, width: 50, height: 50 });
  });

  it('remapClipboardNodes 重写 id / groupId / parentId / 连线端点', () => {
    const parent = makeNode({ id: 'frm_1', left: 0, top: 0, width: 100, height: 100 });
    const child = makeNode({
      id: 'txt_1',
      left: 10,
      top: 10,
      width: 20,
      height: 20,
      parentId: 'frm_1',
      groupId: 'gp_old'
    });
    const sibling = makeNode({
      id: 'txt_2',
      left: 40,
      top: 10,
      width: 20,
      height: 20,
      groupId: 'gp_old',
      from: { id: 'txt_1', x: 0, y: 0 },
      to: { id: 'outside', x: 1, y: 1 }
    });
    const remapped = remapClipboardNodes([parent, child, sibling]);
    expect(remapped).toHaveLength(3);
    const ids = remapped.map(n => n.id);
    expect(new Set(ids).size).toBe(3);
    expect(ids.every(id => id !== 'frm_1' && id !== 'txt_1' && id !== 'txt_2')).toBe(true);

    const [p, c, s] = remapped;
    expect(c.parentId).toBe(p.id);
    expect(c.groupId).toBe(s.groupId);
    expect(c.groupId).not.toBe('gp_old');
    expect(s.from?.id).toBe(c.id);
    expect(s.to?.id).toBeUndefined();
    expect(s.to?.x).toBe(1);
  });

  it('remap 时父不在本批 → parentId 清 null', () => {
    const orphan = makeNode({ id: 'txt_o', parentId: 'frm_missing' });
    const [out] = remapClipboardNodes([orphan]);
    expect(out.parentId).toBeNull();
  });

  it('offsetNodes 平移 left/top', () => {
    const nodes = [makeNode({ id: 'a', left: 1, top: 2 })];
    offsetNodes(nodes, 5, 7);
    expect(nodes[0].left).toBe(6);
    expect(nodes[0].top).toBe(9);
  });

  it('pasteDelta：无锚点用 stackStep；有锚点对齐包围盒左上角', () => {
    const bounds = { left: 100, top: 200, width: 50, height: 50 };
    expect(pasteDelta(bounds, null)).toEqual({ dx: PASTE_OFFSET, dy: PASTE_OFFSET });
    expect(pasteDelta(bounds, null, PASTE_OFFSET * 2)).toEqual({ dx: PASTE_OFFSET * 2, dy: PASTE_OFFSET * 2 });
    expect(pasteDelta(bounds, { x: 10, y: 20 })).toEqual({ dx: -90, dy: -180 });
  });

  it('系统剪贴板编解码往返；非本格式为 null', () => {
    const payload = serializeSelection([makeNode({ id: 'txt_a', left: 1, top: 2, width: 3, height: 4 })]);
    expect(payload).not.toBeNull();
    if (!payload) return;
    const encoded = encodeSystemClipboard(payload);
    expect(encoded.startsWith(STUDIO_CLIPBOARD_PREFIX)).toBe(true);
    const decoded = decodeSystemClipboard(encoded);
    expect(decoded?.bounds).toEqual(payload.bounds);
    expect(decoded?.nodes[0].id).toBe('txt_a');
    expect(decodeSystemClipboard('plain text')).toBeNull();
    expect(decodeSystemClipboard(`${STUDIO_CLIPBOARD_PREFIX}{`)).toBeNull();
  });
});
