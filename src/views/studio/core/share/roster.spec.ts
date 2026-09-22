/**
 * 分享链接与权限落盘。
 * 20260920-chenweihua
 */

import { beforeEach, describe, expect, it } from 'vitest';
import { ensureShare, memberRole, setMemberRole, shareLink } from './roster';

describe('share/roster', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('链接带项目 id 与 token，落点为只读预览', () => {
    expect(shareLink('http://localhost:9527', 'p1', 'abc')).toBe(
      'http://localhost:9527/studio/preview/p1?share=abc'
    );
  });

  it('同一项目 token 稳定', () => {
    const first = ensureShare('p1');
    const second = ensureShare('p1');
    expect(second.token).toBe(first.token);
    expect(ensureShare('p2').token).not.toBe(first.token);
  });

  it('权限可改，未设置时用调用方给出的默认值', () => {
    expect(memberRole('p1', 'peer-a', 'editor')).toBe('editor');
    setMemberRole('p1', 'peer-a', 'viewer');
    expect(memberRole('p1', 'peer-a', 'editor')).toBe('viewer');
  });
});
