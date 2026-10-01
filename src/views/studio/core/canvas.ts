/**
 * 20260918-chenweihua
 * 画布纯函数：创建、旧文档升格为「文档→画布→页面」树（文档 17 方案 B / N1）。
 *
 * 依赖：core/id、types
 * 被依赖：documentMapper、stores/document、单测
 * 约束：升格不丢页；已有 canvases 则只补齐缺省字段，不重复包一层。
 */

import type { CanvasBackground, StudioCanvas, StudioDocument, StudioPage } from '../types';
import { nextId } from './id';

function isActiveCanvas(c: StudioCanvas): boolean {
  return c.deletedAt === null || c.deletedAt === undefined;
}

function isActivePage(p: StudioPage): boolean {
  return p.deletedAt === null || p.deletedAt === undefined;
}

/** 新建空画布（可带首页） */
export function createCanvas(
  name: string,
  size: { width: number; height: number },
  extras?: {
    background?: CanvasBackground | null;
    folderId?: string | null;
    sortOrder?: number;
    pages?: StudioPage[];
    id?: string;
    /** 非画布区域底色（本画布兜底）。20260923-chenweihua */
    workspaceBackground?: string;
  }
): StudioCanvas {
  return {
    id: extras?.id ?? nextId('cv'),
    name,
    sortOrder: extras?.sortOrder ?? 0,
    folderId: extras?.folderId ?? null,
    width: size.width,
    height: size.height,
    background: extras?.background === undefined ? null : extras.background,
    deletedAt: null,
    pages: extras?.pages ?? [],
    ...(extras?.workspaceBackground ? { workspaceBackground: extras.workspaceBackground } : {})
  };
}

/** 未软删的画布，按 sortOrder */
export function activeCanvases(canvases: StudioCanvas[]): StudioCanvas[] {
  return canvases.filter(isActiveCanvas).sort((a, b) => a.sortOrder - b.sortOrder);
}

/** 从画布树拍平页面（仅活跃画布 + 未进回收站的页） */
export function flattenPages(canvases: StudioCanvas[]): StudioPage[] {
  const out: StudioPage[] = [];
  for (const canvas of activeCanvases(canvases)) {
    for (const page of canvas.pages) {
      if (isActivePage(page)) out.push(page);
    }
  }
  return out;
}

/** 已有画布树：补 canvasId / current* / 扁平 pages */
function syncExistingCanvasTree(doc: StudioDocument): void {
  for (const canvas of doc.canvases) {
    for (const page of canvas.pages) {
      if (!page.canvasId) page.canvasId = canvas.id;
    }
  }
  doc.pages = flattenPages(doc.canvases);
  const currentAlive = doc.canvases.some(c => c.id === doc.currentCanvasId && isActiveCanvas(c));
  if (!doc.currentCanvasId || !currentAlive) {
    doc.currentCanvasId = activeCanvases(doc.canvases)[0]?.id ?? '';
  }
  if (!doc.pages.some(p => p.id === doc.currentPageId)) {
    const canvas = doc.canvases.find(c => c.id === doc.currentCanvasId);
    const live = canvas?.pages.filter(isActivePage) ?? [];
    doc.currentPageId = live[0]?.id ?? doc.pages[0]?.id ?? '';
  }
  doc.pageCount = doc.pages.length;
}

/** 无画布：用现有 pages 包一层默认画布（就地改页对象） */
function wrapPagesAsDefaultCanvas(doc: StudioDocument): void {
  const pages = doc.pages ?? [];
  const canvasId = nextId('cv');
  pages.forEach((page, index) => {
    if (!page.canvasId) page.canvasId = canvasId;
    if (page.sortOrder === undefined) page.sortOrder = index;
  });
  const canvas = createCanvas(
    '画布',
    { width: doc.width, height: doc.height },
    {
      id: canvasId,
      sortOrder: 0,
      background: null,
      pages
    }
  );
  doc.canvases = [canvas];
  doc.currentCanvasId = canvasId;
  doc.pages = pages;
  if (!doc.currentPageId || !pages.some(p => p.id === doc.currentPageId)) {
    doc.currentPageId = pages[0]?.id ?? '';
  }
  doc.pageCount = pages.length;
}

/**
 * 旧文档（仅 pages）→ 方案 B 树。
 * 已有 canvases 时：保证每页有 canvasId、补 currentCanvasId、同步扁平 pages。
 */
export function ensureDocumentCanvasTree(doc: StudioDocument): StudioDocument {
  if (!Array.isArray(doc.folders)) doc.folders = [];
  if (!Array.isArray(doc.componentDefs)) doc.componentDefs = [];
  if (!Array.isArray(doc.componentSets)) doc.componentSets = [];
  if (!Array.isArray(doc.tokenCollections)) doc.tokenCollections = [];
  if (doc.canvases && doc.canvases.length > 0) {
    syncExistingCanvasTree(doc);
    return doc;
  }
  wrapPagesAsDefaultCanvas(doc);
  return doc;
}

/** 当前画布（活跃）；找不到则 null */
export function findCanvas(doc: StudioDocument, canvasId: string): StudioCanvas | null {
  return doc.canvases.find(c => c.id === canvasId && isActiveCanvas(c)) ?? null;
}
