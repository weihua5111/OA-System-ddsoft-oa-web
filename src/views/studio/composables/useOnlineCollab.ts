/**
 * 在线协作连接：操作走服务器序号，光标不进文档。
 * 20260920-chenweihua
 */

import { type Ref, onScopeDispose, ref, shallowRef, watch } from 'vue';
import {
  bindCollabSink,
  bindPresenceSink,
  bindViewSink,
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
const sentIds = new Set<string>();
let presenceAt = 0;
let sender: ((body: unknown) => void) | null = null;
let noticeTimer = 0;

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

function notePeer(
  id: string,
  name: string,
  color: string,
  x: number,
  y: number,
  view?: { x: number; y: number; zoom: number; pageId: string }
) {
  if (!id || id === collabSelf.value.id) return;
  const now = Date.now();
  const prev = collabPeers.value.find(item => item.id === id);
  const next = collabPeers.value.filter(item => item.id !== id && now - item.at < 8000);
  next.push({
    id,
    name: name || prev?.name || '同事',
    color: color || prev?.color || '#4c6fff',
    x,
    y,
    at: now,
    view: view ?? prev?.view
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
  let socket: WebSocket | null = null;
  let closed = false;
  let retry = 0;
  let activePid = '';

  function send(body: unknown) {
    if (socket?.readyState !== WebSocket.OPEN) return;
    socket.send(JSON.stringify(body));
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
      if (message.clientOpId) sentIds.delete(message.clientOpId);
      showAlignNotice('已与服务器对齐');
      return;
    }
    if (message.t === 'leave' && message.userId) {
      collabPeers.value = collabPeers.value.filter(item => item.id !== message.userId);
      return;
    }
    if (message.t === 'view' && message.userId) {
      const zoom = typeof message.zoom === 'number' && message.zoom > 0 ? message.zoom : 1;
      const pageId = message.pageId || '';
      notePeer(message.userId, message.name || '同事', message.color || '', message.x ?? 0, message.y ?? 0, {
        x: message.x ?? 0,
        y: message.y ?? 0,
        zoom,
        pageId
      });
      followPeerView(message.userId, message.x ?? 0, message.y ?? 0, zoom, pageId);
      return;
    }
    if (message.t === 'join' && message.userId) {
      if (message.role) noteRole(message.userId, message.role);
      notePeer(message.userId, message.name || '同事', message.color || '#4c6fff', message.x ?? 0, message.y ?? 0);
      return;
    }
    if (message.t === 'presence' && message.userId) {
      notePeer(message.userId, message.name || '同事', message.color || '#4c6fff', message.x ?? 0, message.y ?? 0);
    }
  }

  function disconnect() {
    sender = null;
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
      if (closed || projectId.value !== pid) return;
      const wait = Math.min(5000, 800 * (retry + 1));
      retry += 1;
      window.setTimeout(() => {
        if (!closed && projectId.value === pid) connect(pid);
      }, wait);
    };
  }

  bindCollabSink(op => {
    sentIds.add(op.clientOpId);
    if (sentIds.size > 400) {
      const first = sentIds.values().next().value;
      if (first) sentIds.delete(first);
    }
    send({ t: 'op', op });
  });
  bindPresenceSink((x, y) => {
    const now = Date.now();
    if (now - presenceAt < 70) return;
    presenceAt = now;
    send({ t: 'presence', x, y, color: collabSelf.value.color, pageId: document.doc?.currentPageId ?? '' });
  });
  bindViewSink((x, y, zoom, pageId) => {
    send({ t: 'view', x, y, zoom, pageId, color: collabSelf.value.color });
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
