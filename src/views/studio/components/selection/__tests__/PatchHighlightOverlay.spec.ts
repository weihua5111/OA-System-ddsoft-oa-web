/**
 * STUDIO-FE-05：Patch 预览高亮层组件测试（仅高亮当前页目标、视口变换、清空无残留）。
 * 20261228-chenweihua STUDIO-FE-05
 */
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ComponentSchema, StudioDocument, StudioPage } from '../../../types';
import { clearPatchHighlight, resetSelectionEditBridge, setPatchHighlight } from '../../../core/ai/selectionEditBridge';
import { useDocumentStore } from '../../../stores';
import PatchHighlightOverlay from '../PatchHighlightOverlay.vue';

function makeNode(id: string, extra: Partial<ComponentSchema> = {}): ComponentSchema {
  return {
    id,
    type: 'rect',
    left: 0,
    top: 0,
    width: 10,
    height: 10,
    rotate: 0,
    name: id,
    zIndex: 0,
    locked: false,
    hidden: false,
    groupId: null,
    parentId: null,
    style: {},
    radius: 0,
    opacity: 1,
    props: {},
    ...extra
  };
}

function makePage(components: ComponentSchema[]): StudioPage {
  return {
    id: 'pg1',
    name: 'p',
    canvasId: 'cv1',
    sortOrder: 0,
    background: null,
    components,
    comments: [],
    view: { x: 50, y: 30, zoom: 2 },
    guides: []
  };
}

function makeDocument(pages: StudioPage[]): StudioDocument {
  return {
    id: '1',
    docNo: 'ST',
    name: 't',
    mode: 'design',
    width: 1440,
    height: 900,
    background: { type: 'solid', color: '#fff' },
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

function setupPage() {
  const page = makePage([
    makeNode('a', { left: 10, top: 20, width: 100, height: 40 }),
    makeNode('b', { left: 300, top: 100, width: 50, height: 50 })
  ]);
  useDocumentStore().load({ document: makeDocument([page]) });
}

describe('STUDIO-FE-05 PatchHighlightOverlay', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    resetSelectionEditBridge();
    setupPage();
  });

  it('仅高亮当前页面存在的目标 id，并按视口变换定位', async () => {
    setPatchHighlight(['a', 'missing']);
    const wrapper = mount(PatchHighlightOverlay);
    const overlay = wrapper.find('[data-role="patch-highlight-overlay"]');
    expect(overlay.exists()).toBe(true);
    expect(overlay.attributes('aria-hidden')).toBe('true');
    const items = wrapper.findAll('.studio-patch-highlight__item');
    expect(items).toHaveLength(1);
    expect(items[0].attributes('data-node-id')).toBe('a');
    expect(items[0].attributes('style')).toContain('left: 70px');
    expect(items[0].attributes('style')).toContain('top: 70px');
    expect(items[0].attributes('style')).toContain('width: 200px');
    expect(items[0].attributes('style')).toContain('height: 80px');
  });

  it('更新高亮目标后节点数同步，清空后无残留 DOM', async () => {
    setPatchHighlight(['a']);
    const wrapper = mount(PatchHighlightOverlay);
    expect(wrapper.findAll('.studio-patch-highlight__item')).toHaveLength(1);

    setPatchHighlight(['a', 'b']);
    await wrapper.vm.$nextTick();
    const items = wrapper.findAll('.studio-patch-highlight__item');
    expect(items).toHaveLength(2);
    expect(items[1].attributes('data-node-id')).toBe('b');

    clearPatchHighlight();
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[data-role="patch-highlight-overlay"]').exists()).toBe(false);
    expect(wrapper.findAll('.studio-patch-highlight__item')).toHaveLength(0);
  });

  it('无高亮或目标全部不在当前页时不渲染高亮层', async () => {
    const wrapper = mount(PatchHighlightOverlay);
    expect(wrapper.find('[data-role="patch-highlight-overlay"]').exists()).toBe(false);

    setPatchHighlight(['ghost']);
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[data-role="patch-highlight-overlay"]').exists()).toBe(false);
    expect(wrapper.findAll('.studio-patch-highlight__item')).toHaveLength(0);
  });
});
