/**
 * 在线协作操作：字段级后写，不传整页。
 * 20260920-chenweihua / 20260921 cells 收成矩形，坏数据不算一次修改
 */

import type { CommentPin, ComponentSchema, StudioPage } from '../../types';
import { normalizeCells } from '../table/cells';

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
  'layoutOrder'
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

function patchNode(node: ComponentSchema, fields: Record<string, unknown>): boolean {
  let changed = false;
  for (const [key, value] of Object.entries(fields)) {
    if (key === 'cells') {
      if (adoptCells(node, value)) changed = true;
      continue;
    }
    if (key === 'style' || key === 'props' || key === 'autoLayout' || key === 'constraints') {
      const prev = asRecord(node[key]) ?? {};
      const next = asRecord(value);
      if (!next) continue;
      (node as unknown as Record<string, unknown>)[key] = { ...prev, ...next };
      changed = true;
      continue;
    }
    if (!TOP_FIELDS.has(key)) continue;
    (node as unknown as Record<string, unknown>)[key] = value;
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
