/**
 * IM 多 Tab Leader Election
 *
 * 同一浏览器仅 Leader Tab 持有实时连接，Follower 通过 BroadcastChannel 接收转发消息。
 * 选举：localStorage 租约 + 心跳；Leader 关闭/崩溃后其他 Tab 抢租约。
 *
 * 关键页可选自连：`localStorage.setItem('imForceSelfConnect','1')` 时本 Tab 忽略 Follower 断连，
 * 自行建连（与 Leader 可能双连，仅用于调试/关键页）。
 */
import { getOrCreateImTabInstanceId } from '@/utils/websocket';

const CHANNEL_NAME = 'fe-im-tab-v1';
const LEADER_KEY = 'fe-im-tab-leader';
const HEARTBEAT_MS = 2000;
const LEADER_TTL_MS = 6000;
const FORCE_SELF_CONNECT_KEY = 'imForceSelfConnect';

type LeaderRecord = {
  instanceId: string;
  ts: number;
};

type ChannelMsg =
  | { type: 'leader-announce'; instanceId: string; ts: number }
  | { type: 'leader-bye'; instanceId: string }
  | { type: 'im-relay'; payload: unknown }
  | { type: 'who-is-leader' };

export type ImTabLeadershipHandlers = {
  onBecomeLeader: () => void;
  onBecomeFollower: () => void;
  /** Follower 收到 Leader 转发的实时消息 */
  onRelayMessage?: (payload: unknown) => void;
};

export type ImTabLeadershipStats = {
  started: boolean;
  isLeader: boolean;
  selfId: string;
  leaderId: string | null;
  leaderAgeMs: number | null;
  forceSelfConnect: boolean;
  becomeLeaderCount: number;
  becomeFollowerCount: number;
  lastRoleChangeAt: number | null;
  lastRole: 'leader' | 'follower' | null;
};

let channel: BroadcastChannel | null = null;
let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
let electTimer: ReturnType<typeof setTimeout> | null = null;
let started = false;
let isLeader = false;
let handlers: ImTabLeadershipHandlers | null = null;
const selfId = () => getOrCreateImTabInstanceId();

let becomeLeaderCount = 0;
let becomeFollowerCount = 0;
let lastRoleChangeAt: number | null = null;
let lastRole: 'leader' | 'follower' | null = null;

const IM_LEADER_DEBUG = import.meta.env.DEV && localStorage.getItem('imLeaderDebug') === '1';

function leaderLog(...args: any[]) {
  if (IM_LEADER_DEBUG) console.log('[IM Leader]', ...args);
}

/** 关键页/调试：强制本 Tab 自建实时连接（即使为 Follower） */
export function isImForceSelfConnect(): boolean {
  try {
    return localStorage.getItem(FORCE_SELF_CONNECT_KEY) === '1';
  } catch {
    return false;
  }
}

function readLeader(): LeaderRecord | null {
  try {
    const raw = localStorage.getItem(LEADER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LeaderRecord;
    if (!parsed?.instanceId || !parsed?.ts) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeLeader(record: LeaderRecord) {
  try {
    localStorage.setItem(LEADER_KEY, JSON.stringify(record));
  } catch {
    // ignore quota / private mode
  }
}

function clearLeaderIfMine() {
  const cur = readLeader();
  if (cur?.instanceId === selfId()) {
    try {
      localStorage.removeItem(LEADER_KEY);
    } catch {
      // ignore
    }
  }
}

function leaderAlive(record: LeaderRecord | null): boolean {
  if (!record) return false;
  return Date.now() - record.ts < LEADER_TTL_MS;
}

function post(msg: ChannelMsg) {
  try {
    channel?.postMessage(msg);
  } catch {
    // ignore
  }
}

function becomeLeader() {
  if (isLeader) {
    writeLeader({ instanceId: selfId(), ts: Date.now() });
    return;
  }
  isLeader = true;
  becomeLeaderCount += 1;
  lastRoleChangeAt = Date.now();
  lastRole = 'leader';
  writeLeader({ instanceId: selfId(), ts: Date.now() });
  post({ type: 'leader-announce', instanceId: selfId(), ts: Date.now() });
  leaderLog('becomeLeader', { selfId: selfId(), count: becomeLeaderCount });
  handlers?.onBecomeLeader();
}

function becomeFollower() {
  // 20261016-修复：原先这里有 `if (!isLeader) return;`，而新标签页首次选举时 isLeader 本来
  // 就是 false，于是 becomeFollower() 直接空转 —— onBecomeFollower 永远不会被调用，
  // 「本 Tab 降为 Follower、释放实时连接」这条路径等于没接上。
  // 降级本身必须幂等（避免反复广播），但不能因为「本来就不是 Leader」而跳过通知，
  // 否则上层无从得知本 Tab 已被降级。
  if (!isLeader) {
    if (lastRole === 'follower') return; // 已处于 Follower，幂等返回
    becomeFollowerCount += 1;
    lastRoleChangeAt = Date.now();
    lastRole = 'follower';
    leaderLog('becomeFollower', { selfId: selfId(), count: becomeFollowerCount, from: 'initial' });
    handlers?.onBecomeFollower();
    return;
  }
  isLeader = false;
  becomeFollowerCount += 1;
  lastRoleChangeAt = Date.now();
  lastRole = 'follower';
  leaderLog('becomeFollower', { selfId: selfId(), count: becomeFollowerCount });
  handlers?.onBecomeFollower();
}

function tryElect() {
  const cur = readLeader();
  if (leaderAlive(cur)) {
    if (cur!.instanceId === selfId()) {
      becomeLeader();
    } else {
      becomeFollower();
    }
    return;
  }
  writeLeader({ instanceId: selfId(), ts: Date.now() });
  if (electTimer) clearTimeout(electTimer);
  electTimer = setTimeout(
    () => {
      const again = readLeader();
      if (again?.instanceId === selfId()) {
        becomeLeader();
      } else {
        becomeFollower();
      }
    },
    80 + Math.floor(Math.random() * 120)
  );
}

function onChannelMessage(ev: MessageEvent) {
  const data = ev.data as ChannelMsg;
  if (!data || typeof data !== 'object') return;

  if (data.type === 'who-is-leader') {
    if (isLeader) {
      post({ type: 'leader-announce', instanceId: selfId(), ts: Date.now() });
    }
    return;
  }

  if (data.type === 'leader-announce') {
    if (data.instanceId !== selfId()) {
      writeLeader({ instanceId: data.instanceId, ts: data.ts || Date.now() });
      becomeFollower();
    }
    return;
  }

  if (data.type === 'leader-bye') {
    if (data.instanceId !== selfId()) {
      tryElect();
    }
    return;
  }

  if (data.type === 'im-relay') {
    if (!isLeader) {
      handlers?.onRelayMessage?.(data.payload);
    }
  }
}

function onStorage(ev: StorageEvent) {
  if (ev.key !== LEADER_KEY) return;
  tryElect();
}

/**
 * 启动多 Tab 领导权（幂等）。返回是否当前为 Leader（启动瞬间可能尚未确认）。
 */
export function startImTabLeadership(h: ImTabLeadershipHandlers): boolean {
  handlers = h;
  if (started) {
    tryElect();
    return isLeader;
  }
  started = true;

  if (typeof BroadcastChannel !== 'undefined') {
    channel = new BroadcastChannel(CHANNEL_NAME);
    channel.onmessage = onChannelMessage;
  }

  window.addEventListener('storage', onStorage);
  window.addEventListener('beforeunload', stopImTabLeadership);

  heartbeatTimer = setInterval(() => {
    if (isLeader) {
      writeLeader({ instanceId: selfId(), ts: Date.now() });
      post({ type: 'leader-announce', instanceId: selfId(), ts: Date.now() });
    } else {
      tryElect();
    }
  }, HEARTBEAT_MS);

  post({ type: 'who-is-leader' });
  tryElect();
  return isLeader;
}

export function stopImTabLeadership() {
  if (isLeader) {
    post({ type: 'leader-bye', instanceId: selfId() });
    clearLeaderIfMine();
  }
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
  if (electTimer) {
    clearTimeout(electTimer);
    electTimer = null;
  }
  window.removeEventListener('storage', onStorage);
  window.removeEventListener('beforeunload', stopImTabLeadership);
  try {
    channel?.close();
  } catch {
    // ignore
  }
  channel = null;
  started = false;
  isLeader = false;
  handlers = null;
}

export function isImTabLeader(): boolean {
  return isLeader;
}

/**
 * 本 Tab 是否处于 Follower 且 Leader 心跳仍在有效期内。
 *
 * 用于让 Follower 标签页如实上报「实时通道可用」：Follower 虽不自建 WS，
 * 但会经 BroadcastChannel 收到 Leader 转发的实时消息，对用户而言就是「已连上」。
 */
export function hasLiveLeader(): boolean {
  return started && !isLeader && leaderAlive(readLeader());
}

export function isImTabLeadershipStarted(): boolean {
  return started;
}

/** 可观测：领导权状态快照（监控面板 / getConnectionStats） */
export function getImTabLeadershipStats(): ImTabLeadershipStats {
  const cur = readLeader();
  const now = Date.now();
  return {
    started,
    isLeader,
    selfId: selfId(),
    leaderId: cur?.instanceId || null,
    leaderAgeMs: cur ? Math.max(0, now - cur.ts) : null,
    forceSelfConnect: isImForceSelfConnect(),
    becomeLeaderCount,
    becomeFollowerCount,
    lastRoleChangeAt,
    lastRole
  };
}

/** Leader 向其它 Tab 转发实时消息 */
export function relayImMessageToFollowers(payload: unknown) {
  if (!isLeader) return;
  post({ type: 'im-relay', payload });
}
