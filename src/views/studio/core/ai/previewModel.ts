/**
 * 沙箱预览视图模型（只读，不写 document store / 不调后端）。
 * 输入来自 SSE section / diff / draft 事件与当前文档只读节点快照；输出归一化节点、差异标记与可逐块应用区块。
 * 所有模型文本只作为纯文本输出（组件用插值渲染，不使用 HTML 注入指令），不注入 HTML/脚本/外链。
 * 20261228-chenweihua STUDIO-FE-04
 */

import type { GenerationDiffPayload, GenerationDraftPayload } from './generationTypes';

export type PreviewDiffState = 'unchanged' | 'added' | 'updated' | 'removed';

export interface PreviewNode {
  id: string;
  type: string;
  name: string;
  left: number;
  top: number;
  width: number;
  height: number;
  /** 纯文本展示内容（来自 props.text/label/... 或节点名） */
  text: string;
  diffState: PreviewDiffState;
}

export interface PreviewBlock {
  id: string;
  name: string;
  type: string;
}

export interface SandboxPreviewPage {
  key: string;
  name: string;
  width: number;
  height: number;
  nodes: PreviewNode[];
  /** 差异中「将被删除 / 已删除」的旧节点幽灵占位（只读展示） */
  removed: PreviewNode[];
}

export interface SandboxPreviewModel {
  pages: SandboxPreviewPage[];
  hasContent: boolean;
  source: 'draft' | 'section' | 'none';
  /** 可逐块应用的区块（来自 draft.preview.upserts；仅 PAGE_PATCH 支持） */
  blocks: PreviewBlock[];
  partialSupported: boolean;
  partialReason: string;
}

export interface PreviewModelInput {
  draft: GenerationDraftPayload | null;
  sectionNodes: unknown[];
  diff: GenerationDiffPayload | null;
  existingNodes: unknown[];
  existingPageId?: string;
  existingPageName?: string;
  canvasWidth?: number;
  canvasHeight?: number;
}

const DEFAULT_CANVAS_WIDTH = 1440;
const DEFAULT_CANVAS_HEIGHT = 900;
const MAX_TEXT_LENGTH = 200;

function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function finite(value: unknown, fallback: number): number {
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function plainText(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '';
}

function extractDisplayText(props: Record<string, unknown>, fallback: string): string {
  const keys = ['text', 'label', 'title', 'placeholder', 'content', 'value'];
  for (const key of keys) {
    const text = plainText(props[key]);
    if (text) return text.slice(0, MAX_TEXT_LENGTH);
  }
  return fallback.slice(0, MAX_TEXT_LENGTH);
}

function normalizeNode(raw: unknown, state: PreviewDiffState): PreviewNode | null {
  const item = asRecord(raw);
  if (!item) return null;
  const id = String(item.id ?? '').trim();
  if (!id) return null;
  const typeRaw = String(item.type ?? 'rect').trim() || 'rect';
  const type = typeRaw.slice(0, 48);
  const name = String(item.name ?? type).trim() || type;
  const props = asRecord(item.props) ?? {};
  const width = Math.max(0, Math.min(finite(item.width, 120), 20000));
  const height = Math.max(0, Math.min(finite(item.height, 32), 20000));
  const left = Math.max(-20000, Math.min(finite(item.left, 0), 20000));
  const top = Math.max(-20000, Math.min(finite(item.top, 0), 20000));
  return {
    id,
    type,
    name,
    left,
    top,
    width,
    height,
    text: extractDisplayText(props, name),
    diffState: state
  };
}

function readIdList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter(item => typeof item === 'string').map(item => String(item));
}

interface DiffSets {
  added: Set<string>;
  updated: Set<string>;
  removed: Set<string>;
}

function diffSets(diff: GenerationDiffPayload | null): DiffSets {
  return {
    added: new Set(readIdList(diff?.added)),
    updated: new Set(readIdList(diff?.updated)),
    removed: new Set(readIdList(diff?.removed))
  };
}

function previewChangeKind(preview: Record<string, unknown>, nodeId: string): PreviewDiffState | null {
  const changes = preview.changes;
  if (!Array.isArray(changes)) return null;
  for (const raw of changes) {
    const item = asRecord(raw);
    if (!item) continue;
    const rawId = String(item.nodeId ?? '').trim();
    if (!rawId) continue;
    const matched = rawId === nodeId || rawId.endsWith(`:${nodeId}`);
    if (!matched) continue;
    const kind = String(item.kind ?? '').trim();
    if (kind === 'added' || kind === 'updated' || kind === 'removed') return kind;
  }
  return null;
}

function resolveState(
  id: string,
  sets: DiffSets,
  preview: Record<string, unknown> | null,
  fallback: PreviewDiffState
): PreviewDiffState {
  if (sets.added.has(id)) return 'added';
  if (sets.updated.has(id)) return 'updated';
  if (sets.removed.has(id)) return 'removed';
  if (preview) {
    const kind = previewChangeKind(preview, id);
    if (kind) return kind;
  }
  return fallback;
}

function uniqueById(nodes: Record<string, unknown>[]): Record<string, unknown>[] {
  const seen = new Set<string>();
  const out: Record<string, unknown>[] = [];
  for (const node of nodes) {
    const id = String(node.id ?? '').trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(node);
  }
  return out;
}

function readRawNodes(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return [];
  return value.map(asRecord).filter((item): item is Record<string, unknown> => Boolean(item));
}

/** 读取 draft.preview.upserts 原始节点（供逐块应用经 studio.page.patch 写入完整节点） */
export function readPreviewUpsertNodes(preview: Record<string, unknown> | null | undefined): Record<string, unknown>[] {
  const root = asRecord(preview) ?? {};
  return uniqueById(readRawNodes(root.upserts));
}

function buildRemovedGhosts(existingNodes: Record<string, unknown>[], ids: Set<string>): PreviewNode[] {
  const ghosts: PreviewNode[] = [];
  for (const node of existingNodes) {
    const id = String(node.id ?? '').trim();
    if (!id || !ids.has(id)) continue;
    const ghost = normalizeNode(node, 'removed');
    if (ghost) ghosts.push(ghost);
  }
  return ghosts;
}

function canvasSize(value: number | undefined, fallback: number): number {
  const num = finite(value, fallback);
  return num > 0 ? num : fallback;
}

function emptyModel(source: 'none', partialReason = ''): SandboxPreviewModel {
  return {
    pages: [],
    hasContent: false,
    source,
    blocks: [],
    partialSupported: false,
    partialReason
  };
}

/**
 * 构建沙箱预览：
 * - draft.targetType=PAGE_PATCH：replace 语义用 upserts 作为新页面节点、deletes/removed 作删除幽灵；
 *   patch 语义把 upserts 合并到当前页面只读节点上并叠加删除幽灵；
 * - NEW_PAGE / NEW_PROJECT：取 preview.pages 各页节点（全部标记为新增，diff 事件可覆盖）；
 * - 草稿未到时用 section 事件节点流式预览。
 */
export function buildPreviewModel(input: PreviewModelInput): SandboxPreviewModel {
  const width = canvasSize(input.canvasWidth, DEFAULT_CANVAS_WIDTH);
  const height = canvasSize(input.canvasHeight, DEFAULT_CANVAS_HEIGHT);
  const sets = diffSets(input.diff);
  const existingRaw = readRawNodes(input.existingNodes);
  const draft = input.draft;

  if (draft) {
    const preview = asRecord(draft.preview) ?? {};
    const upsertsRaw = uniqueById(readRawNodes(preview.upserts));
    const deleteIds = new Set<string>([...readIdList(preview.deletes), ...sets.removed]);

    if (draft.targetType === 'NEW_PAGE' || draft.targetType === 'NEW_PROJECT') {
      const pagesRaw = Array.isArray(preview.pages) ? preview.pages : [];
      const pages: SandboxPreviewPage[] = [];
      pagesRaw.forEach((rawPage, index) => {
        const page = asRecord(rawPage);
        if (!page) return;
        const pageKey = String(page.key ?? `page_${index + 1}`);
        const pageName = String(page.name ?? `页面 ${index + 1}`);
        const nodesRaw = readRawNodes(page.nodes);
        if (nodesRaw.length === 0) return;
        const nodes: PreviewNode[] = [];
        for (const rawNode of nodesRaw) {
          const id = String(rawNode.id ?? '').trim();
          if (!id) continue;
          const node = normalizeNode(rawNode, resolveState(id, sets, preview, 'added'));
          if (node) nodes.push(node);
        }
        pages.push({
          key: pageKey,
          name: pageName,
          width: canvasSize(finite(page.width, width), width),
          height: canvasSize(finite(page.height, height), height),
          nodes,
          removed: []
        });
      });
      if (pages.length === 0) {
        // 容错：preview.pages 缺失时退回 section 节点（仍是只读沙箱预览）
        const fallbackNodes = uniqueById(readRawNodes(input.sectionNodes));
        if (fallbackNodes.length > 0) {
          pages.push({
            key: 'preview',
            name: '生成预览',
            width,
            height,
            nodes: fallbackNodes
              .map(raw => normalizeNode(raw, resolveState(String(raw.id ?? ''), sets, preview, 'added')))
              .filter((n): n is PreviewNode => Boolean(n)),
            removed: []
          });
        }
      }
      if (pages.length === 0) return emptyModel('none');
      return {
        pages,
        hasContent: true,
        source: 'draft',
        blocks: [],
        partialSupported: false,
        partialReason:
          '新建目标（NEW_PAGE / NEW_PROJECT）不支持逐块应用：需先整体确认应用草稿创建项目/页面，再在页面上按节点 Patch。'
      };
    }

    // PAGE_PATCH
    const pageId = String(preview.pageId ?? input.existingPageId ?? '').trim();
    const patchMode = String(preview.mode ?? 'replace').trim() === 'patch';
    const generatedRaw = upsertsRaw.length > 0 ? upsertsRaw : uniqueById(readRawNodes(input.sectionNodes));
    const generatedIds = new Set(generatedRaw.map(node => String(node.id ?? '').trim()).filter(Boolean));

    let nodes: PreviewNode[];
    const removedIds = new Set<string>(deleteIds);
    if (patchMode) {
      // 元素级补丁：在当前页面只读节点上按 id 合并 upserts，未出现的节点保持原状
      const merged = existingRaw.map(node => ({ ...node }));
      const indexById = new Map<string, number>();
      merged.forEach((node, index) => {
        const id = String(node.id ?? '').trim();
        if (id) indexById.set(id, index);
      });
      for (const raw of generatedRaw) {
        const id = String(raw.id ?? '').trim();
        if (!id) continue;
        const at = indexById.get(id);
        if (at === undefined) {
          indexById.set(id, merged.length);
          merged.push(raw);
        } else {
          merged[at] = raw;
        }
      }
      nodes = [];
      for (const raw of merged) {
        const id = String(raw.id ?? '').trim();
        if (!id || removedIds.has(id)) continue;
        const node = normalizeNode(raw, resolveState(id, sets, preview, 'unchanged'));
        if (node) nodes.push(node);
      }
    } else {
      // 整页 replace：新页面节点为 upserts；旧页面中不在新节点集合里的节点视为被删除幽灵
      for (const old of existingRaw) {
        const id = String(old.id ?? '').trim();
        if (id && !generatedIds.has(id)) removedIds.add(id);
      }
      nodes = generatedRaw
        .map(raw => {
          const id = String(raw.id ?? '').trim();
          return normalizeNode(raw, resolveState(id, sets, preview, 'unchanged'));
        })
        .filter((node): node is PreviewNode => Boolean(node));
    }

    const removed = buildRemovedGhosts(existingRaw, removedIds).filter(ghost => !generatedIds.has(ghost.id));
    const blocks: PreviewBlock[] = generatedRaw
      .map(raw => {
        const id = String(raw.id ?? '').trim();
        if (!id) return null;
        const type = String(raw.type ?? 'rect').trim() || 'rect';
        const name = String(raw.name ?? type).trim() || type;
        return { id, name, type: type.slice(0, 48) };
      })
      .filter((block): block is PreviewBlock => Boolean(block));

    if (nodes.length === 0 && removed.length === 0) return emptyModel('none');
    return {
      pages: [
        {
          key: pageId || 'current',
          name: input.existingPageName || '当前页面',
          width,
          height,
          nodes,
          removed
        }
      ],
      hasContent: true,
      source: 'draft',
      blocks,
      partialSupported: blocks.length > 0,
      partialReason: blocks.length > 0 ? '' : '草稿预览缺少可应用的区块节点（preview.upserts 为空），无法逐块应用。'
    };
  }

  // 草稿未到达：使用 section 事件节点做流式沙箱预览
  const streamNodes = uniqueById(readRawNodes(input.sectionNodes));
  if (streamNodes.length > 0) {
    const nodes = streamNodes
      .map(raw => {
        const id = String(raw.id ?? '').trim();
        if (!id) return null;
        return normalizeNode(raw, resolveState(id, sets, null, 'unchanged'));
      })
      .filter((node): node is PreviewNode => Boolean(node));
    const removed = buildRemovedGhosts(existingRaw, new Set(sets.removed));
    return {
      pages: [
        {
          key: 'stream',
          name: input.existingPageName || '生成预览',
          width,
          height,
          nodes,
          removed
        }
      ],
      hasContent: nodes.length > 0 || removed.length > 0,
      source: 'section',
      blocks: [],
      partialSupported: false,
      partialReason: '尚未收到草稿（draft 事件），暂不能逐块应用。'
    };
  }

  return emptyModel('none');
}
