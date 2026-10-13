/**
 * 业务组件统一取数层单测。
 *
 * 20261013-chenweihua
 * 对应真实问题：74 个业务 Viewer 各自写死 mock 兜底，没有统一口径。
 * 用户诉求原文「不管是真数据还是假数据，有数据就先显示就好了」——
 * 即：静态数据 > 运行时快照 > mock，一层一层往下退，永远不空白。
 */

import { describe, expect, it } from 'vitest';
import { resolveBizList, resolveBizValue } from './bizData';

describe('core/data/bizData', () => {
  it('config 里有数组就直接用（真实/静态配置优先）', () => {
    const out = resolveBizList({ contacts: [{ name: 'A' }] }, 'contacts', { mock: [{ name: 'MOCK' }] });
    expect(out).toEqual([{ name: 'A' }]);
  });

  it('config 没给 → 落回 mock（这就是「有数据就显示」的兜底）', () => {
    const mock = [{ name: 'MOCK' }];
    expect(resolveBizList({}, 'contacts', { mock })).toBe(mock);
  });

  it('config 给的是 null → 落回 mock，不当「用户明确要空」', () => {
    // null 通常来自 JSON 反序列化/配置面板清空，不代表「我要显示空列表」
    const mock = [{ name: 'MOCK' }];
    expect(resolveBizList({ contacts: null }, 'contacts', { mock })).toBe(mock);
  });

  it('config 给空数组 → 尊重它（明确要空就显示空）', () => {
    const mock = [{ name: 'MOCK' }];
    expect(resolveBizList({ contacts: [] }, 'contacts', { mock })).toEqual([]);
  });

  it('config 给了非数组（对象/字符串）→ 落回 mock，不让组件在 v-for 上炸掉', () => {
    const mock = [{ name: 'MOCK' }];
    expect(resolveBizList({ contacts: { a: 1 } }, 'contacts', { mock })).toBe(mock);
    expect(resolveBizList({ contacts: 'abc' }, 'contacts', { mock })).toBe(mock);
  });

  it('运行时快照（预览态真取到的数据）优先于 config 静态值', () => {
    const snap = [{ name: 'API' }];
    const out = resolveBizList({ contacts: [{ name: 'CONFIG' }] }, 'contacts', {
      mock: [{ name: 'MOCK' }],
      snapshot: snap
    });
    expect(out).toBe(snap);
  });

  it('非空快照优先；空快照仍要落回下一层，不能把页面清空', () => {
    const mock = [{ name: 'MOCK' }];
    const cfg = [{ name: 'CONFIG' }];
    expect(resolveBizList({ contacts: cfg }, 'contacts', { mock, snapshot: [] })).toBe(cfg);
  });

  it('config 整体缺失（undefined）也不抛错', () => {
    const mock = [1];
    expect(resolveBizList(undefined, 'x', { mock })).toBe(mock);
  });

  it('mock 也没给 → 返回空数组，组件照常渲染空态而不是崩', () => {
    expect(resolveBizList({}, 'x')).toEqual([]);
  });

  it('标量：字符串/数字/布尔原样透传，null/undefined 落回 mock', () => {
    expect(resolveBizValue({ title: '真标题' }, 'title', { mock: 'MOCK标题' })).toBe('真标题');
    expect(resolveBizValue({}, 'title', { mock: 'MOCK标题' })).toBe('MOCK标题');
    expect(resolveBizValue({ title: null }, 'title', { mock: 'MOCK标题' })).toBe('MOCK标题');
    expect(resolveBizValue({ n: 0 }, 'n', { mock: 9 })).toBe(0); // 0 是有效值，不能被 mock 顶掉
    expect(resolveBizValue({ b: false }, 'b', { mock: true })).toBe(false);
  });
});
