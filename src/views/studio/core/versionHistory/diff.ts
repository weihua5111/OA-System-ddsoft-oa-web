/**
 * 版本结构 diff：当前页树 vs 历史切片（12.23）。
 * 按 id 对齐，只比结构化字段；O(页 + 节点)，不深拷贝。
 * 20260923-chenweihua
 * 依赖：persist.PageVersionSlice、types ComponentSchema
 * 被依赖：VersionPanel、diff.spec
 */

import type { ComponentSchema, StudioPage } from '../../types';
import type { PageVersionSlice } from './persist';

/** 单条差异；面板按 kind 上色。20260923-chenweihua */
export type VersionDiffKind =
  | 'page-added'
  | 'page-removed'
  | 'node-added'
  | 'node-removed'
  | 'node-changed'
  | 'page-background';

export interface VersionDiffItem {
  kind: VersionDiffKind;
  pageId: string;
  /** 展示用；页删时仍尽量带名 */
  pageName: string;
  nodeId?: string;
  nodeName?: string;
  /** 节点变更字段摘要，如「位置」「样式」 */
  changes?: readonly string[];
}

export interface VersionDiffSummary {
  items: VersionDiffItem[];
  counts: {
    pagesAdded: number;
    pagesRemoved: number;
    nodesAdded: number;
    nodesRemoved: number;
    nodesChanged: number;
    /** 画板背景变更页数，不计入 nodesChanged。20260923-chenweihua */
    backgroundsChanged: number;
  };
  /** 真实差异条数（含被封顶截掉的）。20260923-chenweihua */
  totalItems: number;
  /** items.length < totalItems 时为 true */
  truncated: boolean;
}

/** 列表展示上限，避免万级节点卡死面板。20260923-chenweihua */
export const VERSION_DIFF_LIST_CAP = 80;

function emptyCounts(): VersionDiffSummary['counts'] {
  return {
    pagesAdded: 0,
    pagesRemoved: 0,
    nodesAdded: 0,
    nodesRemoved: 0,
    nodesChanged: 0,
    backgroundsChanged: 0
  };
}

/** 几何/层级标量：任一变就算「位置」或「尺寸」「层级」等。20260923-chenweihua */
function collectNodeChanges(before: ComponentSchema, after: ComponentSchema): string[] {
  const changes: string[] = [];
  if (
    before.left !== after.left ||
    before.top !== after.top ||
    before.rotate !== after.rotate
  ) {
    changes.push('位置');
  }
  if (before.width !== after.width || before.height !== after.height) {
    changes.push('尺寸');
  }
  if (before.name !== after.name) changes.push('名称');
  if (before.type !== after.type) changes.push('类型');
  if (
    before.zIndex !== after.zIndex ||
    before.parentId !== after.parentId ||
    before.groupId !== after.groupId
  ) {
    changes.push('层级');
  }
  if (before.locked !== after.locked || before.hidden !== after.hidden) {
    changes.push('状态');
  }
  if (before.radius !== after.radius || before.opacity !== after.opacity) {
    changes.push('外观');
  }
  // style / props：结构化 JSON 比；同引用或同串则跳过。20260923-chenweihua
  if (stableJson(before.style) !== stableJson(after.style)) changes.push('样式');
  if (stableJson(before.props) !== stableJson(after.props)) changes.push('属性');
  return changes;
}

/** 稳定序列化：键排序，避免插入序误报。失败则标脏强制差异。20260923-chenweihua */
function stableJson(value: unknown): string {
  try {
    return JSON.stringify(value, sortedReplacer);
  } catch {
    return '\u0000';
  }
}

function sortedReplacer(_key: string, value: unknown): unknown {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record).sort();
  const next: Record<string, unknown> = {};
  for (const key of keys) next[key] = record[key];
  return next;
}

/**
 * 对比「当前文档页」与「历史切片」。
 * base = 历史（旧），current = 现在（新）：added = 现在有历史无。
 * 20260923-chenweihua
 */
export function diffVersionSlices(
  currentPages: readonly StudioPage[],
  baseSlices: readonly PageVersionSlice[]
): VersionDiffSummary {
  const counts = emptyCounts();
  const items: VersionDiffItem[] = [];
  let totalItems = 0;
  const push = (item: VersionDiffItem) => {
    totalItems += 1;
    if (items.length < VERSION_DIFF_LIST_CAP) items.push(item);
  };

  const baseById = new Map(baseSlices.map(slice => [slice.id, slice]));
  const currentById = new Map(currentPages.map(page => [page.id, page]));

  for (const page of currentPages) {
    if (!baseById.has(page.id)) {
      counts.pagesAdded += 1;
      push({
        kind: 'page-added',
        pageId: page.id,
        pageName: page.name?.trim() || page.id
      });
    }
  }

  for (const slice of baseSlices) {
    if (!currentById.has(slice.id)) {
      counts.pagesRemoved += 1;
      push({
        kind: 'page-removed',
        pageId: slice.id,
        pageName: slice.id
      });
    }
  }

  for (const page of currentPages) {
    const base = baseById.get(page.id);
    if (!base) continue;
    const pageName = page.name?.trim() || page.id;
    const beforeNodes = new Map(base.components.map(node => [node.id, node]));
    const afterNodes = new Map(page.components.map(node => [node.id, node]));

    for (const node of page.components) {
      if (!beforeNodes.has(node.id)) {
        counts.nodesAdded += 1;
        push({
          kind: 'node-added',
          pageId: page.id,
          pageName,
          nodeId: node.id,
          nodeName: node.name || node.type
        });
      }
    }

    for (const node of base.components) {
      if (!afterNodes.has(node.id)) {
        counts.nodesRemoved += 1;
        push({
          kind: 'node-removed',
          pageId: page.id,
          pageName,
          nodeId: node.id,
          nodeName: node.name || node.type
        });
      }
    }

    for (const node of page.components) {
      const prev = beforeNodes.get(node.id);
      if (!prev) continue;
      const changes = collectNodeChanges(prev, node);
      if (changes.length === 0) continue;
      counts.nodesChanged += 1;
      push({
        kind: 'node-changed',
        pageId: page.id,
        pageName,
        nodeId: node.id,
        nodeName: node.name || node.type,
        changes
      });
    }

    if (stableJson(base.background) !== stableJson(page.background ?? null)) {
      counts.backgroundsChanged += 1;
      push({
        kind: 'page-background',
        pageId: page.id,
        pageName,
        changes: ['背景']
      });
    }
  }

  return {
    items,
    counts,
    totalItems,
    truncated: totalItems > items.length
  };
}

/**
 * 当前页上可高亮的节点 id（增/改）；已删节点不存在，跳过。
 * 20260923-chenweihua
 */
export function diffHighlightNodeIds(
  summary: VersionDiffSummary,
  currentPageId: string
): string[] {
  const ids: string[] = [];
  const seen = new Set<string>();
  for (const item of summary.items) {
    if (item.pageId !== currentPageId) continue;
    if (item.kind !== 'node-added' && item.kind !== 'node-changed') continue;
    const id = item.nodeId;
    if (!id || seen.has(id)) continue;
    seen.add(id);
    ids.push(id);
  }
  return ids;
}

/** 面板一行文案。20260923-chenweihua */
export function formatDiffItem(item: VersionDiffItem): string {
  switch (item.kind) {
    case 'page-added':
      return `+ 页面「${item.pageName}」`;
    case 'page-removed':
      return `− 页面「${item.pageName}」`;
    case 'node-added':
      return `+ [${item.pageName}] ${item.nodeName ?? item.nodeId}`;
    case 'node-removed':
      return `− [${item.pageName}] ${item.nodeName ?? item.nodeId}`;
    case 'node-changed':
      return `~ [${item.pageName}] ${item.nodeName ?? item.nodeId}（${(item.changes ?? []).join('、')}）`;
    case 'page-background':
      return `~ [${item.pageName}] 画板背景`;
    default:
      return '';
  }
}

/** 汇总一行；无差异时返回「与当前相同」。20260923-chenweihua */
export function formatDiffCounts(counts: VersionDiffSummary['counts']): string {
  const {
    pagesAdded,
    pagesRemoved,
    nodesAdded,
    nodesRemoved,
    nodesChanged,
    backgroundsChanged
  } = counts;
  const total =
    pagesAdded + pagesRemoved + nodesAdded + nodesRemoved + nodesChanged + backgroundsChanged;
  if (total === 0) return '与当前相同';
  const parts: string[] = [];
  if (pagesAdded) parts.push(`+${pagesAdded} 页`);
  if (pagesRemoved) parts.push(`−${pagesRemoved} 页`);
  if (nodesAdded) parts.push(`+${nodesAdded} 层`);
  if (nodesRemoved) parts.push(`−${nodesRemoved} 层`);
  if (nodesChanged) parts.push(`~${nodesChanged} 改`);
  if (backgroundsChanged) parts.push(`~${backgroundsChanged} 背景`);
  return parts.join(' · ');
}
