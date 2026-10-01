/**
 * 在线协作连接：操作走服务器序号，光标不进文档。
 * 20260920-chenweihua
 */

import { type Ref, onScopeDispose, ref, shallowRef, watch } from 'vue';
import { nextId } from '../core/id';
import {
  bindCollabSink,
  bindPresenceSink,
  bindViewSink,
  emitCollabReject,
  resetCollabSeq,
  setCollabRole,
  setCollabSeq
} from '../core/collab/bus';
import type { CollabOp } from '../core/collab/apply';
import { useDocumentStore } from '../stores';
import { collabPeers, collabSelf, followPeerView } from './useCollabSync';

export const collabConnected = ref(false);
export const collabShare = ref<{ token: string; permission: string } | null>(null);
export const collabMemberRoles = shallowRef<Record<string, string>>({});
/** 拒收 / 对齐提示，Presence 条展示。20260920-chenweihua */
export const collabNotice = ref('');

const SEQ_KEY = 'studio.collab.seq.';
/**
 * 在飞 op：clientOpId → 该 op 的落点。
 * 记 pageId 是为了收到 reject 时能把对应页交回 HTTP 落库 —— 只存 id 就没法定位页。20260929-chenweihua
 */
const sentIds = new Map<string, { pageId: string; kind: string }>();
/**
 * 光标上行合并窗口。
 *
 * 20261001-chenweihua：指针在本地已按帧合过一次，这里只负责「别让 60Hz 直接灌网络」。
 * 30Hz 足够肉眼跟手，且窗口结束时发的是窗口内最后一个位置——丢中间帧、不丢位置，
 * 端到端时延约为 窗口 + 网络往返，同机房实测几十毫秒。
 */
const PRESENCE_INTERVAL_MS = 33;
/** 视角帧合并窗口：平移/缩放是被帧驱动的，逐帧发会把小帧塞满通道 */
const VIEW_INTERVAL_MS = 50;
let sender: ((body: unknown) => void) | null = null;
let noticeTimer = 0;

/**
 * 显式落库等待队列：requestId → 这一次 flush 的落点。
 *
 * 协作期间整页内容只活在服务端房间内存里，落库靠「改满 200 条」或「停止编辑 5 秒」触发，
 * 客户端点保存/点预览时不主动要求压实，读库的那一侧（预览页、其它接口）拿到的就是旧内容。
 * 这里的 Promise 就是「服务器已持久化」的凭证。20260930-chenweihua
 */
const flushWaiters = new Map<string, { resolve: () => void; reject: (error: Error) => void; timer: number }>();
/** flush 超时：超过这个时间没等到 ack 就算失败，宁可让用户看到保存失败也不要默默用旧内容 */
const FLUSH_TIMEOUT_MS = 8000;

/**
 * 要求服务端立刻把房间内存页压实落库，等 flushAck 才算成功。
 *
 * 未连接直接失败；超时、服务端明确回 persisted=false 都抛错。
 * 调用方（useDocumentSession.saveNow）据此判定保存失败并提示用户。20260930-chenweihua
 */
export function flushCollab(): Promise<void> {
  if (!sender || !collabConnected.value) {
    return Promise.reject(new Error('协作连接已断开，无法保存到服务器'));
  }
  const requestId = nextId('flush');
  return new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      flushWaiters.delete(requestId);
      reject(new Error('服务器未确认落库（超时），请检查网络后重试'));
    }, FLUSH_TIMEOUT_MS);
    flushWaiters.set(requestId, { resolve, reject, timer });
    sender?.({ t: 'flush', requestId });
  });
}

/** 连接断开时，在飞的 flush 不可能再有回音，全部按失败结束，别让调用方干等超时。20260930-chenweihua */
function failPendingFlush(message: string) {
  if (flushWaiters.size === 0) return;
  for (const waiter of flushWaiters.values()) {
    window.clearTimeout(waiter.timer);
    waiter.reject(new Error(message));
  }
  flushWaiters.clear();
}

function seqKey(projectId: string): string {
  return `${SEQ_KEY}${projectId}`;
}

function readStoredSeq(projectId: string): number {
  if (!projectId) return 0;
  try {
    const raw = sessionStorage.getItem(seqKey(projectId));
    const n = raw == null ? 0 : Number(raw);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  } catch {
    return 0;
  }
}

function writeStoredSeq(projectId: string, seq: number) {
  if (!projectId || seq < 0) return;
  try {
    sessionStorage.setItem(seqKey(projectId), String(Math.floor(seq)));
  } catch {
    /* 隐私模式等忽略 */
  }
}

function noteSeq(projectId: string, seq: number, force = false) {
  setCollabSeq(seq, force);
  writeStoredSeq(projectId, seq);
}

function showAlignNotice(text = '已与服务器对齐') {
  collabNotice.value = text;
  if (noticeTimer) window.clearTimeout(noticeTimer);
  noticeTimer = window.setTimeout(() => {
    collabNotice.value = '';
    noticeTimer = 0;
  }, 4000);
}

export function requestCollabShare() {
  sender?.({ t: 'share' });
  sender?.({ t: 'members' });
}

export function grantCollabRole(userId: string, role: string) {
  if (!userId || !role) return;
  sender?.({ t: 'grant', userId, role });
}

function readToken(): string {
  try {
    const raw =
      localStorage.getItem('access_token') || localStorage.getItem('sso_token') || localStorage.getItem('token') || '';
    return raw.replace(/^"|"$/g, '');
  } catch {
    return '';
  }
}

function wsUrl(projectId: string, sinceSeq: number): string {
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  const params = new URLSearchParams({
    projectId,
    clientId: collabSelf.value.id || 'local',
    name: collabSelf.value.name || '我'
  });
  const token = readToken();
  if (token) params.set('token', token);
  const share = readShareParam();
  if (share) params.set('share', share);
  if (sinceSeq > 0) params.set('sinceSeq', String(sinceSeq));
  return `${proto}//${location.host}/studio/collab?${params.toString()}`;
}

function readShareParam(): string {
  try {
    return new URLSearchParams(location.search).get('share') || '';
  } catch {
    return '';
  }
}

/**
 * 收下一条协作者状态。
 *
 * 20261001-chenweihua：多两个维度——
 * pageId 决定这个光标画在哪一页（世界坐标只在页内成立）；
 * hasCursor 决定画不画（join 帧只报身份，坐标是 0,0，画出来会闪在原点）。
 */
function notePeer(
  id: string,
  name: string,
  color: string,
  x: number,
  y: number,
  pageId: string,
  hasCursor: boolean,
  view?: { x: number; y: number; zoom: number; pageId: string }
) {
  if (!id || id === collabSelf.value.id) return;
  const now = Date.now();
  const prev = collabPeers.value.find(item => item.id === id);
  const next = collabPeers.value.filter(item => item.id !== id && now - item.at < 8000);
  // 同上：只报身份的消息不要覆盖已画位置
  const useNewPoint = hasCursor || !prev;
  next.push({
    id,
    name: name || prev?.name || '同事',
    color: color || prev?.color || '#4c6fff',
    x: useNewPoint ? x : prev.x,
    y: useNewPoint ? y : prev.y,
    at: now,
    view: view ?? prev?.view,
    pageId: pageId || prev?.pageId || '',
    hasCursor: hasCursor || prev?.hasCursor === true
  });
  collabPeers.value = next;
}

function noteRole(userId: string, role: string) {
  if (!userId || !role) return;
  collabMemberRoles.value = { ...collabMemberRoles.value, [userId]: role };
}

/** 重连收到快照/补发时丢掉未确认本地 op。20260920-chenweihua */
function dropPendingLocal(hadPending: boolean) {
  sentIds.clear();
  if (hadPending) showAlignNotice();
}

export function useOnlineCollab(projectId: Ref<string>) {
  const document = useDocumentStore();
  // 身份要用真实显示名，握手参数靠它，晚于协作者建连就会一直显示成占位名
  ensureSelfName();
  let socket: WebSocket | null = null;
  let closed = false;
  let retry = 0;
  let activePid = '';
  /** 待发的最新指针点与合并窗口句柄（见 PRESENCE_INTERVAL_MS） */
  let presencePending: { x: number; y: number } | null = null;
  let presenceTimer = 0;
  /** 待发的最新视角与合并窗口句柄；在一行帧里反复平移只发最新一帧 */
  let viewPending: { x: number; y: number; zoom: number; pageId: string } | null = null;
  let viewTimer = 0;

  function send(body: unknown) {
    if (socket?.readyState !== WebSocket.OPEN) return;
    socket.send(JSON.stringify(body));
  }

  /** 合并窗口到点：把窗口内最后一个指针位置发出去 */
  function flushPresence() {
    presenceTimer = 0;
    const point = presencePending;
    presencePending = null;
    if (!point) return;
    send({
      t: 'presence',
      x: point.x,
      y: point.y,
      color: collabSelf.value.color,
      pageId: document.doc?.currentPageId ?? ''
    });
  }

  /** 合并窗口到点：没有别的协作者时视角帧没人消费，直接不发 */
  function flushView() {
    viewTimer = 0;
    const point = viewPending;
    viewPending = null;
    if (!point || collabPeers.value.length === 0) return;
    send({ t: 'view', x: point.x, y: point.y, zoom: point.zoom, pageId: point.pageId, color: collabSelf.value.color });
  }

  /** 清掉在等的合并帧：断线/销毁后再发没有意义 */
  function dropPendingFrames() {
    presencePending = null;
    viewPending = null;
    if (presenceTimer) {
      window.clearTimeout(presenceTimer);
      presenceTimer = 0;
    }
    if (viewTimer) {
      window.clearTimeout(viewTimer);
      viewTimer = 0;
    }
  }

  function onMessage(raw: string) {
    let message: {
      t?: string;
      seq?: number;
      pages?: unknown;
      ops?: CollabOp[];
      op?: CollabOp;
      userId?: string;
      name?: string;
      x?: number;
      y?: number;
      zoom?: number;
      pageId?: string;
      color?: string;
      role?: string;
      token?: string;
      permission?: string;
      clientOpId?: string;
      reason?: string;
      /** flushAck 的回执：显式落库请求号与是否已持久化。20260930-chenweihua */
      requestId?: string;
      persisted?: boolean;
      members?: { userId?: string; role?: string }[];
    };
    try {
      message = JSON.parse(raw);
    } catch {
      return;
    }
    const pid = activePid;

    if (message.t === 'snapshot') {
      if (typeof message.role === 'string') setCollabRole(message.role);
      const seq = typeof message.seq === 'number' ? message.seq : 0;
      const hadPending = sentIds.size > 0;
      dropPendingLocal(hadPending);
      noteSeq(pid, seq, true);
      const pages = Array.isArray(message.pages) ? message.pages : [];
      if (pages.length > 0) {
        document.applyCollabSnapshot(pages as never);
        return;
      }
      if (seq === 0 && document.doc && document.doc.pages.length > 0) {
        send({ t: 'baseline', pages: document.doc.pages });
      }
      return;
    }

    if (message.t === 'ops' && Array.isArray(message.ops)) {
      if (typeof message.role === 'string') setCollabRole(message.role);
      const hadPending = sentIds.size > 0;
      dropPendingLocal(hadPending);
      for (const op of message.ops) {
        if (!op || typeof op !== 'object') continue;
        document.applyRemoteOp(op);
      }
      const seq = typeof message.seq === 'number' ? message.seq : 0;
      noteSeq(pid, seq, true);
      return;
    }

    if (message.t === 'share' && message.token) {
      collabShare.value = { token: message.token, permission: message.permission || 'editor' };
      return;
    }
    if (message.t === 'role' && message.role) {
      setCollabRole(message.role);
      return;
    }
    if (message.t === 'member' && message.userId && message.role) {
      noteRole(message.userId, message.role);
      return;
    }
    if (message.t === 'members' && Array.isArray(message.members)) {
      const next = { ...collabMemberRoles.value };
      for (const item of message.members) {
        if (item?.userId && item.role) next[item.userId] = item.role;
      }
      collabMemberRoles.value = next;
      return;
    }
    if (message.t === 'op' && message.op) {
      if (typeof message.seq === 'number') noteSeq(pid, message.seq);
      if (sentIds.has(message.op.clientOpId)) {
        sentIds.delete(message.op.clientOpId);
        return;
      }
      document.applyRemoteOp(message.op);
      return;
    }
    if (message.t === 'ack' && typeof message.seq === 'number') {
      noteSeq(pid, message.seq);
      if (message.clientOpId) sentIds.delete(message.clientOpId);
      return;
    }
    if (message.t === 'reject') {
      // 拒收必须回退：服务端内存页并没有这次改动，只删 sentIds 不重发就永久丢。
      // 权限不足（越权改内容）不是数据问题，交给 HTTP 也只会再被拒，不触发回退。20260929-chenweihua
      const pending = message.clientOpId ? sentIds.get(message.clientOpId) : undefined;
      if (message.clientOpId) sentIds.delete(message.clientOpId);
      if (message.reason !== 'forbidden') {
        if (pending?.pageId) {
          emitCollabReject([pending.pageId]);
        } else if (!message.clientOpId) {
          // 服务端连 op 都没解析出来（如整帧超限），定位不到单页：整批在飞的页一起回退。
          emitCollabReject([...new Set([...sentIds.values()].map(item => item.pageId).filter(Boolean))]);
        }
      }
      showAlignNotice('已与服务器对齐');
      return;
    }
    if (message.t === 'flushAck') {
      // 显式保存的回执：等到它才说明服务端真的把内容写进库了。20260930-chenweihua
      const requestId = message.requestId ?? '';
      const waiter = flushWaiters.get(requestId);
      if (!waiter) return;
      window.clearTimeout(waiter.timer);
      flushWaiters.delete(requestId);
      // persisted=false：服务端内存里根本没有这个房间，这次不算存住，交给调用方按失败提示
      if (message.persisted === false) waiter.reject(new Error('服务器未落库，请稍后重试'));
      else waiter.resolve();
      return;
    }
    if (message.t === 'leave' && message.userId) {
      collabPeers.value = collabPeers.value.filter(item => item.id !== message.userId);
      return;
    }
    if (message.t === 'view' && message.userId) {
      const zoom = typeof message.zoom === 'number' && message.zoom > 0 ? message.zoom : 1;
      const pageId = message.pageId || '';
      // 视角帧说明对方正在看这一页，但没带光标；有没有光标沿用上一次的状态
      notePeer(
        message.userId,
        message.name || '同事',
        message.color || '',
        message.x ?? 0,
        message.y ?? 0,
        pageId,
        false,
        {
          x: message.x ?? 0,
          y: message.y ?? 0,
          zoom,
          pageId
        }
      );
      followPeerView(message.userId, message.x ?? 0, message.y ?? 0, zoom, pageId);
      return;
    }
    if (message.t === 'join' && message.userId) {
      if (message.role) noteRole(message.userId, message.role);
      // 只上名单，不带坐标：对方一动就会推 presence，光标自然出现
      notePeer(message.userId, message.name || '同事', message.color || '#4c6fff', 0, 0, '', false);
      return;
    }
    if (message.t === 'presence' && message.userId) {
      notePeer(
        message.userId,
        message.name || '同事',
        message.color || '#4c6fff',
        message.x ?? 0,
        message.y ?? 0,
        message.pageId || '',
        true
      );
    }
  }

  function disconnect() {
    sender = null;
    dropPendingFrames();
    // 断线时在飞的落库请求不会再有回音，直接按失败结束，别让点保存的人干等 8 秒超时
    failPendingFlush('协作连接已断开，保存未获服务器确认');
    if (!socket) return;
    socket.onclose = null;
    socket.close();
    socket = null;
    collabConnected.value = false;
  }

  function connect(pid: string) {
    disconnect();
    collabShare.value = null;
    activePid = pid;
    if (!pid || typeof WebSocket === 'undefined') return;
    const since = readStoredSeq(pid);
    resetCollabSeq(since);
    const ws = new WebSocket(wsUrl(pid, since));
    socket = ws;
    sender = send;
    ws.onopen = () => {
      collabConnected.value = true;
      retry = 0;
    };
    ws.onmessage = event => onMessage(String(event.data));
    ws.onclose = () => {
      collabConnected.value = false;
      failPendingFlush('协作连接已断开，保存未获服务器确认');
      if (closed || projectId.value !== pid) return;
      const wait = Math.min(5000, 800 * (retry + 1));
      retry += 1;
      window.setTimeout(() => {
        if (!closed && projectId.value === pid) connect(pid);
      }, wait);
    };
  }

  bindCollabSink(op => {
    sentIds.set(op.clientOpId, { pageId: op.pageId, kind: op.kind });
    if (sentIds.size > 400) {
      const first = sentIds.keys().next().value;
      if (first) sentIds.delete(first);
    }
    send({ t: 'op', op });
  });
  bindPresenceSink((x, y) => {
    presencePending = { x, y };
    if (presenceTimer) return;
    presenceTimer = window.setTimeout(flushPresence, PRESENCE_INTERVAL_MS);
  });
  bindViewSink((x, y, zoom, pageId) => {
    viewPending = { x, y, zoom, pageId };
    if (viewTimer) return;
    viewTimer = window.setTimeout(flushView, VIEW_INTERVAL_MS);
  });

  watch(projectId, pid => connect(pid), { immediate: true });

  onScopeDispose(() => {
    closed = true;
    disconnect();
    if (noticeTimer) window.clearTimeout(noticeTimer);
    bindCollabSink(null);
    bindPresenceSink(null);
    bindViewSink(null);
  });
}
