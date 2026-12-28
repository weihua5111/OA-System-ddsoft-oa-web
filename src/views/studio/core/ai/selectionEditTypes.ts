/**
 * 选区编辑只读摘要与几何投影（STUDIO-FE-05）。
 * 职责：节点 id 归一化、选区只读摘要（数量与字符上限、truncated 标记）、
 * patch 高亮矩形与选区入口按钮坐标换算；不读写 store、不修改输入节点。
 * 20261228-chenweihua STUDIO-FE-05
 */

export const SELECTION_EDIT_MAX_NODE_IDS = 50;
export const SELECTION_SUMMARY_MAX_NODES = 20;
export const SELECTION_SUMMARY_MAX_CHARS = 2048;
export const SELECTION_SUMMARY_NAME_LIMIT = 80;
export const SELECTION_SUMMARY_TEXT_LIMIT = 80;
export const SELECTION_SUMMARY_TYPE_LIMIT = 48;
export const SELECTION_ENTRY_BUTTON_WIDTH = 112;
export const SELECTION_ENTRY_BUTTON_HEIGHT = 28;

export interface SelectionBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface SelectionSummaryNode {
  id: string;
  type: string;
  name: string;
  text?: string;
  parentId: string | null;
  childCount: number;
  bounds: SelectionBox;
}

export interface SelectionSummary {
  count: number;
  nodes: SelectionSummaryNode[];
  truncated: boolean;
  omittedNodes: number;
  charCount: number;
}

export interface SelectionViewTransform {
  x: number;
  y: number;
  zoom: number;
}

export interface SelectionViewportSize {
  width: number;
  height: number;
}

export interface PatchHighlightRect {
  id: string;
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface SelectionEntryPosition {
  left: number;
  top: number;
}

export interface SelectionEntryButtonSize {
  width: number;
  height: number;
}

const TEXT_PROP_KEYS = ['text', 'label', 'title', 'placeholder', 'content', 'value'] as const;
const BOX_COORD_LIMIT = 20000;

function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function finiteOr(value: unknown, fallback: number): number {
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function finiteOnly(value: unknown): number | null {
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) ? num : null;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function readString(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '';
}

function truncateText(value: string, limit: number): { text: string; truncated: boolean } {
  if (value.length <= limit) return { text: value, truncated: false };
  return { text: value.slice(0, limit), truncated: true };
}

/** 节点 id 归一化：去空白、去重并限制数量（默认 ≤ 50） */
export function normalizeSelectionNodeIds(input: unknown, max = SELECTION_EDIT_MAX_NODE_IDS): string[] {
  if (!Array.isArray(input)) return [];
  const limit = Number.isFinite(max) && max > 0 ? Math.floor(max) : SELECTION_EDIT_MAX_NODE_IDS;
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of input) {
    if (typeof item !== 'string') continue;
    const id = item.trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
    if (out.length >= limit) break;
  }
  return out;
}

function readNodeText(props: Record<string, unknown>): string {
  for (const key of TEXT_PROP_KEYS) {
    const text = readString(props[key]);
    if (text) return text;
  }
  return '';
}

function serializeSummary(
  count: number,
  nodes: SelectionSummaryNode[],
  truncated: boolean,
  omittedNodes: number
): string {
  return JSON.stringify({ count, nodes, truncated, omittedNodes });
}

/**
 * 选区只读摘要：仅输出白名单字段（id/type/name/text/parentId/childCount/bounds），
 * 最多 20 个节点、JSON ≤ 2048 字符；超限时截断并置 truncated 与 omittedNodes。
 * 不修改输入节点，不读取白名单之外的 props。
 */
export function buildSelectionSummary(nodes: readonly unknown[], allNodes?: readonly unknown[]): SelectionSummary {
  const list: readonly unknown[] = Array.isArray(nodes) ? nodes : [];
  const relationship: readonly unknown[] = Array.isArray(allNodes) ? allNodes : list;
  const childCounts = new Map<string, number>();
  const countedChild = new Set<string>();
  for (const raw of relationship) {
    const record = asRecord(raw);
    if (!record) continue;
    const id = readString(record.id);
    const parentId = readString(record.parentId);
    if (!id || !parentId || countedChild.has(id)) continue;
    countedChild.add(id);
    childCounts.set(parentId, (childCounts.get(parentId) ?? 0) + 1);
  }

  const seen = new Set<string>();
  const candidates: SelectionSummaryNode[] = [];
  let total = 0;
  let textTruncated = false;
  for (const raw of list) {
    const record = asRecord(raw);
    if (!record) continue;
    const id = readString(record.id);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    total += 1;
    if (candidates.length >= SELECTION_SUMMARY_MAX_NODES) continue;
    const typeRaw = readString(record.type) || 'unknown';
    const typeCut = truncateText(typeRaw, SELECTION_SUMMARY_TYPE_LIMIT);
    if (typeCut.truncated) textTruncated = true;
    const nameRaw = readString(record.name) || typeCut.text;
    const nameCut = truncateText(nameRaw, SELECTION_SUMMARY_NAME_LIMIT);
    if (nameCut.truncated) textTruncated = true;
    const props = asRecord(record.props) ?? {};
    const textRaw = readNodeText(props);
    const textCut = truncateText(textRaw, SELECTION_SUMMARY_TEXT_LIMIT);
    if (textCut.truncated) textTruncated = true;
    const parentId = readString(record.parentId);
    const entry: SelectionSummaryNode = {
      id,
      type: typeCut.text,
      name: nameCut.text,
      parentId: parentId || null,
      childCount: childCounts.get(id) ?? 0,
      bounds: {
        left: clamp(finiteOr(record.left, 0), -BOX_COORD_LIMIT, BOX_COORD_LIMIT),
        top: clamp(finiteOr(record.top, 0), -BOX_COORD_LIMIT, BOX_COORD_LIMIT),
        width: clamp(finiteOr(record.width, 0), 0, BOX_COORD_LIMIT),
        height: clamp(finiteOr(record.height, 0), 0, BOX_COORD_LIMIT)
      }
    };
    if (textCut.text) entry.text = textCut.text;
    candidates.push(entry);
  }

  let entries = candidates;
  let omittedNodes = total - entries.length;
  let truncated = textTruncated || omittedNodes > 0;
  let serialized = serializeSummary(total, entries, truncated, omittedNodes);
  while (entries.length > 0 && serialized.length > SELECTION_SUMMARY_MAX_CHARS) {
    entries = entries.slice(0, -1);
    omittedNodes = total - entries.length;
    truncated = true;
    serialized = serializeSummary(total, entries, truncated, omittedNodes);
  }
  return {
    count: total,
    nodes: entries,
    truncated,
    omittedNodes,
    charCount: serialized.length
  };
}

/** 按当前页面节点与视口变换计算 patch 高亮矩形；仅返回当前页面存在的目标 id */
export function computePatchHighlightRects(
  nodes: readonly unknown[],
  targetIds: readonly string[],
  view: SelectionViewTransform
): PatchHighlightRect[] {
  const ids = normalizeSelectionNodeIds(targetIds);
  if (ids.length === 0) return [];
  const list: readonly unknown[] = Array.isArray(nodes) ? nodes : [];
  const byId = new Map<string, Record<string, unknown>>();
  for (const raw of list) {
    const record = asRecord(raw);
    if (!record) continue;
    const id = readString(record.id);
    if (!id || byId.has(id)) continue;
    byId.set(id, record);
  }
  const viewX = finiteOr(view.x, 0);
  const viewY = finiteOr(view.y, 0);
  const rawZoom = finiteOr(view.zoom, 1);
  const zoom = rawZoom > 0 ? rawZoom : 1;
  const rects: PatchHighlightRect[] = [];
  for (const id of ids) {
    const node = byId.get(id);
    if (!node) continue;
    const left = finiteOr(node.left, 0);
    const top = finiteOr(node.top, 0);
    const width = Math.max(0, finiteOr(node.width, 0));
    const height = Math.max(0, finiteOr(node.height, 0));
    rects.push({
      id,
      left: left * zoom + viewX,
      top: top * zoom + viewY,
      width: width * zoom,
      height: height * zoom
    });
  }
  return rects;
}

/** 计算选区浮层入口按钮在视口内的像素位置；选区或视口信息不可用时返回 null */
export function computeSelectionEntryPosition(
  bounds: unknown,
  view: SelectionViewTransform,
  viewportSize: SelectionViewportSize,
  button: SelectionEntryButtonSize = {
    width: SELECTION_ENTRY_BUTTON_WIDTH,
    height: SELECTION_ENTRY_BUTTON_HEIGHT
  }
): SelectionEntryPosition | null {
  const box = asRecord(bounds);
  if (!box) return null;
  const left = finiteOnly(box.left);
  const top = finiteOnly(box.top);
  const width = finiteOnly(box.width);
  const height = finiteOnly(box.height);
  if (left === null || top === null || width === null || height === null) return null;
  if (width < 0 || height < 0) return null;
  const zoom = finiteOnly(view.zoom);
  if (zoom === null || zoom <= 0) return null;
  const viewX = finiteOnly(view.x) ?? 0;
  const viewY = finiteOnly(view.y) ?? 0;
  const viewportWidth = finiteOnly(viewportSize.width);
  const viewportHeight = finiteOnly(viewportSize.height);
  if (viewportWidth === null || viewportHeight === null || viewportWidth <= 0 || viewportHeight <= 0) return null;
  const buttonWidth = finiteOnly(button.width) ?? SELECTION_ENTRY_BUTTON_WIDTH;
  const buttonHeight = finiteOnly(button.height) ?? SELECTION_ENTRY_BUTTON_HEIGHT;
  const safeButtonWidth = buttonWidth > 0 ? buttonWidth : SELECTION_ENTRY_BUTTON_WIDTH;
  const safeButtonHeight = buttonHeight > 0 ? buttonHeight : SELECTION_ENTRY_BUTTON_HEIGHT;
  const margin = 4;
  const gap = 8;
  const screenLeft = left * zoom + viewX;
  const screenTop = top * zoom + viewY;
  const screenBottom = screenTop + height * zoom;
  const maxLeft = Math.max(margin, viewportWidth - safeButtonWidth - margin);
  const maxTop = Math.max(margin, viewportHeight - safeButtonHeight - margin);
  let candidateTop = screenTop - safeButtonHeight - gap;
  if (candidateTop < margin) {
    const below = screenBottom + gap;
    candidateTop = below + safeButtonHeight <= viewportHeight - margin ? below : screenTop;
  }
  return {
    left: Math.round(clamp(screenLeft, margin, maxLeft)),
    top: Math.round(clamp(candidateTop, margin, maxTop))
  };
}
