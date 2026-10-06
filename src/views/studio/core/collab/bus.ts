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

let sink: Sink | null = null;
let presenceSink: PresenceSink | null = null;
let viewSink: ViewSink | null = null;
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

/** 标记该页被占用。 */
export function markCollabPageReadonly(pageId: string, holder: string) {
  if (!pageId) return;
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
