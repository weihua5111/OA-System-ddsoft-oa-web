/**
 * 节点 ID 生成器单测
 *
 * 关键保证是「同会话内绝不重复」—— 一旦重复，Vue 会把两个节点当成同一个渲染，
 * 表现为拖动一个另一个跟着动。这里用一万次连续生成来守住这条底线。
 */

import { describe, expect, it } from 'vitest';
import { nextId } from './id';

const ID_PATTERN = /^[a-z]+_[a-z0-9]+$/;

describe('nextId', () => {
  it('默认前缀为 n', () => {
    expect(nextId()).toMatch(/^n_/);
  });

  it('可指定业务前缀', () => {
    expect(nextId('txt')).toMatch(/^txt_/);
    expect(nextId('rect')).toMatch(/^rect_/);
  });

  it('格式为「前缀 + 下划线 + 会话前缀与序号」（不含下划线，避免与前缀混在一起解析）', () => {
    expect(nextId('grp')).toMatch(ID_PATTERN);
  });

  it('连续一万次生成无重复', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 10_000; i += 1) {
      const id = nextId();
      if (seen.has(id)) {
        throw new Error(`第 ${i} 次生成出现重复 ID：${id}`);
      }
      seen.add(id);
    }
    expect(seen.size).toBe(10_000);
  });

  it('不同前缀的 ID 也互不相同（防止前缀造成序号空间交叉）', () => {
    const first = nextId('a');
    const second = nextId('b');
    expect(first).not.toBe(second);
  });
});
