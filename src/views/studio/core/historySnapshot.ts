/**
 * 20260918-chenweihua
 * 撤销历史的纯函数：深拷贝页面可编辑片段、估算字节、判定是否可合并。
 *
 * 依赖：types、core/constants
 * 被依赖：stores/history.ts、stores/document.ts
 * 约束：无 Vue / store 依赖，便于单测；快照必须与源数据脱钩，避免后续就地改写污染历史。
 */

import type { CanvasBackground, CommentPin, ComponentSchema, Guide, StudioEvent, VariableDef } from '../types';
import type { DesignBreakpoint } from '../types/breakpoints';
import type { ComponentLibrary } from '../types/component';
import { HISTORY_MERGE_WINDOW_MS } from './constants';

/** 一页上可撤销的编辑态（不含 view：缩放平移不进栈） */
export interface PageEditSnapshot {
  components: ComponentSchema[];
  background: CanvasBackground | null;
  /** 页面参考线；缺省按 [] */
  guides: Guide[];
  /** 评论钉。旧快照没有该字段时，撤销不改评论 */
  comments?: CommentPin[];
  /**
   * 页面事件。新快照必带（可空数组）；旧快照缺字段时撤销不碰。
   * 20260923-chenweihua（审计 B1）
   */
  events?: StudioEvent[];
  /**
   * 页面运行期变量。同上。20260923-chenweihua
   */
  variables?: VariableDef[];
  /**
   * 页级设计断点。新快照必带；旧快照缺字段不碰。20260923-chenweihua（P2-T34-01）
   */
  breakpoints?: DesignBreakpoint[];
  /**
   * 当前断点 id。空串表示清除；缺字段不碰。20260923-chenweihua
   */
  activeBreakpointId?: string;
}

export interface HistoryEntryInput {
  label: string;
  pageId: string;
  before: PageEditSnapshot;
  after: PageEditSnapshot;
  /** 文档级背景变更（setBackground scope=document）时才有 */
  documentBackground?: { before: CanvasBackground; after: CanvasBackground };
  /** 项目级组件库变更（创建/脱离主组件）时才有 */
  componentLibrary?: { before: ComponentLibrary; after: ComponentLibrary };
  at?: number;
}

export interface HistoryEntry extends HistoryEntryInput {
  at: number;
  bytes: number;
}

/** 深拷贝。优先 structuredClone；失败时回落 JSON（防 Proxy / 不可克隆值） */
export function cloneValue<T>(value: T): T {
  try {
    return structuredClone(value);
  } catch {
    return JSON.parse(JSON.stringify(value)) as T;
  }
}

/**
 * @param pageRuntime 传入则写入 events/variables/breakpoints（编辑器 runUndoable 必传）
 */
export function snapshotPageEdit(
  components: ComponentSchema[],
  background: CanvasBackground | null,
  guides: Guide[] = [],
  comments?: CommentPin[],
  pageRuntime?: {
    events?: StudioEvent[];
    variables?: VariableDef[];
    breakpoints?: DesignBreakpoint[];
    activeBreakpointId?: string;
  }
): PageEditSnapshot {
  const snap: PageEditSnapshot = {
    components: cloneValue(components),
    background: background === null ? null : cloneValue(background),
    guides: cloneValue(guides),
    comments: comments === undefined ? undefined : cloneValue(comments)
  };
  if (pageRuntime) {
    snap.events = cloneValue(pageRuntime.events ?? []);
    snap.variables = cloneValue(pageRuntime.variables ?? []);
    snap.breakpoints = cloneValue(pageRuntime.breakpoints ?? []);
    snap.activeBreakpointId = pageRuntime.activeBreakpointId ?? '';
  }
  return snap;
}

/**
 * UTF-16 码元估算：与 JS 字符串 length 口径一致，够用做双预算裁剪。
 *
 * 口径说明：JSON.stringify 的结果长度受键名与结构影响，不是各段长度简单相加，
 * 所以这里不做「复用已知 before 长度」的增量记账 —— 那种做法要么口径与存量
 * 不一致（裁剪行为会变），要么额外引入一个必须与 stringify 同步维护的系数常量。
 * 两者都比省下的这一次 stringify 更容易埋错。
 *
 * 真正的大头不在这里，而在 snapPage 的两次整页 structuredClone（每次编辑 2 份），
 * 那属于快照结构共享的范畴。此处保持全量计算，行为与既有完全一致。
 * 20261006-chenweihua
 */
export function estimateEntryBytes(
  entry: Pick<HistoryEntryInput, 'before' | 'after' | 'documentBackground' | 'componentLibrary'>
): number {
  const payload = {
    before: entry.before,
    after: entry.after,
    documentBackground: entry.documentBackground,
    componentLibrary: entry.componentLibrary
  };
  return JSON.stringify(payload).length * 2;
}

export function buildHistoryEntry(input: HistoryEntryInput): HistoryEntry {
  const at = input.at ?? Date.now();
  const entry: HistoryEntry = {
    label: input.label,
    pageId: input.pageId,
    before: input.before,
    after: input.after,
    documentBackground: input.documentBackground,
    componentLibrary: input.componentLibrary,
    at,
    bytes: 0
  };
  entry.bytes = estimateEntryBytes(entry);
  return entry;
}

/**
 * 栈顶与新条目是否应合并：同页、同标签、且在合并窗口内。
 * 合并时保留栈顶 before、换用新 after（连续滑条只回退到拖前）。
 */
export function canMergeEntries(
  top: HistoryEntry | undefined,
  next: Pick<HistoryEntry, 'label' | 'pageId' | 'at'> & { windowMs?: number; now?: number }
): boolean {
  if (!top) return false;
  if (top.label !== next.label || top.pageId !== next.pageId) return false;
  const now = next.now ?? next.at;
  const windowMs = next.windowMs ?? HISTORY_MERGE_WINDOW_MS;
  return now - top.at <= windowMs;
}

/** 就地合并：保留 before，更新 after / 文档背景 / 字节 / 时间 */
export function mergeIntoTop(top: HistoryEntry, next: HistoryEntry): void {
  top.after = next.after;
  top.documentBackground = next.documentBackground ?? top.documentBackground;
  top.componentLibrary = next.componentLibrary ?? top.componentLibrary;
  top.at = next.at;
  top.bytes = estimateEntryBytes(top);
}
