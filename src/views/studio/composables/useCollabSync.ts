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
  /**
   * 是否来自同机 BroadcastChannel。
   * 20261001-chenweihua：服务端对端有 join/roster/leave 做权威，不需要过期；
   * 同机对端没有这些信号，只能靠心跳续期 + 超时清理（见 LOCAL_PEER_TTL_MS）。
   */
  local?: boolean;
}

/** 一个协作者（服务端或同机）的全部可更新字段 */
export interface CollabPeerInput {
  id: string;
  name: string;
  color: string;
  x: number;
  y: number;
  pageId: string;
  hasCursor: boolean;
  view?: CollabPeerView;
  /** 同机 BroadcastChannel 对端才置 true */
  local?: boolean;
}

/**
 * 同机对端的存活时长：存活标签页每 LOCAL_HEARTBEAT_MS 续期一次，
 * 超过这个时长没续期的（崩溃 / 被强杀，来不及 post leave）就清掉，避免幽灵光标常驻。20261001-chenweihua
 */
const LOCAL_PEER_TTL_MS = 8000;
/** 同机心跳周期。必须明显小于 TTL：中间丢一两次心跳也不会把活着的标签页误判成掉线 */
const LOCAL_HEARTBEAT_MS = 4000;
/** 同机对端清扫周期 */
const LOCAL_SWEEP_MS = 2000;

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
/**
 * 本机显示名的取值方式，由编辑器注入（见 setCollabSelfNameResolver）。
 * 未注入时返回占位名，只读预览走的就是这条路径。20261006-chenweihua
 */
let selfNameResolver: (() => string) | null = null;

/**
 * 注入显示名取值方式。
 *
 * 这里刻意不直接 import 用户 store：store 会连带全站 API、路由表与 IM WebSocket，
 * 而只读预览只需要 CanvasDom 的光标渲染，却被迫下载 227 个无关模块（实测 4.07MB，
 * 占预览依赖图 45%）。注入后这条边只在编辑器侧存在。20261006-chenweihua
 */
export function setCollabSelfNameResolver(fn: (() => string) | null) {
  selfNameResolver = fn;
}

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
 *
 * 20261006-chenweihua：每次都问一次取值器，不再「取过就固化」。协作启动时
 * 登录态未必已就绪，固化会让占位名一直留到会话结束；取值器只是读一次已有对象，
 * 开销可忽略，去掉缓存也就不必再约束「注入必须早于首次调用」这个顺序。
 */
export function ensureSelfName(): string {
  let name = '';
  try {
    name = String(selfNameResolver?.() ?? '').trim();
  } catch {
    // 登录态不可用（未安装 pinia / 接口异常）时保持占位名，不影响协作本身
    name = '';
  }
  if (name && name !== collabSelf.value.name) {
    collabSelf.value = { ...collabSelf.value, name };
  }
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

/** 超时未续期的同机对端才该被清掉；服务端对端不过期。20261001-chenweihua */
function isExpiredLocal(item: CollabPeer, now: number): boolean {
  return item.local === true && now - item.at >= LOCAL_PEER_TTL_MS;
}

/**
 * 写入 / 更新一个协作者。服务端（useOnlineCollab）与同机 BroadcastChannel 共用这一份，
 * 保证两边的「谁该被清掉」口径一致。20261001-chenweihua
 */
export function upsertCollabPeer(input: CollabPeerInput) {
  const now = Date.now();
  const prev = collabPeers.value.find(item => item.id === input.id);
  const next = collabPeers.value.filter(item => item.id !== input.id && !isExpiredLocal(item, now));
  // 只报身份的消息（join / 心跳）会带 0,0 坐标，别把已经画着的真实位置冲掉
  const useNewPoint = input.hasCursor || !prev;
  next.push({
    id: input.id,
    name: input.name || prev?.name || '同事',
    color: input.color || prev?.color || colorForClient(input.id),
    x: useNewPoint ? input.x : prev.x,
    y: useNewPoint ? input.y : prev.y,
    at: now,
    view: input.view ?? prev?.view,
    pageId: input.pageId || prev?.pageId || '',
    hasCursor: input.hasCursor || prev?.hasCursor === true,
    // 一旦被标成同机对端就保持：服务端对端 id 是 userId、同机是随机 id，两者不会撞
    local: input.local === true || prev?.local === true
  });
  collabPeers.value = next;
}

/**
 * 按服务端全量名单对齐：摘掉不在名单里的服务端对端（同机对端留着）。
 * 名单是权威，新人进房时用它一次校正，不必等对方下一次移动光标。20261001-chenweihua
 */
export function retainServerPeers(ids: Set<string>) {
  const next = collabPeers.value.filter(item => item.local === true || ids.has(item.id));
  if (next.length === collabPeers.value.length) return;
  collabPeers.value = next;
  if (collabFollowId.value && !next.some(item => item.id === collabFollowId.value)) {
    collabFollowId.value = null;
  }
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
      if (message.t === 'hello') {
        // 打招呼 / 心跳：把对方挂上名单并续期。坐标传 0、hasCursor=false，
        // 已有记录时 upsertCollabPeer 会保留原先画着的真实位置。20261001-chenweihua
        upsertCollabPeer({
          id: message.from,
          name: '',
          color: '',
          x: 0,
          y: 0,
          pageId: '',
          hasCursor: false,
          local: true
        });
        return;
      }
      if (message.t === 'cursor') {
        upsertCollabPeer({
          id: message.from,
          name: message.name,
          color: message.color,
          x: message.x,
          y: message.y,
          pageId: message.pageId,
          hasCursor: true,
          local: true
        });
        return;
      }
      if (message.t === 'view') {
        const clamped = clampView(message);
        const view: CollabPeerView = { ...clamped, pageId: message.pageId };
        const prev = collabPeers.value.find(item => item.id === message.from);
        // 视角帧是旁观信号：没有光标坐标就不把 x/y 当真实位置，只更新视角
        upsertCollabPeer({
          id: message.from,
          name: prev?.name ?? '同事',
          color: prev?.color ?? colorForClient(message.from),
          x: prev?.x ?? message.x,
          y: prev?.y ?? message.y,
          pageId: view.pageId,
          hasCursor: prev?.hasCursor ?? false,
          view,
          local: true
        });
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

  // 同机心跳：广播 hello 给同机其它标签页续期。
  // 20261001-chenweihua：没有它的话，「同机对端」只能靠对方移动光标来续期，
  // 对方一静下来就被清扫当成掉线；有了它，静止的活标签页一直在，崩溃标签页最迟 LOCAL_PEER_TTL_MS 后消失。
  const heartbeat = window.setInterval(() => {
    if (channel) post({ t: 'hello', from: id });
  }, LOCAL_HEARTBEAT_MS);

  // 清扫只针对同机对端：服务端对端由 join/roster/leave 决定，不按活动度过期。
  const sweep = window.setInterval(() => {
    const now = Date.now();
    const alive = collabPeers.value.filter(item => !isExpiredLocal(item, now));
    if (alive.length !== collabPeers.value.length) collabPeers.value = alive;
  }, LOCAL_SWEEP_MS);

  onScopeDispose(() => {
    window.clearInterval(heartbeat);
    window.clearInterval(sweep);
    closeChannel();
  });
}
