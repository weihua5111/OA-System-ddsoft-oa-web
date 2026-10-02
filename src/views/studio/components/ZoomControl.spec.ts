/**
 * ZoomControl：恢复视图按钮的挂载与点击行为（组件级）。
 *
 * 逻辑层已由 useZoomControl.spec 覆盖，这里锁的是「按钮真的挂上去了」：
 * 顶栏与底栏同壳，漏挂任一边都会让同一个控件在两处行为不一致。
 * 20261002-chenweihua
 */

import { nextTick } from 'vue';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPage, useDocumentStore } from '../stores';
import { useViewportStore } from '../stores/viewport';
import type { StudioDocument, StudioPage } from '../types';
import ZoomControl from './ZoomControl.vue';

vi.mock('@floating-ui/dom', () => ({
  computePosition: vi.fn(async () => ({ x: 10, y: 20, placement: 'top-end', strategy: 'fixed', middlewareData: {} })),
  autoUpdate: vi.fn(() => () => undefined),
  offset: vi.fn(() => ({})),
  flip: vi.fn(() => ({})),
  shift: vi.fn(() => ({}))
}));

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

describe('ZoomControl', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    const documentStore = useDocumentStore();
    const page = createPage('页面 1');
    documentStore.load({ document: makeDocument([page]), pageRevisions: { [page.id]: 1 } });
    useViewportStore().setSize({ width: 800, height: 600 });
  });

  afterEach(() => {
    globalThis.document.body.innerHTML = '';
  });

  it('底栏与顶栏都挂恢复按钮', () => {
    const status = mount(ZoomControl, { props: { variant: 'statusbar' } });
    expect(status.find('.studio-zoom-control__reset-btn').exists()).toBe(true);
    status.unmount();

    const top = mount(ZoomControl, { props: { variant: 'topbar' } });
    expect(top.find('.studio-zoom-control__reset-btn').exists()).toBe(true);
    top.unmount();
  });

  it('点按钮回到 100% 且画布居中', async () => {
    const viewport = useViewportStore();
    viewport.setZoomPercent(50);
    await flushViewportMark();
    expect(viewport.zoomPercent).toBe(50);

    const wrapper = mount(ZoomControl, { props: { variant: 'statusbar' } });
    await wrapper.get('.studio-zoom-control__reset-btn').trigger('click');
    await flushViewportMark();

    // 视口 800×600、文档 1440×900：比例回 100%，画布中心落到视口中心（400,300）
    expect(viewport.zoomPercent).toBe(100);
    expect(viewport.view.x).toBe(400 - 720);
    expect(viewport.view.y).toBe(300 - 450);
    wrapper.unmount();
  });

  it('双击输入框与按钮同一动作', async () => {
    const viewport = useViewportStore();
    viewport.setZoomPercent(50);
    await flushViewportMark();

    const wrapper = mount(ZoomControl, { props: { variant: 'topbar' } });
    await wrapper.get('.studio-zoom-control__input').trigger('dblclick');
    await nextTick();
    await flushViewportMark();

    expect(viewport.zoomPercent).toBe(100);
    expect(viewport.view.x).toBe(400 - 720);
    expect((wrapper.get('.studio-zoom-control__input').element as HTMLInputElement).value).toBe('100');
    wrapper.unmount();
  });
});
