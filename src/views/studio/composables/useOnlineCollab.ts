/**
 * 在线协作连接：操作走服务器序号，光标不进文档。
 * 20260920-chenweihua
 */

import { type Ref, onScopeDispose, ref, shallowRef, watch } from 'vue';
import { issueConnectionTicket } from '@/utils/auth/tokenStore';
import { resolveWsScheme } from '@/utils/wsScheme';
import { nextId } from '../core/id';
import {
  bindCollabClaimSink,
  bindCollabSink,
  bindPresenceSink,
  bindViewSink,
  clearCollabPageReadonly,
  isCollabPageReadonly,
  markCollabPageReadonly,
  resetCollabReadonlyPages,
  resetCollabSeq,
  setCollabRole,
  setCollabSeq
} from '../core/collab/bus';
import type { CollabOp } from '../core/collab/apply';
import { useDocumentStore } from '../stores';
import {
  collabPeers,
  collabSelf,
  ensureSelfName,
  followPeerView,
  retainServerPeers,
  upsertCollabPeer
} from './useCollabSync';

export const collabConnected = ref(false);
export const collabShare = ref<{ token: string; permission: string } | null>(null);
export const collabMemberRoles = shallowRef<Record<string, string>>({});
/** 拒收 / 对齐提示，Presence 条展示。20260920-chenweihua */
export const collabNotice = ref('');

// 「本页被他人占用」的状态与判定放在 core/collab/bus.ts，不放在这里：
// stores/document.ts 要读它来拦写入，而这个文件依赖 stores，放这里会成环。20261006-chenweihua

const SEQ_KEY = 'studio.collab.seq.';
/**
 * 在飞 op：clientOpId → 该 op 的落点。
 * 记 pageId 是为了收到 reject 时能定位到要重放的页 —— 只存 id 就没法定位页。20260929-chenweihua
 */
const sentIds = new Map<string, { pageId: string; kind: string }>();
/**
 * 「整页重放」批次产生的 clientOpId。
 * 重放本身就是对拒收的补救，如果它又被拒还继续重放就会无限拉锯，所以记一份：
 * 命中即说明重放也救不回来（服务端会打 warn 记原因），这条不再触发重放。20261001-chenweihua
 */
const replayOpIds = new Set<string>();
/** 重放去抖窗口：一次拒收常成批来（一个拖动会带出一串 node.patch），合并成一页一条整页重放 */
const REPLAY_DEBOUNCE_MS = 120;
/** 待重放的页；同一页在一次窗口里只重放一次 */
const replayPages = new Set<string>();
let replayTimer = 0;
/** 失败保护上限：正常情况这张表很小，涨到 400 说明长期在拒绝循环里，丢掉最老的避免无界增长 */
const REPLAY_ID_LIMIT = 400;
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
/**
 * baseline 播种重试节奏。20261214-chenweihua（P0-9）
 * 页壳水合是后台串行的，1 秒一查足够；上限 120 次（约 2 分钟）只为兜住「永远水合不完」
 * 的异常文档，超限后放弃播种 —— 不播种不会丢数据（服务端缺页会从库补）。
 */
const BASELINE_RETRY_MS = 1000;
const BASELINE_RETRY_LIMIT = 120;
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
const FLUSH_TIMEOUT_MS = 30000;

/**
 * 要求服务端立刻把房间内存页压实落库，等 flushAck 才算成功。
 *
 * 未连接直接失败；超时、服务端明确回 persisted=false 都抛错。
 * 调用方（useDocumentSession.saveNow）据此判定保存失败并提示用户。20260930-chenweihua
 *
 * 20261009-chenweihua：增加一次重试——服务端处理大项目 flush 可能超过 8s，
 * 超时未必是服务挂了，也可能是处理中。重试用新的 requestId，幂等安全。
 */
export function flushCollab(): Promise<void> {
  if (!sender || !collabConnected.value) {
    return Promise.reject(new Error('协作连接已断开，无法保存到服务器'));
  }

  function tryOnce(): Promise<void> {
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

  return tryOnce().catch(err => {
    // 连接已断开不再重试；其他错误（含超时）重试一次
    if (!sender || !collabConnected.value) {
      throw err;
    }
    return tryOnce();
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

/**
 * 协作握手票据缓存
 * URL 是同步拼的、票据是异步换的，所以连接前先预热，拼 URL 时直接读缓存。
 */
let collabTicket = '';
let collabTicketExpireAt = 0;

/** 换一张（或复用未过期的）协作握手票据，留 15 秒提前量续期 */
async function ensureCollabTicket() {
  if (collabTicket && Date.now() < collabTicketExpireAt - 15000) {
    return collabTicket;
  }
  const ticket = await issueConnectionTicket('studio');
  if (!ticket) {
    return '';
  }
  collabTicket = ticket;
  collabTicketExpireAt = Date.now() + 60000;
  return ticket;
}

function wsUrl(projectId: string, sinceSeq: number): string {
  const proto = resolveWsScheme();
  const params = new URLSearchParams({
    projectId,
    clientId: collabSelf.value.id || 'local',
    name: collabSelf.value.name || '我'
  });
  // 只放票据不放 access token：连接地址会进浏览历史与访问日志
  if (collabTicket) params.set('ticket', collabTicket);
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
  // 服务端对端：名单由 join/roster/leave 决定，不按活动度过期（见 upsertCollabPeer）。20261001-chenweihua
  upsertCollabPeer({ id, name, color, x, y, pageId, hasCursor, view });
}

/**
 * 把某一页的当前内容整页重放进房间（拒收回退）。
 *
 * 20261001-chenweihua：只入队不立刻发 —— 一次拒收往往成批来（拖动一个节点会带出一串 node.patch，
 * 撞上房间缺页就整批被拒），逐条重放等于把同样的整页发好几遍。120ms 内合并成「一页一条」，
 * 代价是这一小段时间房间仍是旧内容，肉眼无感。
 */
function scheduleReplay(pageId: string) {
  if (!pageId || !collabConnected.value) return;
  replayPages.add(pageId);
  if (replayTimer) return;
  replayTimer = window.setTimeout(flushReplay, REPLAY_DEBOUNCE_MS);
}

/** 批次 id 名单是定长的：超了就丢最老的，只影响「防拉锯」的判定范围，不影响正确性 */
function trimReplayIds() {
  while (replayOpIds.size > REPLAY_ID_LIMIT) {
    const oldest = replayOpIds.values().next().value;
    if (!oldest) break;
    replayOpIds.delete(oldest);
  }
}

/**
 * 会话层注入的「本机内容比房间新」钩子。
 *
 * 20261029-chenweihua（用户报障：改动不报错也不提示，但刷新后就没了；点保存恒判失败）：
 * 协作连接之前 / 断线期间的编辑进不了 op 通道（socket 未 OPEN 时 send() 直接丢帧），
 * 只在内存里，会话层因此记了一条脏账。而服务端快照一到就无条件覆盖本机内容 ——
 * 那次编辑被房间的旧内容抹掉，紧接着点保存，整页重放发上去的正是「已被抹掉的旧内容」，
 * 服务端压实落的还是旧值：看起来保存成功了，实际改动静默丢失。
 *
 * 判据为什么不能只认 dirtyPageIds（实测取证，项目 2108179180050853889）：
 *   +0ms 微移节点（dirty）→ +480ms 连接前的防抖把整页 PUT 落库（新值进 DB，dirty 当场销账）
 *   → +2414ms 快照带着房间里的旧值覆盖内存 → 点保存 → flush 要求服务端压实房间内存
 *   → DB 被旧值写回，新值彻底丢失。
 * 也就是说「已落库」不等于「房间见过」：HTTP 整页 PUT 绕开房间，房间那份内容就此滞后于 DB。
 * 所以这份判据覆盖的是「本机内容房间还没见过」，落库成功不销账，只有整页重放真正发出去才销。
 */
export interface LocalAheadHooks {
  /** 该页的本机内容是否还没被房间见过：true 时快照以本机为准，不让房间旧内容覆盖 */
  isAhead: (pageId: string) => boolean;
  /** 该页的本机内容已整页重放进房间（房间已与本机对齐），会话层据此销账 */
  onRoomSynced: (pageId: string) => void;
}

let localAhead: LocalAheadHooks | null = null;

/** 绑定/解绑钩子。传 null 表示会话销毁，恢复「快照一律覆盖」的原行为。 */
export function bindLocalAheadPages(hooks: LocalAheadHooks | null): void {
  localAhead = hooks;
}

/**
 * 从快照的 pages 里挑出「本机内容比房间新」的页 id（这些页快照落地时以本机为准，不被覆盖）。
 * 会话层未绑定钩子（预览态 / 会话销毁）时返回空集，行为退回「快照一律覆盖」。
 */
function pickLocalAheadPages(pages: unknown[]): Set<string> {
  const keep = new Set<string>();
  const judge = localAhead;
  if (!judge) return keep;
  for (const item of pages as { id?: unknown }[]) {
    if (typeof item?.id === 'string' && judge.isAhead(item.id)) keep.add(item.id);
  }
  return keep;
}

/** 整页重放一页并登记批次 op id（供 handleReject 的防拉锯判定），返回是否真的发出去了 */
function replayOnePage(pageId: string): boolean {
  const ids = useDocumentStore().replayCollabPage(pageId);
  for (const opId of ids) replayOpIds.add(opId);
  trimReplayIds();
  // 发出去了才算交出去：房间内容已与本机对齐，通知会话层销掉「比房间新」的标记。
  // 没发出去（页壳未水合 / 连接不可用）时标记必须留着，下一轮快照仍以本机为准。20261029-chenweihua
  if (ids.length > 0) localAhead?.onRoomSynced(pageId);
  return ids.length > 0;
}

/** 窗口到点：逐页整页重放，记下批次 op id 用于防循环 */
function flushReplay() {
  replayTimer = 0;
  const pages = [...replayPages];
  replayPages.clear();
  for (const pageId of pages) replayOnePage(pageId);
}

/**
 * 立刻（不等 120ms 去抖窗口）把某一页的本机内容整页重放进协作房间。
 *
 * 20261029-chenweihua：补的是「协作连接之前 / 断线期间的本机改动无人交账」这条空档。
 * 那段窗口里 send() 直接丢帧（socket 未 OPEN），改动既没进房间、也没走整页 PUT，
 * 只在会话层留下一条脏账；而协作态的 saveDirtyPages 早退不碰页内容 —— 这条账就永久悬空，
 * 显式保存每次都判「当前页面未保存到服务器」，刷新也只是重演同一场竞态。
 * 整页重放是协作态唯一的合法上行通道（房间内存是权威，没有 revision 那一层，不会撞 409）。
 *
 * 为什么必须同步发而不能借用 scheduleReplay：调用方紧接着就要发 flush 帧要求服务端压实，
 * 重放排在 flush 之后的话，压实落库的是房间里的旧内容，这次保存等于白做。
 *
 * @returns 是否发出了重放 op。页壳未水合 / 页已不存在 / 连接不可用时为 false，
 *          调用方据此保留脏账，绝不假装已交出去。
 */
export function replayPageNow(pageId: string): boolean {
  if (!pageId || !sender || !collabConnected.value) return false;
  // 排队中的同一页重放已被这次覆盖，留着只会再发一遍同样的整页
  replayPages.delete(pageId);
  return replayOnePage(pageId);
}

/**
 * 收到拒收后的回退决策：要不要整页重放、重放哪一页。
 *
 * 20261001-chenweihua：从 onMessage 抽出来，一是让消息分支保持扁平，二是这段逻辑里有
 * 「重放自身又被拒就停手」这条防循环判断，独立成函数更好读也更好改。
 */
function handleReject(clientOpId: string, reason: string | undefined) {
  const pending = clientOpId ? sentIds.get(clientOpId) : undefined;
  if (clientOpId) sentIds.delete(clientOpId);
  // 权限不足（越权改内容）不是数据问题，重放也会再被拒
  if (reason === 'forbidden') return;
  // 重放自己又被拒：服务端已按需补过页仍失败（库里也找不到 / 字段不认），再重放只会来回拉锯
  if (clientOpId && replayOpIds.delete(clientOpId)) return;
  if (pending?.pageId) {
    scheduleReplay(pending.pageId);
    return;
  }
  if (clientOpId) return;
  // 服务端连 op 都没解析出来（如整帧超限），定位不到单页：整批在飞的页一起重放
  for (const item of new Set([...sentIds.values()].map(entry => entry.pageId))) {
    if (item) scheduleReplay(item);
  }
}

/** 断线 / 重连清场：在等的重放没有意义，重放批次 id 也一并作废 */
function dropPendingReplay() {
  replayPages.clear();
  replayOpIds.clear();
  if (replayTimer) {
    window.clearTimeout(replayTimer);
    replayTimer = 0;
  }
}

function noteRole(userId: string, role: string) {
  if (!userId || !role) return;
  collabMemberRoles.value = { ...collabMemberRoles.value, [userId]: role };
}

/** 重连收到快照/补发时丢掉未确认本地 op。20260920-chenweihua */
function dropPendingLocal(hadPending: boolean) {
  sentIds.clear();
  dropPendingReplay();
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
  /** baseline 播种的重试句柄与已重试次数（页壳水合完成前不发）。20261214-chenweihua */
  let baselineTimer = 0;
  let baselineRetries = 0;

  function send(body: unknown) {
    if (socket?.readyState !== WebSocket.OPEN) return;
    socket.send(JSON.stringify(body));
  }

  /**
   * 本机页是否「全部已水合」，可以整批推给房间做播种。
   *
   * 20261214-chenweihua（P0-9）：首屏只水合首页，其余页是懒加载页壳
   * （contentReady=false / components 为空数组）。旧实现把页壳一起推给房间播种，
   * 服务端把这些页全部记脏并立刻压实，于是「打开项目什么都没干，库里整页内容被清空」。
   * 这里改成「全部就绪才发」，没就绪就等水合完成再补发。
   *
   * 为什么不发「已就绪的那部分」：服务端压实会把房间页整体写成协作快照，
   * 残缺快照会让后来加入的人按快照裁剪本机页列表，等于把没播种的页从界面上抹掉。
   */
  function pagesReadyForBaseline(): boolean {
    const pages = document.doc?.pages ?? [];
    if (pages.length === 0) return false;
    return pages.every(page => page.contentReady !== false && Array.isArray(page.components));
  }

  /**
   * 房间还没有内容（seq=0）时把本机页推上去播种；页壳没水合完就排队重试。
   *
   * 服务端对 baseline 也有同样的闸（整批拒绝未就绪页），这里是第一道：
   * 不发出去就不会有往返，也不会让服务端打告警。
   * 重试有上限：水合是后台串行完成的，正常几十秒内结束；超限只放弃播种，
   * 期间用户编辑照常走 op 通道（服务端缺页会从库补），不影响可用性。
   */
  function trySendBaseline(seq: number) {
    if (baselineTimer) {
      window.clearTimeout(baselineTimer);
      baselineTimer = 0;
    }
    if (seq !== 0) return;
    if (!pagesReadyForBaseline()) {
      if (baselineRetries >= BASELINE_RETRY_LIMIT || !collabConnected.value) return;
      baselineRetries += 1;
      baselineTimer = window.setTimeout(() => {
        baselineTimer = 0;
        trySendBaseline(seq);
      }, BASELINE_RETRY_MS);
      return;
    }
    baselineRetries = 0;
    send({ t: 'baseline', pages: document.doc?.pages ?? [] });
  }

  /** 清掉在等的播种重试：断线/销毁后再发没有意义 */
  function dropPendingBaseline() {
    baselineRetries = 0;
    if (baselineTimer) {
      window.clearTimeout(baselineTimer);
      baselineTimer = 0;
    }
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
      /** readonly 帧：本页已被他人占用，holder 是占用者显示名（可能为空串）。20261006-chenweihua */
      holder?: string;
      members?: { userId?: string; role?: string }[];
      /** 服务端下发的房间在线名单（join 时全量）。20261001-chenweihua */
      peers?: {
        userId?: string;
        name?: string;
        role?: string;
        color?: string;
        x?: number;
        y?: number;
        pageId?: string;
        hasCursor?: boolean;
        view?: { x?: number; y?: number; zoom?: number; pageId?: string };
      }[];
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
        // 快照落地前先挑出「本机内容比房间新」的页：这些页以本机为准，不让房间旧内容覆盖，
        // 并且立刻整页重放上行 —— 重放用的是 op 通道（房间内存权威、无 revision 乐观锁），
        // 既补回了那次编辑，也让房间在下一次快照之前就和这里对齐。20261029-chenweihua
        const keep = pickLocalAheadPages(pages);
        document.applyCollabSnapshot(pages as never, keep.size > 0 ? keep : undefined);
        for (const pageId of keep) scheduleReplay(pageId);
        return;
      }
      if (seq === 0 && document.doc && document.doc.pages.length > 0) {
        trySendBaseline(seq);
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
        replayOpIds.delete(message.op.clientOpId);
        return;
      }
      document.applyRemoteOp(message.op);
      return;
    }
    if (message.t === 'ack' && typeof message.seq === 'number') {
      noteSeq(pid, message.seq);
      if (message.clientOpId) {
        // 先取落点再删：删除后就没处查 pageId 了，而解除只读要用它
        const landed = sentIds.get(message.clientOpId);
        sentIds.delete(message.clientOpId);
        replayOpIds.delete(message.clientOpId);
        // 自己的 op 被受理 = 服务端判定本页可写 = 本页已是自己的持有者。
        // 这是自己这一侧的解除时机；对方断开走 unlocked 帧。20261006-chenweihua
        if (landed?.pageId) clearCollabPageReadonly(landed.pageId);
      }
      return;
    }
    if (message.t === 'unlocked') {
      // 占用者断开或易主，本页恢复可写。必须处理这一帧，否则只读页没有任何别的解除时机 ——
      // 它们自己写不了这一页，收不到 ack，会一直卡在只读直到整页刷新。20261006-chenweihua
      const pageId = typeof message.pageId === 'string' ? message.pageId : '';
      if (!pageId) return;
      // 未标记过这一页就不用动：可能是别人（而非本会话）在等这个解除
      if (!isCollabPageReadonly(pageId)) return;
      clearCollabPageReadonly(pageId);
      // readonly 时丢掉的本地改动还挂在文档上、从未进过房间。这里补一次整页重放，
      // 否则用户接着改的是「服务端没有的基线」，后续 ops 会与服务端内容整体错位。
      scheduleReplay(pageId);
      showAlignNotice('对方已结束本页编辑，协同编辑已恢复');
      return;
    }
    if (message.t === 'claimed') {
      // 抢占成功回执：这一页归我了。clearCollabPageReadonly 里顺带结算在飞标记（按钮退出「抢占中…」）。
      //
      // 为什么要补一次整页重放，而不是只放开只读：被顶掉这段时间里这一页仍可能有「已本地应用、
      // 但从未进过房间」的在飞 op（readonly 分支正是为此清掉 sentIds 的），改动还挂在文档上。
      // 而 claimed 与服务端广播的 op 同走房间串行队列，回执到达时本机内容已是
      // 「对方最终态 + 我的失落改动」，整页重放既救回失落改动、也不会覆盖对方已落地的内容。
      // 口径与 unlocked 分支一致。20261030-chenweihua
      const pageId = typeof message.pageId === 'string' ? message.pageId : '';
      if (!pageId) return;
      clearCollabPageReadonly(pageId);
      scheduleReplay(pageId);
      showAlignNotice('已接管本页编辑，对方已转为只读');
      return;
    }
    if (message.t === 'readonly') {
      // 本页有人占着，转只读。这里不能走 handleReject 的整页重放：只读用户的重放
      // 一样会被服务端拦下，那会变成无限拉锯。正确处理是丢弃在途 op 并提示用户刷新。
      const pageId = typeof message.pageId === 'string' ? message.pageId : '';
      const holder = typeof message.holder === 'string' ? message.holder : '';
      markCollabPageReadonly(pageId, holder);
      // 只清该页的在途记录：其它页的 op 仍可能正常受理，不该一起丢掉
      for (const [opId, entry] of [...sentIds.entries()]) {
        if (entry.pageId === pageId) {
          sentIds.delete(opId);
          replayOpIds.delete(opId);
        }
      }
      // 解除该页挂起的整页重放，避免占用者放开后仍把旧内容推回去
      replayPages.delete(pageId);
      // 文案要说清是「协同停用」而不是「对齐」—— 用户下一步该做的是刷新，不是等待
      showAlignNotice(holder ? `${holder} 正在编辑本页，协同编辑已停用` : '他人正在编辑本页，协同编辑已停用');
      return;
    }
    if (message.t === 'reject') {
      // 拒收必须回退：服务端内存页并没有这次改动，只删 sentIds 不重发就永久丢。
      // 20261001-chenweihua：回退改走 op 通道整页重放（见 handleReject）—— 房间内存是权威；
      // 老路（HTTP 整页 PUT）带 revision 乐观锁，协作期间的改动不回写本机 revision，
      // 于是反复 409「该页面已被其他会话修改」，用户只能刷新页面。
      handleReject(message.clientOpId ?? '', message.reason);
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
    if (message.t === 'roster' && Array.isArray(message.peers)) {
      // 服务端全量名单：先摘掉不在名单里的「服务端对端」（同机 BroadcastChannel 对端不算），
      // 再把名单里的人补上。这样对方静止不动也在线名单与画布上，不用等他下一次移动。20261001-chenweihua
      const ids = new Set<string>();
      for (const item of message.peers) {
        if (item?.userId && item.userId !== collabSelf.value.id) ids.add(item.userId);
      }
      retainServerPeers(ids);
      for (const item of message.peers) {
        if (item?.userId) {
          if (item.role) noteRole(item.userId, item.role);
          const peerView = item.view;
          const view =
            peerView &&
            typeof peerView.x === 'number' &&
            typeof peerView.y === 'number' &&
            typeof peerView.zoom === 'number'
              ? { x: peerView.x, y: peerView.y, zoom: peerView.zoom, pageId: peerView.pageId ?? '' }
              : undefined;
          notePeer(
            item.userId,
            item.name || '同事',
            item.color || '#4c6fff',
            typeof item.x === 'number' ? item.x : 0,
            typeof item.y === 'number' ? item.y : 0,
            item.pageId ?? '',
            item.hasCursor === true,
            view
          );
        }
      }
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
    dropPendingBaseline();
    // 重放要经 op 通道，连接没了就发不出去；留着只会在下次连接时用旧内容误伤房间
    dropPendingReplay();
    // 断线时在飞的落库请求不会再有回音，直接按失败结束，别让点保存的人干等 8 秒超时
    failPendingFlush('协作连接已断开，保存未获服务器确认');
    if (!socket) return;
    socket.onclose = null;
    socket.close();
    socket = null;
    collabConnected.value = false;
  }

  async function connect(pid: string) {
    disconnect();
    collabShare.value = null;
    activePid = pid;
    // 序号与占用标记都必须在任何新连接建立之前清干净，不能放到 await 之后：
    // 旧项目的 readonly 标记属于别的项目，留着会让新项目打开同名页时误判成被占；
    // 序号同理。放在 await 后虽然当前也安全（await 期间没有 WS，不可能有帧到达），
    // 但离意图隔了一次网络往返，后人在此插入逻辑就会踩坑。20261006-chenweihua
    resetCollabSeq(0);
    resetCollabReadonlyPages();
    if (!pid || typeof WebSocket === 'undefined') return;
    // 换票是异步的，URL 是同步拼的，先在这里预热
    const ticket = await ensureCollabTicket();
    // 服务端已不再接受 URL 上的 access token，没票据握手必被拒；
    // 与其等一次注定失败的连接，不如直接不连，让调用方走重试或提示。
    if (!ticket) {
      activePid = '';
      return;
    }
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
        if (!closed && projectId.value === pid) void connect(pid);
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
  /**
   * 抢占发送口：把 claim 帧交出去，并如实告诉调用方有没有真的发出去。
   *
   * 不能像 presence / view 那样借用去抖合并窗口 —— 那两个丢一帧无所谓，下一帧就是最新值；
   * 抢占是一次性动作，socket 未到 OPEN 时 send() 会静默丢帧，那样按钮会卡在「抢占中…」
   * 等一条永远不会来的回执。所以这里自己判 readyState，发不出去就回 false，让 UI 保持可再点。
   * 20261030-chenweihua
   */
  bindCollabClaimSink(pageId => {
    if (socket?.readyState !== WebSocket.OPEN) return false;
    send({ t: 'claim', pageId });
    return true;
  });

  watch(projectId, pid => void connect(pid), { immediate: true });

  onScopeDispose(() => {
    closed = true;
    disconnect();
    if (noticeTimer) window.clearTimeout(noticeTimer);
    bindCollabSink(null);
    bindPresenceSink(null);
    bindViewSink(null);
    bindCollabClaimSink(null);
  });
}
