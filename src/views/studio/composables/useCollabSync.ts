/**
 * 同一项目的标签页：光标与视角。内容走服务器操作，不再发整页。
 * 20260919-chenweihua / 20260920
 */

import { type Ref, onScopeDispose, ref, shallowRef, watch } from 'vue';
import { nextId } from '../core/id';
import { MAX_ZOOM, MIN_ZOOM } from '../core/constants';
import { clamp } from '../core/geometry';
import {
  type CollabMessage,
  type CollabViewMessage,
  collabChannelName,
  colorForClient,
  parseCollabMessage
} from '../core/collab/protocol';
import { emitPresence, emitView } from '../core/collab/bus';
import { useDocumentStore, useViewportStore } from '../stores';

export interface CollabPeerView {
  x: number;
  y: number;
  zoom: number;
  pageId: string;
}

export interface CollabPeer {
  id: string;
  name: string;
  color: string;
  x: number;
  y: number;
  at: number;
  /** 最近一次视角；点跟随立刻对齐用 */
  view?: CollabPeerView;
}

const PEER_TTL_MS = 8000;

export const collabPeers = shallowRef<CollabPeer[]>([]);
export const collabFollowId = ref<string | null>(null);
export const collabSelf = ref({ id: '', name: '我', color: '#4c6fff' });

/** 模块级身份：不进 sessionStorage，复制标签页不会撞 id */
let cachedSelfId = '';

let applying = 0;
let armed = false;
let channel: BroadcastChannel | null = null;
let cursorAt = 0;
let viewRaf = 0;

function selfId(): string {
  if (cachedSelfId) return cachedSelfId;
  cachedSelfId = nextId('peer');
  return cachedSelfId;
}

function post(message: CollabMessage) {
  try {
    channel?.postMessage(message);
  } catch {
    // 超大板面可能 DataCloneError / 配额；吞掉避免拖垮编辑
  }
}

function upsertPeer(id: string, name: string, color: string, x: number, y: number, view?: CollabPeerView) {
  const now = Date.now();
  const next = collabPeers.value.filter(item => item.id !== id && now - item.at < PEER_TTL_MS);
  const prev = collabPeers.value.find(item => item.id === id);
  next.push({
    id,
    name,
    color,
    x,
    y,
    at: now,
    view: view ?? prev?.view
  });
  collabPeers.value = next;
}

function dropPeer(id: string) {
  collabPeers.value = collabPeers.value.filter(item => item.id !== id);
  if (collabFollowId.value === id) collabFollowId.value = null;
}

function clampView(message: Pick<CollabViewMessage, 'x' | 'y' | 'zoom'>): CollabPeerView {
  return {
    x: message.x,
    y: message.y,
    zoom: clamp(message.zoom, MIN_ZOOM, MAX_ZOOM),
    pageId: ''
  };
}

export function publishCursor(x: number, y: number) {
  const now = Date.now();
  if (now - cursorAt < 40) return;
  cursorAt = now;
  const self = collabSelf.value;
  if (!self.id) return;
  emitPresence(x, y);
  if (!channel) return;
  post({ t: 'cursor', from: self.id, name: self.name, color: self.color, x, y });
}

/** 跟随对方视角；再点同一人取消。有缓存视角时立刻对齐。 */
export function toggleFollow(peerId: string) {
  if (collabFollowId.value === peerId) {
    collabFollowId.value = null;
    return;
  }
  collabFollowId.value = peerId;
  const peer = collabPeers.value.find(item => item.id === peerId);
  if (!peer?.view) return;
  applyFollowView({
    t: 'view',
    from: peerId,
    x: peer.view.x,
    y: peer.view.y,
    zoom: peer.view.zoom,
    pageId: peer.view.pageId
  });
}

/** 在线视角包：只有正在跟随这个人时才改本机视口。20260920-chenweihua */
export function followPeerView(from: string, x: number, y: number, zoom: number, pageId: string) {
  if (collabFollowId.value !== from) return;
  applyFollowView({ t: 'view', from, x, y, zoom, pageId });
}

/**
 * 跟随写入视口。applying 延到下一帧再减，避开 viewport.scheduleMark 的 rAF 误触发整板广播。
 * 20260920-chenweihua
 */
function applyFollowView(message: CollabViewMessage) {
  const document = useDocumentStore();
  const viewport = useViewportStore();
  const zoom = clamp(message.zoom > 0 ? message.zoom : 1, MIN_ZOOM, MAX_ZOOM);
  applying += 1;
  try {
    if (message.pageId && document.doc && document.doc.currentPageId !== message.pageId) {
      document.setCurrentPage(message.pageId);
    }
    viewport.apply({ x: message.x, y: message.y, zoom });
  } finally {
    requestAnimationFrame(() => {
      applying -= 1;
    });
  }
}

/** 同机标签页仅同步光标/视角；内容只走服务器。20260920-chenweihua */
export function useCollabSync(projectId: Ref<string>) {
  const document = useDocumentStore();
  const viewport = useViewportStore();
  const id = selfId();
  collabSelf.value = { id, name: '我', color: colorForClient(id) };

  function closeChannel() {
    if (viewRaf) {
      cancelAnimationFrame(viewRaf);
      viewRaf = 0;
    }
    if (!channel) return;
    post({ t: 'leave', from: id });
    channel.close();
    channel = null;
  }

  function openChannel(pid: string) {
    closeChannel();
    collabPeers.value = [];
    collabFollowId.value = null;
    armed = false;
    if (!pid || typeof BroadcastChannel === 'undefined') return;
    channel = new BroadcastChannel(collabChannelName(pid));
    channel.onmessage = event => {
      const message = parseCollabMessage(event.data);
      if (!message || message.from === id) return;
      if (message.t === 'leave') {
        dropPeer(message.from);
        return;
      }
      if (message.t === 'hello') return;
      if (message.t === 'cursor') {
        upsertPeer(message.from, message.name, message.color, message.x, message.y);
        return;
      }
      if (message.t === 'view') {
        const clamped = clampView(message);
        const view: CollabPeerView = { ...clamped, pageId: message.pageId };
        const prev = collabPeers.value.find(item => item.id === message.from);
        upsertPeer(
          message.from,
          prev?.name ?? '同事',
          prev?.color ?? colorForClient(message.from),
          prev?.x ?? message.x,
          prev?.y ?? message.y,
          view
        );
        if (collabFollowId.value !== message.from) return;
        applyFollowView({ ...message, zoom: view.zoom });
      }
      // 整页广播已停。内容只走服务器操作。
    };
    post({ t: 'hello', from: id });
  }

  watch(projectId, pid => openChannel(pid), { immediate: true });
  watch(
    () => document.version,
    () => {
      if (armed) return;
      armed = true;
      if (channel) post({ t: 'hello', from: id });
    }
  );

  function broadcastView() {
    if (applying > 0 || !armed || collabFollowId.value) return;
    if (viewRaf) return;
    viewRaf = requestAnimationFrame(() => {
      viewRaf = 0;
      if (applying > 0 || collabFollowId.value) return;
      const view = viewport.view;
      const pageId = document.doc?.currentPageId ?? '';
      emitView(view.x, view.y, view.zoom, pageId);
      if (!channel) return;
      post({
        t: 'view',
        from: id,
        x: view.x,
        y: view.y,
        zoom: view.zoom,
        pageId
      });
    });
  }

  watch(
    () => [viewport.view.x, viewport.view.y, viewport.view.zoom, document.doc?.currentPageId],
    () => broadcastView()
  );

  const sweep = window.setInterval(() => {
    const now = Date.now();
    const alive = collabPeers.value.filter(item => now - item.at < PEER_TTL_MS);
    if (alive.length !== collabPeers.value.length) collabPeers.value = alive;
  }, 2000);

  onScopeDispose(() => {
    window.clearInterval(sweep);
    closeChannel();
  });
}
