/**
 * 评论钉：顶层与回复分组、屏幕命中。
 * 回复用 parentId 挂在同一列表，便于整页 JSON 落库。
 * 20260919-chenweihua
 */

import { nextId } from '../id';
import type { CommentPin } from '../../types/schema';

export const COMMENT_AUTHOR = '我';
export const COMMENT_COLOR = '#4c6fff';

export function createCommentPin(
  x: number,
  y: number,
  pageId: string,
  content: string,
  parentId: string | null = null
): CommentPin {
  return {
    id: nextId('cm'),
    x,
    y,
    pageId,
    authorId: null,
    authorName: COMMENT_AUTHOR,
    authorColor: COMMENT_COLOR,
    content,
    resolved: false,
    parentId,
    createdAt: Date.now()
  };
}

export function commentRoots(pins: readonly CommentPin[]): CommentPin[] {
  return pins.filter(pin => !pin.parentId);
}

export function commentReplies(pins: readonly CommentPin[], parentId: string): CommentPin[] {
  return pins.filter(pin => pin.parentId === parentId);
}

/** 命中顶层钉。threshold 是屏幕像素，按缩放换成世界距离。 */
export function hitCommentRoot(
  pins: readonly CommentPin[],
  worldX: number,
  worldY: number,
  zoom: number,
  thresholdScreen = 14
): CommentPin | null {
  const limit = thresholdScreen / (zoom > 0 ? zoom : 1);
  const limitSq = limit * limit;
  let best: CommentPin | null = null;
  let bestD = limitSq;
  for (const pin of pins) {
    if (pin.parentId) continue;
    const dx = pin.x - worldX;
    const dy = pin.y - worldY;
    const d = dx * dx + dy * dy;
    if (d <= bestD) {
      bestD = d;
      best = pin;
    }
  }
  return best;
}
