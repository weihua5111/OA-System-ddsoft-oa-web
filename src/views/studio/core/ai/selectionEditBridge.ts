/**
 * 选区编辑桥接（STUDIO-FE-05）：模块级响应式单例，隔离画布入口与 AI 生成工作台。
 * 契约：
 *  - 入口调用 requestSelectionEdit({ nodeIds, hint }) 写入待消费选区并递增请求序号；
 *  - 工作台挂载或监听时调用 consumeSelectionEdit()：仅当序号尚未消费时返回一次，
 *    随后置空待消费态，防止同一请求被重复消费；
 *  - 工作台收到 preview 后调用 setPatchHighlight(受影响节点 id)；
 *    应用或撤销成功后调用 clearPatchHighlight()（或 notifySelectionEditOutcome 自动清理）；
 *  - 只保存只读节点 id 与提示文本，不读写 document/selection store，
 *    不操作生成历史，不发起任何网络请求。
 * 20261228-chenweihua STUDIO-FE-05
 */

import { computed, reactive } from 'vue';
import { normalizeSelectionNodeIds } from './selectionEditTypes';

export const SELECTION_EDIT_HINT_MAX_CHARS = 280;

export type SelectionEditOutcomeKind = 'applied' | 'rolled-back';

export interface SelectionEditRequestInput {
  nodeIds: readonly string[];
  hint?: string;
}

export interface PendingSelectionEdit {
  seq: number;
  nodeIds: string[];
  hint: string;
}

export interface PatchHighlightState {
  seq: number;
  nodeIds: string[];
  source: string;
}

export interface SelectionEditOutcome {
  seq: number;
  kind: SelectionEditOutcomeKind;
  nodeIds: string[];
}

interface SelectionEditInternalState {
  requestSeq: number;
  lastConsumedSeq: number;
  pending: PendingSelectionEdit | null;
  highlightSeq: number;
  highlight: PatchHighlightState | null;
  outcomeSeq: number;
  lastOutcome: SelectionEditOutcome | null;
  workbenchAttached: boolean;
}

const state = reactive<SelectionEditInternalState>({
  requestSeq: 0,
  lastConsumedSeq: 0,
  pending: null,
  highlightSeq: 0,
  highlight: null,
  outcomeSeq: 0,
  lastOutcome: null,
  workbenchAttached: false
});

function clonePending(value: PendingSelectionEdit): PendingSelectionEdit {
  return { seq: value.seq, nodeIds: [...value.nodeIds], hint: value.hint };
}

export const pendingSelectionEdit = computed<PendingSelectionEdit | null>(() => state.pending);

export const patchHighlight = computed<PatchHighlightState | null>(() => state.highlight);

export const lastSelectionEditOutcome = computed<SelectionEditOutcome | null>(() => state.lastOutcome);

export const selectionEditWorkbenchAttached = computed<boolean>(() => state.workbenchAttached);

/** 请求一次选区编辑：归一化节点 id（去重、≤50），空选区返回 null 且不写入 */
export function requestSelectionEdit(input: SelectionEditRequestInput | null | undefined): PendingSelectionEdit | null {
  if (!input) return null;
  const nodeIds = normalizeSelectionNodeIds(input.nodeIds);
  if (nodeIds.length === 0) return null;
  const rawHint = typeof input.hint === 'string' ? input.hint.trim() : '';
  const hint = rawHint.slice(0, SELECTION_EDIT_HINT_MAX_CHARS);
  state.requestSeq += 1;
  const request: PendingSelectionEdit = { seq: state.requestSeq, nodeIds, hint };
  state.pending = request;
  return clonePending(request);
}

/** 消费待处理选区编辑：同一序号只返回一次，重复调用返回 null */
export function consumeSelectionEdit(): PendingSelectionEdit | null {
  const pending = state.pending;
  if (!pending) return null;
  if (pending.seq <= state.lastConsumedSeq) {
    state.pending = null;
    return null;
  }
  state.lastConsumedSeq = pending.seq;
  state.pending = null;
  return clonePending(pending);
}

/** 只读查看待消费请求，不推进消费序号 */
export function peekSelectionEdit(): PendingSelectionEdit | null {
  const pending = state.pending;
  if (!pending || pending.seq <= state.lastConsumedSeq) return null;
  return clonePending(pending);
}

export function hasPendingSelectionEdit(): boolean {
  return peekSelectionEdit() !== null;
}

/** 工作台接线标记：供入口在未接线时展示清晰的激活反馈 */
export function markWorkbenchAttached(attached = true): void {
  state.workbenchAttached = attached;
}

export function isWorkbenchAttached(): boolean {
  return state.workbenchAttached;
}

/** 设置 patch 预览高亮节点：去重且 ≤50；空列表视为清除 */
export function setPatchHighlight(nodeIds: readonly string[], source = 'generation'): PatchHighlightState | null {
  const ids = normalizeSelectionNodeIds(nodeIds);
  if (ids.length === 0) {
    clearPatchHighlight();
    return null;
  }
  const label = typeof source === 'string' && source.trim() ? source.trim().slice(0, 64) : 'generation';
  state.highlightSeq += 1;
  const highlight: PatchHighlightState = { seq: state.highlightSeq, nodeIds: ids, source: label };
  state.highlight = highlight;
  return { seq: highlight.seq, nodeIds: [...highlight.nodeIds], source: highlight.source };
}

/** 清除 patch 预览高亮；返回是否存在被清除的高亮 */
export function clearPatchHighlight(): boolean {
  const had = state.highlight !== null;
  state.highlight = null;
  return had;
}

/**
 * 应用/撤销回执信号：仅记录结果并清除高亮，不触碰生成历史与文档 store。
 * 真正的写操作由工作台经 Action Mesh 执行后调用本函数。
 */
export function notifySelectionEditOutcome(
  kind: SelectionEditOutcomeKind,
  nodeIds: readonly string[] = []
): SelectionEditOutcome {
  const ids = normalizeSelectionNodeIds(nodeIds);
  state.outcomeSeq += 1;
  const outcome: SelectionEditOutcome = { seq: state.outcomeSeq, kind, nodeIds: ids };
  state.lastOutcome = outcome;
  clearPatchHighlight();
  return { seq: outcome.seq, kind: outcome.kind, nodeIds: [...outcome.nodeIds] };
}

/** 单测隔离用重置：恢复初始状态，生产代码不调用 */
export function resetSelectionEditBridge(): void {
  state.requestSeq = 0;
  state.lastConsumedSeq = 0;
  state.pending = null;
  state.highlightSeq = 0;
  state.highlight = null;
  state.outcomeSeq = 0;
  state.lastOutcome = null;
  state.workbenchAttached = false;
}
