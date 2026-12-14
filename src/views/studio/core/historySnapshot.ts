/**
 * 20260918-chenweihua
 * 撤销历史的纯函数：深拷贝页面可编辑片段、估算字节、判定是否可合并。
 *
 * 依赖：types、core/constants、utils/biz/safeClone（deepToRaw）
 * 被依赖：stores/history.ts、stores/document.ts
 * 约束：快照必须与源数据脱钩，避免后续就地改写污染历史。
 *      （原「无 Vue 依赖」的约束已放宽 —— 见 cloneValue 注释：store 传入的必然是响应式代理，
 *        不剥壳就必然走 JSON 降级并丢字段。全部调用方都在 SPA 内。）
 */

import type { CanvasBackground, CommentPin, ComponentSchema, Guide, StudioEvent, VariableDef } from '../types';
import type { DesignBreakpoint } from '../types/breakpoints';
import type { ComponentLibrary } from '../types/component';
import { deepToRaw } from '../utils/biz/safeClone';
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

/**
 * 深拷贝：剥掉 Vue 响应式代理后深拷，确保快照与源数据完全脱钩。
 *
 * 2026-10-10 chenweihua：原先实现是
 * `try { structuredClone(value) } catch { JSON.parse(JSON.stringify(value)) }`。
 * 实测（见 utils/biz/safeClone.spec.ts 对照组）：
 *   store 里取出的 `state.componentDefs` 等必然是 reactive 代理，
 *   structuredClone 每次都会抛 DataCloneError → 每次都静默走 JSON 回落。
 * 而 JSON 回落有两个真实隐患：
 *   ① `undefined` 字段被丢弃 —— 历史快照会与源数据不等，撤销后字段「凭空消失」；
 *   ② 循环引用仍会抛（JSON.stringify 直接 TypeError），且抛在 catch 之外。
 * 现统一走 utils/biz/safeClone.deepToRaw：不再有静默降级路径。
 *
 * 注：`import vue` 与文件头「无 Vue 依赖」的说明有出入，但该模块的全部调用方
 * （stores/document、stores/history、composables/useHistoryActions、core/*）
 * 都在 Vue SPA 内，不存在 worker / 纯 Node 使用场景，故可接受。
 */
export function cloneValue<T>(value: T): T {
  return deepToRaw(value);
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
 * 深等比较（只覆盖普通对象 / 数组 / 原始值）。
 *
 * 用于「改后快照结构共享」：相等就复用改前那份拷贝，不等才 clone。
 * 刻意不用 JSON.stringify：① 会丢 undefined 字段（与 deepToRaw 的语义不一致）；
 * ② 要为两侧各造一个完整字符串，本身就是一次整档分配。
 */
export function isDeepEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  const aIsArray = Array.isArray(a);
  if (aIsArray !== Array.isArray(b)) return false;
  if (aIsArray) {
    const left = a as unknown[];
    const right = b as unknown[];
    if (left.length !== right.length) return false;
    for (let i = 0; i < left.length; i += 1) {
      if (!isDeepEqual(left[i], right[i])) return false;
    }
    return true;
  }
  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;
  const leftKeys = Object.keys(left);
  if (leftKeys.length !== Object.keys(right).length) return false;
  for (const key of leftKeys) {
    if (!Object.hasOwn(right, key)) return false;
    if (!isDeepEqual(left[key], right[key])) return false;
  }
  return true;
}

/** 节点数组共享：同 id 且深等的节点直接复用 prev 里那份拷贝，其余深拷 */
function shareComponents(prev: ComponentSchema[], next: ComponentSchema[]): ComponentSchema[] {
  if (prev.length === 0 || next.length === 0) return cloneValue(next);
  const prevById = new Map<string, ComponentSchema>();
  for (const node of prev) prevById.set(node.id, node);
  const out: ComponentSchema[] = Array.from({ length: next.length });
  for (let i = 0; i < next.length; i += 1) {
    const node = next[i]!;
    const old = prevById.get(node.id);
    out[i] = old !== undefined && isDeepEqual(old, node) ? old : cloneValue(node);
  }
  return out;
}

/** 小片段共享：深等则复用 prev，否则深拷 next */
function shareValue<T>(prev: T | undefined, next: T | undefined): T | undefined {
  if (prev !== undefined && next !== undefined && isDeepEqual(prev, next)) return prev;
  if (next === undefined) return undefined;
  return cloneValue(next);
}

/**
 * 「改后」快照 = 改前快照的结构共享版本（优化清单 C1）。
 *
 * 逐字段与 snapshotPageEdit 的输出等价（撤销/重做结果逐字节一致），
 * 差别只在分配量：没变的节点不再复制一份。
 * 调用方必须传**改前**那次 snapPage 的结果；applyPageEdit 应用快照时会整份深拷，
 * 所以共享出去的节点对象永远不会被就地改写。
 */
export function snapshotPageEditShared(
  before: PageEditSnapshot,
  live: {
    components: ComponentSchema[];
    background: CanvasBackground | null;
    guides: Guide[];
    comments?: CommentPin[];
    events?: StudioEvent[];
    variables?: VariableDef[];
    breakpoints?: DesignBreakpoint[];
    activeBreakpointId: string;
  }
): PageEditSnapshot {
  const background = live.background === null ? null : (shareValue(before.background, live.background) ?? null);
  const snap: PageEditSnapshot = {
    components: shareComponents(before.components, live.components),
    background,
    guides: shareValue(before.guides, live.guides) ?? []
  };
  // 与 snapshotPageEdit 同语义：undefined 表示调用方不提供评论，撤销不碰评论
  snap.comments = live.comments === undefined ? undefined : shareValue(before.comments, live.comments);
  snap.events = shareValue(before.events ?? [], live.events ?? []) ?? [];
  snap.variables = shareValue(before.variables ?? [], live.variables ?? []) ?? [];
  snap.breakpoints = shareValue(before.breakpoints ?? [], live.breakpoints ?? []) ?? [];
  snap.activeBreakpointId = live.activeBreakpointId;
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
