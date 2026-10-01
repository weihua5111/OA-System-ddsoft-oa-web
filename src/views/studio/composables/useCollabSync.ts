/**
 * 同一项目的标签页：光标与视角。内容走服务器操作，不再发整页。
 * 20260919-chenweihua / 20260920
 */

import { type Ref, onScopeDispose, ref, shallowRef, watch } from 'vue';
import { useAuthStore } from '@/store/modules/auth';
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
  /**
   * 光标所在页 id。
   * 20261001-chenweihua：世界坐标只在页内有意义，跨页画会飘到错误位置，
   * 绘制时按页过滤；视角帧也带页 id，随视角切换一起更新。
   */
  pageId: string;
  /**
   * 是否已经收到过真实光标坐标。
   * 20261001-chenweihua：join 帧只报身份、不带坐标（x/y 为 0），
   * 若无此标记，新人一进房就会在画布原点闪出一个光标。
   */
  hasCursor: boolean;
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
let viewRaf = 0;
/** 指针最新采样点与合帧句柄：快速移动时只发最新位置，中间帧直接丢。20261001-chenweihua */
let cursorPending: { x: number; y: number; pageId: string } | null = null;
let cursorRaf = 0;
/** 显示名是否已从登录态取过，避免每次移动都读一遍 store */
let selfNameReady = false;

function selfId(): string {
  if (cachedSelfId) return cachedSelfId;
  cachedSelfId = nextId('peer');
  return cachedSelfId;
}

/**
 * 本机显示名：登录用户昵称 > 用户名 > 我。
 *
 * 20261001-chenweihua：原来固定写「我」，握手时又把它当用户名传给服务端，
 * 服务端再广播回来，于是所有人的光标标签都显示成「我」（截图里那个橙色「我」
 * 就是别的协作者）。登录态拿不到时（分享链接的游客）才退回占位名。
 */
export function ensureSelfName(): string {
  if (selfNameReady) return collabSelf.value.name;
  selfNameReady = true;
  let name = '';
  try {
    const user = useAuthStore().userInfo?.user;
    name = String(user?.nickName || user?.userName || '').trim();
  } catch {
    // 登录态不可用（未安装 pinia / 接口异常）时保持占位名，不影响协作本身
    name = '';
  }
  if (name) collabSelf.value = { ...collabSelf.value, name };
  return collabSelf.value.name;
}

/** 当前页 id：光标/视角帧都按页标注 */
function currentPageId(): string {
  try {
    return useDocumentStore().doc?.currentPageId ?? '';
  } catch {
    return '';
  }
}

function post(message: CollabMessage) {
  try {
    channel?.postMessage(message);
  } catch {
    // 超大板面可能 DataCloneError / 配额；吞掉避免拖垮编辑
  }
}

function upsertPeer(
  id: string,
  name: string,
  color: string,
  x: number,
  y: number,
  pageId: string,
  hasCursor: boolean,
  view?: CollabPeerView
) {
  const now = Date.now();
  const next = collabPeers.value.filter(item => item.id !== id && now - item.at < PEER_TTL_MS);
  const prev = collabPeers.value.find(item => item.id === id);
  // 只报身份的消息（join）会带 0,0 坐标，别把已经画着的真实位置冲掉
  const useNewPoint = hasCursor || !prev;
  next.push({
    id,
    name: name || prev?.name || '同事',
    color: color || prev?.color || colorForClient(id),
    x: useNewPoint ? x : prev.x,
    y: useNewPoint ? y : prev.y,
    at: now,
    view: view ?? prev?.view,
    pageId: pageId || prev?.pageId || '',
    hasCursor: hasCursor || prev?.hasCursor === true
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

/**
 * 指针位置上报：只记最新点、每帧最多出一次。
 *
 * 20261001-chenweihua：原来这里 40ms 直接 return，把中间位置连同最新点一起丢了，
 * 网络侧再加一道 70ms，实际只有十几帧。改成合帧后，本地和网络拿到的都是
 * 「当前最新点」——丢帧但不丢位置，这才能做到毫秒级跟手。
 */
export function publishCursor(x: number, y: number) {
  const self = collabSelf.value;
  if (!self.id) return;
  cursorPending = { x, y, pageId: currentPageId() };
  if (cursorRaf) return;
  cursorRaf = requestAnimationFrame(flushCursor);
}

/** 合帧出口：同标签页走 BroadcastChannel，跨机器由 emitPresence 交给 WS */
function flushCursor() {
  cursorRaf = 0;
  const point = cursorPending;
  cursorPending = null;
  if (!point) return;
  const self = collabSelf.value;
  emitPresence(point.x, point.y);
  if (!channel) return;
  post({
    t: 'cursor',
    from: self.id,
    name: self.name,
    color: self.color,
    x: point.x,
    y: point.y,
    pageId: point.pageId
  });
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
  // 身份先落成真实显示名，之后握手、跨标签页广播用的都是它
  ensureSelfName();

  function closeChannel() {
    if (viewRaf) {
      cancelAnimationFrame(viewRaf);
      viewRaf = 0;
    }
    if (cursorRaf) {
      cancelAnimationFrame(cursorRaf);
      cursorRaf = 0;
    }
    cursorPending = null;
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
        upsertPeer(message.from, message.name, message.color, message.x, message.y, message.pageId, true);
        return;
      }
      if (message.t === 'view') {
        const clamped = clampView(message);
        const view: CollabPeerView = { ...clamped, pageId: message.pageId };
        const prev = collabPeers.value.find(item => item.id === message.from);
        // 视角帧是旁观信号：没有光标坐标就不把 x/y 当真实位置，只更新视角
        upsertPeer(
          message.from,
          prev?.name ?? '同事',
          prev?.color ?? colorForClient(message.from),
          prev?.x ?? message.x,
          prev?.y ?? message.y,
          view.pageId,
          prev?.hasCursor ?? false,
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
