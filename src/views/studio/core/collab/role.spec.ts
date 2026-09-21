/**
 * 角色门闩。
 * 20260920-chenweihua
 */

import { describe, expect, it } from 'vitest';
import { collabAllows } from './role';

describe('collab/role', () => {
  it('所有者与编辑者可改内容', () => {
    expect(collabAllows('owner', 'content')).toBe(true);
    expect(collabAllows('editor', 'content')).toBe(true);
    expect(collabAllows('', 'content')).toBe(true);
  });

  it('评论者只能写评论', () => {
    expect(collabAllows('commenter', 'content')).toBe(false);
    expect(collabAllows('commenter', 'comment')).toBe(true);
  });

  it('查看者不能写', () => {
    expect(collabAllows('viewer', 'content')).toBe(false);
    expect(collabAllows('viewer', 'comment')).toBe(false);
  });
});
