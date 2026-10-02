/**
 * HTTP 线缆 → 业务数字归一化（文档 08 / 契约事实：数字全字符串）。
 * 从 httpStudioRepository 抽出，供契约单测直接守门。
 * 20260923-chenweihua（P2-T38-02）
 */

import type { Flag, StudioCanvasRecord, StudioFolderRecord, StudioPageRecord, StudioProjectRecord } from '../types';

/**
 * 把任意值还原成 number。
 * 后端所有数字都是字符串；转换不出有限数时用兜底，避免 NaN 流进坐标。
 */
export function toNumber(value: unknown, fallback = 0): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : fallback;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

/** 归一化项目记录的所有数字字段 */
export function normalizeProject(raw: unknown): StudioProjectRecord {
  const source = raw as StudioProjectRecord;
  return {
    ...source,
    canvasWidth: toNumber(source.canvasWidth),
    canvasHeight: toNumber(source.canvasHeight),
    revision: toNumber(source.revision),
    starred: (source.starred ?? '0') as Flag,
    status: (source.status ?? '0') as Flag,
    libraryJson: source.libraryJson ?? null
  };
}

/** 归一化页面记录的所有数字字段 */
export function normalizePage(raw: unknown): StudioPageRecord {
  const source = raw as StudioPageRecord & { canvasId?: string | number | null; deletedAt?: string | null };
  const canvasRaw = source.canvasId;
  return {
    ...source,
    id: String(source.id),
    projectId: String(source.projectId),
    canvasId: canvasRaw === undefined || canvasRaw === null || canvasRaw === '' ? null : String(canvasRaw),
    sortOrder: toNumber(source.sortOrder),
    width: toNumber(source.width),
    height: toNumber(source.height),
    revision: toNumber(source.revision),
    deletedAt: source.deletedAt ?? null
  };
}

/** 归一化画布记录 */
export function normalizeCanvas(raw: unknown): StudioCanvasRecord {
  const source = raw as StudioCanvasRecord & { folderId?: string | number | null; deletedAt?: string | null };
  const folderRaw = source.folderId;
  return {
    ...source,
    id: String(source.id),
    projectId: String(source.projectId),
    folderId: folderRaw === undefined || folderRaw === null || folderRaw === '' ? null : String(folderRaw),
    sortOrder: toNumber(source.sortOrder),
    width: toNumber(source.width),
    height: toNumber(source.height),
    revision: toNumber(source.revision),
    deletedAt: source.deletedAt ?? null
  };
}

/**
 * 归一化文件夹记录（文档 17 C9）。
 *
 * 缺名不补默认值：后端 insert 时已写 DEFAULT_NAME（"文件夹"），
 * 前端再补一份就成了第二个真相源 —— 后端改名后界面会继续显示旧默认值。
 * 20261002-chenweihua
 */
export function normalizeFolder(raw: unknown): StudioFolderRecord {
  const source = raw as StudioFolderRecord;
  return {
    ...source,
    id: String(source.id),
    projectId: String(source.projectId),
    folderName: String(source.folderName ?? ''),
    sortOrder: toNumber(source.sortOrder)
  };
}

/**
 * 批量归一化（非数组退化为空）。
 *
 * 过滤 null/undefined 元素：后端列表里出现空洞时，若交给 normalizeOne，
 * `{ ...null }` 会造出一条 id 为 "undefined" 的幽灵记录。20261002-chenweihua
 */
export function normalizeList<T>(raw: unknown, normalizeOne: (item: unknown) => T): T[] {
  return Array.isArray(raw)
    ? raw.filter(item => item !== null && item !== undefined).map(item => normalizeOne(item))
    : [];
}
