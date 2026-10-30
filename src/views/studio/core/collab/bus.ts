/**
 * 协作发送口。远程写入期间不回声。
 * 20260920-chenweihua
 */

import { ref } from 'vue';
import { nextId } from '../id';
import type { CollabOp } from './apply';

type Sink = (op: CollabOp) => void;
type PresenceSink = (x: number, y: number) => void;
type ViewSink = (x: number, y: number, zoom: number, pageId: string) => void;
/**
 * 抢占某页编辑权的发送口。返回「这条帧是否真的发出去了」，
 * requestCollabClaim 据此决定要不要置在飞标记（见那里的注释）。20261030-chenweihua
 */
type ClaimSink = (pageId: string) => boolean;

let sink: Sink | null = null;
let presenceSink: PresenceSink | null = null;
let viewSink: ViewSink | null = null;
let claimSink: ClaimSink | null = null;
let applying = 0;
let knownSeq = 0;

export const collabRole = ref('editor');

export function setCollabRole(role: string) {
  if (role === 'owner' || role === 'editor' || role === 'commenter' || role === 'viewer') {
    collabRole.value = role;
  }
}

export function bindCollabSink(next: Sink | null) {
  sink = next;
}

export function bindPresenceSink(next: PresenceSink | null) {
  presenceSink = next;
}

export function bindViewSink(next: ViewSink | null) {
  viewSink = next;
}

/** 绑定 / 解绑抢占发送口。传 null 表示连接已销毁，此后 requestCollabClaim 不再受理。 */
export function bindCollabClaimSink(next: ClaimSink | null) {
  claimSink = next;
}

export function setCollabSeq(seq: number, force = false) {
  if (force || seq > knownSeq) knownSeq = seq;
}

/** 换项目或重连前清零，避免沿用旧序号。20260920-chenweihua */
export function resetCollabSeq(seq = 0) {
  knownSeq = Math.max(0, seq);
}

/**
 * 被他人占用而不可写的页：pageId → 占用者显示名。
 *
 * 20261006-chenweihua：放在协作发送口而不是 composable，是因为 stores/document.ts 要读它
 * 来拦写入，而 composables/useOnlineCollab.ts 又依赖 stores —— 放 composable 会形成循环依赖。
 * bus.ts 是协作状态原有的单向汇聚点（stores 已单向依赖它），加在这里不改变依赖方向。
 *
 * 状态由 useOnlineCollab 收到服务端 readonly 帧时写入；自己写入被受理时撤销标记。
 */
export const collabReadonlyPages = ref<Record<string, string>>({});

/** 该页当前是否不可写。未占用返回 false；空页 id（尚未加载）不算占用。 */
export function isCollabPageReadonly(pageId: string | undefined | null): boolean {
  if (!pageId) return false;
  return Object.hasOwn(collabReadonlyPages.value, pageId);
}

/**
 * 抢占请求的在飞状态：pageId → true。
 *
 * 唯一用途是让横幅上的按钮在「claim 已发出、claimed / readonly 还没回来」这段时间保持禁用，
 * 免得用户连点三下往房间里塞三条抢占帧。它不是新的权限判定 —— 能不能写永远只问
 * collabReadonlyPages（那边才是服务端回执落下来的地方）。
 * 20261030-chenweihua
 */
export const collabClaimPending = ref<Record<string, boolean>>({});

/**
 * 结算某页的抢占：撤掉在飞标记。
 *
 * 收口点只有三个，都是「这次抢占已经有结果」的时刻 —— 只读标记被撤（自己拿到了页 /
 * 页被释放）、只读标记被置上（没抢到或被别人抢回去）、换项目整体重置。
 * 不放在这里就会出现「按钮永远转圈」：claim 已经落地，只是没人来收这条尾巴。
 */
function settleCollabClaim(pageId: string) {
  if (!collabClaimPending.value[pageId]) return;
  const next: Record<string, boolean> = {};
  for (const key of Object.keys(collabClaimPending.value)) {
    if (key !== pageId) next[key] = true;
  }
  collabClaimPending.value = next;
}

/**
 * 请求抢占某页编辑权。
 *
 * 已在飞 / 没有连接（claimSink 为 null）时直接返回，不排队也不重试：
 * 抢占是「用户此刻的决定」，连接恢复后横幅还在，他会再点一次，静默补发反而可能对不上他的意图。
 * 只有 sink 确认真的把帧写进 socket 才置在飞标记 —— 连接未到 OPEN 时发送口回 false，
 * 那种情况若也置上，按钮就卡死成「抢占中…」，用户既看不到进展、也没法再试。
 */
export function requestCollabClaim(pageId: string) {
  if (!pageId || !claimSink || collabClaimPending.value[pageId]) return;
  if (!claimSink(pageId)) return;
  collabClaimPending.value = { ...collabClaimPending.value, [pageId]: true };
}

/** 标记该页被占用。 */
export function markCollabPageReadonly(pageId: string, holder: string) {
  if (!pageId) return;
  // 收到「这一页归别人」就是抢占的失败回执（自己没抢到，或刚抢到又被抢回去），当场结算
  settleCollabClaim(pageId);
  collabReadonlyPages.value = { ...collabReadonlyPages.value, [pageId]: holder };
}

/**
 * 撤掉该页的只读标记。仅在自己的写入被服务端受理、或换项目时调用。
 *
 * 用过滤重建而非 delete：这里存的是 shallowRef 里的普通对象，delete 掉一个键
 * 不等于换掉引用，下游若已在此之前取过对象快照就看不到变化。整体重建是浅拷贝，
 * 引用一变，依赖它的地方必然重算。
 * 20261006-chenweihua
 */
export function clearCollabPageReadonly(pageId: string) {
  if (!pageId) return;
  // 先结算抢占，再判有没有标记：claim 成功的回执（claimed）走的也是这里，
  // 而那一刻这一页可能根本没被标过只读（抢占一张空闲页），标记不在不代表这次抢占没结果。
  settleCollabClaim(pageId);
  const current = collabReadonlyPages.value;
  if (!Object.hasOwn(current, pageId)) return;
  const next: Record<string, string> = {};
  for (const key of Object.keys(current)) {
    if (key !== pageId) next[key] = current[key]!;
  }
  collabReadonlyPages.value = next;
}

/** 换项目时清空全部占用标记，避免上一个项目的标记串到下一个。 */
export function resetCollabReadonlyPages() {
  collabReadonlyPages.value = {};
  // 在飞的抢占跟着一起清：新连接上不会再收到旧项目那条 claim 的回执，留着就是永久转圈
  collabClaimPending.value = {};
}

export function collabSeq(): number {
  return knownSeq;
}

export function isCollabApplying(): boolean {
  return applying > 0;
}

export function runCollabRemote<T>(fn: () => T): T {
  applying += 1;
  try {
    return fn();
  } finally {
    applying -= 1;
  }
}

/**
 * 发一条协作 op，返回本次的 clientOpId。
 *
 * 20261001-chenweihua：返回值是给「拒收回退」用的 —— 调用方（整页重放）要记下这批 id，
 * 万一重放本身又被拒，靠它对上号、不再反复重放，避免与服务端来回拉锯。
 * 远程写入期间 / 未连接时返回空串，表示这条 op 没有真正发出去。
 */
export function emitCollab(kind: string, pageId: string, payload: Record<string, unknown>): string {
  if (applying > 0 || !sink) return '';
  const clientOpId = nextId('op');
  sink({
    clientOpId,
    baseSeq: knownSeq,
    pageId,
    kind,
    payload
  });
  return clientOpId;
}

export function emitPresence(x: number, y: number) {
  presenceSink?.(x, y);
}

export function emitView(x: number, y: number, zoom: number, pageId: string) {
  viewSink?.(x, y, zoom, pageId);
}
