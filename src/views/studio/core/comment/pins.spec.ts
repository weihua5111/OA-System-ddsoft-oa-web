/**
 * 评论钉分组与命中。
 * 20260919-chenweihua
 */

import { describe, expect, it } from 'vitest';
import type { CommentPin } from '../../types/schema';
import { commentReplies, commentRoots, hitCommentRoot } from './pins';

function pin(partial: Partial<CommentPin> & Pick<CommentPin, 'id'>): CommentPin {
  return {
    x: 0,
    y: 0,
    pageId: 'p',
    authorId: null,
    authorName: '我',
    authorColor: '#4c6fff',
    content: '',
    resolved: false,
    parentId: null,
    createdAt: 0,
    ...partial
  };
}

describe('comment/pins', () => {
  it('顶层与回复分开', () => {
    const pins = [pin({ id: 'a' }), pin({ id: 'b', parentId: 'a' }), pin({ id: 'c' })];
    expect(commentRoots(pins).map(item => item.id)).toEqual(['a', 'c']);
    expect(commentReplies(pins, 'a').map(item => item.id)).toEqual(['b']);
  });

  it('命中最近的顶层钉，回复不参与', () => {
    const pins = [pin({ id: 'a', x: 4, y: 0 }), pin({ id: 'r', parentId: 'a', x: 0, y: 0 })];
    expect(hitCommentRoot(pins, 0, 0, 1)?.id).toBe('a');
    expect(hitCommentRoot(pins, 100, 100, 1)).toBeNull();
  });
});
