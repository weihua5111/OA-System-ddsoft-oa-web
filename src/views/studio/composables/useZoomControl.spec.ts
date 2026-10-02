/**
 * 20260918-chenweihua
 * useZoomControl：输入 / 滚轮 / 预设菜单 / 复位四条交互都写回 viewport。
 */

import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { createPage, useDocumentStore } from '../stores';
import { useViewportStore } from '../stores/viewport';
import type { StudioDocument, StudioPage } from '../types';
import { useZoomControl } from './useZoomControl';

function makeDocument(pages: StudioPage[]): StudioDocument {
  return {
    id: '100',
    docNo: '',
    name: '未命名',
    mode: 'design',
    width: 1440,
    height: 900,
    background: { type: 'none' },
    canvases: [],
    folders: [],
    componentDefs: [],
    componentSets: [],
    tokenCollections: [],
    currentCanvasId: '',
    pages,
    currentPageId: pages[0]?.id ?? '',
    thumbnail: '',
    starred: false,
    ownerId: null,
    pageCount: pages.length,
    componentCount: 0,
    createdAt: 0,
    updatedAt: 0
  };
}

/** viewport.apply 走 rAF，断言前先让这一帧跑完 */
async function flushViewportMark() {
  await new Promise<void>(resolve => {
    requestAnimationFrame(() => resolve());
  });
}

describe('useZoomControl', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    const document = useDocumentStore();
    const page = createPage('页面 1');
    document.load({ document: makeDocument([page]), pageRevisions: { [page.id]: 1 } });
    useViewportStore().setSize({ width: 800, height: 600 });
  });

  it('commit 后写入 viewport', async () => {
    const { draft, onFocus, onBlur, zoomPercent } = useZoomControl({ menuId: 't' });
    onFocus();
    draft.value = '150';
    onBlur();
    await flushViewportMark();
    expect(zoomPercent.value).toBe(150);
  });

  it('非法输入回填当前值', () => {
    const viewport = useViewportStore();
    viewport.setZoomPercent(100);
    const { draft, onFocus, onBlur, zoomPercent } = useZoomControl({ menuId: 't' });
    onFocus();
    draft.value = 'abc';
    onBlur();
    expect(zoomPercent.value).toBe(100);
    expect(draft.value).toBe('100');
  });

  it('runItem 应用预设并收起菜单', async () => {
    const { runItem, menuOpen, zoomPercent } = useZoomControl({ menuId: 't' });
    menuOpen.value = true;
    runItem({ id: '50', label: '50%', percent: 50 });
    await flushViewportMark();
    expect(zoomPercent.value).toBe(50);
    expect(menuOpen.value).toBe(false);
  });

  it('resetView 回到 100% 且画布居中', async () => {
    const viewport = useViewportStore();
    viewport.setZoomPercent(50);
    await flushViewportMark();
    expect(viewport.zoomPercent).toBe(50);

    const { resetView, draft } = useZoomControl({ menuId: 't' });
    resetView();
    await flushViewportMark();

    // 视口 800×600、文档 1440×900：比例回 100%，画布中心落到视口中心（400,300）
    expect(viewport.zoomPercent).toBe(100);
    expect(draft.value).toBe('100');
    expect(viewport.view.x).toBe(400 - 720);
    expect(viewport.view.y).toBe(300 - 450);
  });
});
