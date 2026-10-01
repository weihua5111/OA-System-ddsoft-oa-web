/**
 * 跨标签页感知：cursor / view / leave / hello。内容不走 BroadcastChannel。
 * 20260919-chenweihua / 20260920
 */

export const COLLAB_CLIENT_KEY = 'studio.collab.client';

const PEER_COLORS = ['#4c6fff', '#e5484d', '#30a46c', '#f76b15', '#8e4ec6', '#0091ff'];

export interface CollabCursorMessage {
  t: 'cursor';
  from: string;
  name: string;
  color: string;
  x: number;
  y: number;
  /**
   * 光标所在页 id。
   * 20261001-chenweihua：世界坐标是「页内」的，不带页 id 的话，
   * 对方在 B 页移动会被画成本页同坐标，看着就像另一个人的光标在乱飘。
   */
  pageId: string;
}

export interface CollabViewMessage {
  t: 'view';
  from: string;
  x: number;
  y: number;
  zoom: number;
  pageId: string;
}

export interface CollabLeaveMessage {
  t: 'leave';
  from: string;
}

/** 新开标签页打招呼，仅感知用。20260920-chenweihua */
export interface CollabHelloMessage {
  t: 'hello';
  from: string;
}

export type CollabMessage = CollabCursorMessage | CollabViewMessage | CollabLeaveMessage | CollabHelloMessage;

export function collabChannelName(projectId: string): string {
  return `studio.collab.${projectId}`;
}

export function colorForClient(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash + id.charCodeAt(i) * (i + 1)) % PEER_COLORS.length;
  return PEER_COLORS[hash] ?? PEER_COLORS[0];
}

export function parseCollabMessage(raw: unknown): CollabMessage | null {
  if (!raw || typeof raw !== 'object') return null;
  const msg = raw as { t?: unknown; from?: unknown };
  if (typeof msg.from !== 'string' || msg.from.length === 0) return null;
  if (msg.t === 'leave') return { t: 'leave', from: msg.from };
  if (msg.t === 'hello') return { t: 'hello', from: msg.from };
  if (msg.t === 'cursor') {
    const cursor = raw as CollabCursorMessage;
    if (typeof cursor.x !== 'number' || typeof cursor.y !== 'number') return null;
    if (!Number.isFinite(cursor.x) || !Number.isFinite(cursor.y)) return null;
    return {
      t: 'cursor',
      from: msg.from,
      name: typeof cursor.name === 'string' ? cursor.name : '同事',
      color: typeof cursor.color === 'string' ? cursor.color : colorForClient(msg.from),
      x: cursor.x,
      y: cursor.y,
      pageId: typeof cursor.pageId === 'string' ? cursor.pageId : ''
    };
  }
  if (msg.t === 'view') {
    const view = raw as CollabViewMessage;
    if (typeof view.x !== 'number' || typeof view.y !== 'number' || typeof view.zoom !== 'number') return null;
    if (!Number.isFinite(view.x) || !Number.isFinite(view.y) || !Number.isFinite(view.zoom)) return null;
    return {
      t: 'view',
      from: msg.from,
      x: view.x,
      y: view.y,
      zoom: view.zoom,
      pageId: typeof view.pageId === 'string' ? view.pageId : ''
    };
  }
  // board 整页已废止，解析不到当丢弃。20260920-chenweihua
  return null;
}
