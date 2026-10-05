/**
 * 在线协作操作：字段级后写，不传整页。
 * 20260920-chenweihua / 20260921 cells 收成矩形，坏数据不算一次修改
 */

import type { CommentPin, ComponentSchema, StudioPage } from '../../types';
import { normalizeCells } from '../table/cells';
import { rematchOrphanFrameBreakpoints } from '../designBreakpoints';
import { normalizePagePreview } from '../previewSettings';

export interface CollabOp {
  clientOpId: string;
  baseSeq: number;
  pageId: string;
  kind: string;
  payload: Record<string, unknown>;
}

export type ApplyOutcome =
  | { type: 'mutated' }
  | { type: 'add-page'; page: StudioPage }
  | { type: 'remove-page'; id: string }
  | { type: 'noop' }
  | { type: 'reject' };

const TOP_FIELDS = new Set([
  'left',
  'top',
  'width',
  'height',
  'rotate',
  'name',
  'zIndex',
  'locked',
  'hidden',
  'opacity',
  'radius',
  'groupId',
  'parentId',
  'sizeH',
  'sizeV',
  'absolute',
  'layoutOrder',
  'aspectLock',
  // 蒙版标记：emitLive 会发这个键，服务端 TOP_FIELDS 必须同步认识，否则整条 node.patch 被拒。20260929-chenweihua
  'isMask'
]);

/**
 * 子对象字段：远端只给改动的那几个键，本地要按对象合并，不能整块盖掉。
 * 与服务端 CollabApplier.MERGE_FIELDS 一一对应，改名/改成员必须两边同时改。20260929-chenweihua
 */
const MERGE_FIELDS = new Set(['style', 'props', 'autoLayout', 'constraints', 'baselineGrid']);

/**
 * 数组/整对象字段：整块替换；值给 null 表示「清掉这个字段」。
 * 与 Java 侧 REPLACE_FIELDS 对齐 —— 少认一个键，对端的删除就落不到本机。
 * 20260929-chenweihua
 */
const REPLACE_FIELDS = new Set([
  'overrides',
  'events',
  'bindings',
  'condition',
  'repeat',
  'layoutGrids',
  // 元素超链接：整值替换、null 即删字段，与 events 同口径。20261005-chenweihua
  'link'
]);

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function findPage(pages: readonly StudioPage[], pageId: string): StudioPage | null {
  return pages.find(page => page.id === pageId) ?? null;
}

/** 格子先收成矩形字符串矩阵再挂上，避免和线上报文共用同一数组。 */
function adoptCells(node: ComponentSchema, value: unknown): boolean {
  if (!Array.isArray(value)) return false;
  const next = normalizeCells(value);
  if (JSON.stringify(node.cells ?? null) === JSON.stringify(next)) return false;
  node.cells = next;
  return true;
}

/** 节点进文档前把表格格子收成矩形。没有 cells 数组则不动。 */
function sealNodeCells(node: ComponentSchema) {
  if (!Array.isArray(node.cells)) return;
  node.cells = normalizeCells(node.cells);
}

function sealComponentCells(components: readonly ComponentSchema[]) {
  for (const node of components) sealNodeCells(node);
}

/** 对端用 null 表示「删掉这个字段」（undefined 在 JSON 里传不过去）。 */
function isCleared(value: unknown): boolean {
  return value === null || value === undefined;
}

/** 删节点字段；本来就没有则返回 false —— 没有净变化就不该算一次修改。 */
function removeNodeField(target: Record<string, unknown>, key: string): boolean {
  if (!(key in target)) return false;
  Reflect.deleteProperty(target, key);
  return true;
}

/**
 * 把远端字段写进节点。
 * 未知键直接忽略（不 reject）：本机只是回放对端的已存结果，服务端才是字段真源；
 * 新版本对端多发了本机还不认识的字段时间线也不会因此断掉。20260929-chenweihua
 */
function patchNode(node: ComponentSchema, fields: Record<string, unknown>): boolean {
  let changed = false;
  const target = node as unknown as Record<string, unknown>;
  for (const [key, value] of Object.entries(fields)) {
    if (key === 'cells') {
      if (adoptCells(node, value)) changed = true;
      continue;
    }
    if (MERGE_FIELDS.has(key)) {
      const next = asRecord(value);
      if (!next) continue;
      target[key] = { ...(asRecord(target[key]) ?? {}), ...next };
      changed = true;
      continue;
    }
    if (REPLACE_FIELDS.has(key)) {
      if (isCleared(value)) {
        if (removeNodeField(target, key)) changed = true;
      } else {
        target[key] = value;
        changed = true;
      }
      continue;
    }
    // 响应式组标记：整对象替换（非 merge）。20260923-chenweihua
    if (key === 'responsive') {
      if (value == null) {
        delete node.responsive;
      } else {
        const next = asRecord(value);
        if (!next || typeof next.groupId !== 'string' || typeof next.breakpointId !== 'string') continue;
        node.responsive = { groupId: next.groupId, breakpointId: next.breakpointId };
      }
      changed = true;
      continue;
    }
    if (key === 'layoutGrids') {
      // 只认数组：非数组当成对端的脏值，宁可不写也不要把渲染喂坏
      if (isCleared(value)) {
        if (removeNodeField(target, key)) changed = true;
      } else if (Array.isArray(value)) {
        target.layoutGrids = value.map(item => (item && typeof item === 'object' ? { ...(item as object) } : item));
        changed = true;
      }
      continue;
    }
    if (!TOP_FIELDS.has(key)) continue;
    target[key] = value;
    changed = true;
  }
  return changed;
}

/** 把一条远程操作写进页数组。调用方负责 markStruct 与增删页挂树。 */
export function applyCollabOp(pages: StudioPage[], op: CollabOp): ApplyOutcome {
  const payload = op.payload ?? {};
  if (op.kind === 'page.delete') {
    const id = typeof payload.id === 'string' ? payload.id : '';
    if (!id || !findPage(pages, id)) return { type: 'noop' };
    return { type: 'remove-page', id };
  }
  if (op.kind === 'page.upsert') {
    const raw = asRecord(payload.page);
    if (!raw || typeof raw.id !== 'string') return { type: 'reject' };
    if (findPage(pages, raw.id)) return { type: 'noop' };
    const page = raw as unknown as StudioPage;
    page.components = page.components ?? [];
    page.comments = page.comments ?? [];
    page.guides = page.guides ?? [];
    sealComponentCells(page.components);
    return { type: 'add-page', page };
  }
  const page = findPage(pages, op.pageId);
  if (!page && op.kind !== 'page.upsert') return { type: 'reject' };
  if (!page) return { type: 'reject' };

  if (op.kind === 'page.patch') {
    const fields = asRecord(payload.fields);
    if (!fields) return { type: 'reject' };
    if (typeof fields.name === 'string' && fields.name) page.name = fields.name;
    if ('background' in fields) page.background = (fields.background as StudioPage['background']) ?? null;
    if (Array.isArray(fields.guides)) page.guides = fields.guides as StudioPage['guides'];
    if (Array.isArray(fields.components)) {
      page.components = fields.components as ComponentSchema[];
      sealComponentCells(page.components);
    }
    if (Array.isArray(fields.comments)) page.comments = fields.comments as CommentPin[];
    // 非画布底色：有键则写入/清除（与 setWorkspaceBackground page 对齐）。20260923-chenweihua
    if ('workspaceBackground' in fields) {
      const color = fields.workspaceBackground;
      if (typeof color === 'string' && color.trim()) page.workspaceBackground = color.trim();
      else delete page.workspaceBackground;
    }
    // 设计断点。20260923-chenweihua（P2-T34-01）
    if ('breakpoints' in fields) {
      if (Array.isArray(fields.breakpoints) && fields.breakpoints.length > 0) {
        page.breakpoints = fields.breakpoints as StudioPage['breakpoints'];
      } else {
        delete page.breakpoints;
      }
      // 与本地 setPageBreakpoints 对齐：孤儿画板重匹配。20260923-chenweihua
      rematchOrphanFrameBreakpoints(page.components, page.breakpoints ?? []);
    }
    if ('activeBreakpointId' in fields) {
      const id = fields.activeBreakpointId;
      if (typeof id === 'string' && id.trim()) page.activeBreakpointId = id.trim();
      else delete page.activeBreakpointId;
    }
    // 页级事件 / 变量：空数组或 null 都当「没有该字段」，与服务端 putArrayOrRemove 同口径。
    // 这两份数据的真源是独立表，这里只负责把对端内存视图对齐。20260929-chenweihua
    if ('events' in fields) {
      if (Array.isArray(fields.events) && fields.events.length > 0) page.events = fields.events as StudioPage['events'];
      else delete page.events;
    }
    if ('variables' in fields) {
      if (Array.isArray(fields.variables) && fields.variables.length > 0) {
        page.variables = fields.variables as StudioPage['variables'];
      } else {
        delete page.variables;
      }
    }
    // 页级预览排版：坏数据按「没有」处理，别让半截对象进渲染。20260929-chenweihua
    if ('preview' in fields) {
      const preview = normalizePagePreview(fields.preview);
      if (preview) page.preview = preview;
      else delete page.preview;
    }
    return { type: 'mutated' };
  }
  if (op.kind === 'node.delete') {
    const ids = Array.isArray(payload.ids) ? payload.ids.filter(id => typeof id === 'string') : [];
    if (ids.length === 0) return { type: 'noop' };
    const set = new Set(ids);
    const next = page.components.filter(node => !set.has(node.id));
    if (next.length === page.components.length) return { type: 'noop' };
    page.components = next;
    return { type: 'mutated' };
  }
  if (op.kind === 'node.upsert') {
    const node = asRecord(payload.node) as ComponentSchema | null;
    if (!node || typeof node.id !== 'string') return { type: 'reject' };
    if (page.components.some(item => item.id === node.id)) return { type: 'noop' };
    sealNodeCells(node);
    page.components.push(node);
    return { type: 'mutated' };
  }
  if (op.kind === 'node.patch') {
    const id = typeof payload.id === 'string' ? payload.id : '';
    const fields = asRecord(payload.fields);
    const node = page.components.find(item => item.id === id);
    if (!node || !fields) return { type: 'reject' };
    if (!patchNode(node, fields)) return { type: 'noop' };
    return { type: 'mutated' };
  }
  if (op.kind === 'comment.delete') {
    const id = typeof payload.id === 'string' ? payload.id : '';
    const next = (page.comments ?? []).filter(pin => pin.id !== id && pin.parentId !== id);
    if (next.length === (page.comments ?? []).length) return { type: 'noop' };
    page.comments = next;
    return { type: 'mutated' };
  }
  if (op.kind === 'comment.upsert') {
    const pin = asRecord(payload.pin) as CommentPin | null;
    if (!pin || typeof pin.id !== 'string') return { type: 'reject' };
    if (!page.comments) page.comments = [];
    const index = page.comments.findIndex(item => item.id === pin.id);
    if (index >= 0) page.comments[index] = pin;
    else page.comments.push(pin);
    return { type: 'mutated' };
  }
  return { type: 'reject' };
}
