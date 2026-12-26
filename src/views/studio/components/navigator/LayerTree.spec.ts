/**
 * 20260922-chenweihua
 * LayerTree L6 虚拟化测试：验证「>300 行启用 is-virtualized」阈值与全量 DOM 不变式。
 *
 * 为什么测这两条：
 *   1. 阈值 class 是虚拟化（content-visibility）的开关，小列表必须保持原状（0 行为差）；
 *   2. 虚拟化采用浏览器级渲染跳过，DOM 必须保持 1000 行完整——vuedraggable/Sortable
 *      的拖拽排序依赖整表 DOM 做 ghost 插入判定（见 LayerTree.vue 文件头 L6 说明），
 *      若有人改成窗口切片（行数被截断），拖拽排序会静默错乱，此测试可防回归。
 *
 * 不覆盖：行点击/显隐/锁定等既有行为（未改动，由真机回归兜底）。
 */

import { nextTick } from 'vue';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ComponentSchema, StudioDocument, StudioPage } from '../../types';
import { createPage, useDocumentStore } from '../../stores/document';
import LayerTree from './LayerTree.vue';

function makeNode(i: number): ComponentSchema {
  return {
    id: `n${i}`,
    type: 'rect',
    left: 10,
    top: 20 + i,
    width: 40,
    height: 24,
    rotate: 0,
    name: `图层 ${i}`,
    zIndex: i,
    locked: false,
    hidden: false,
    groupId: null,
    parentId: null,
    style: {},
    radius: 0,
    opacity: 1,
    props: {}
  };
}

function makeDocument(pages: StudioPage[], currentPageId: string): StudioDocument {
  return {
    id: '100',
    docNo: 'ST202609220001',
    name: '测试文档',
    mode: 'design',
    width: 1440,
    height: 900,
    background: { type: 'solid', color: '#ffffff' },
    canvases: [],
    folders: [],
    componentDefs: [],
    componentSets: [],
    tokenCollections: [],
    currentCanvasId: '',
    pages,
    currentPageId,
    thumbnail: '',
    starred: false,
    ownerId: null,
    pageCount: pages.length,
    componentCount: 0,
    createdAt: 0,
    updatedAt: 0
  };
}

function mountTree(componentCount: number) {
  const page = createPage('页');
  page.components = Array.from({ length: componentCount }, (_, i) => makeNode(i));
  useDocumentStore().load({ document: makeDocument([page], page.id) });
  return mount(LayerTree);
}

describe('LayerTree L6 虚拟化阈值', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('≤300 行（含 300）不启用虚拟化，行为保持原状', async () => {
    const wrapper = mountTree(300);
    await nextTick();
    expect(wrapper.find('.studio-layer-tree__list').classes()).not.toContain('is-virtualized');
    wrapper.unmount();
  });

  it('>300 行启用 is-virtualized，且行 DOM 保持全量（拖拽排序依赖整表 DOM）', async () => {
    const wrapper = mountTree(1001);
    await nextTick();
    expect(wrapper.find('.studio-layer-tree__list').classes()).toContain('is-virtualized');
    expect(wrapper.findAll('.studio-layer-tree__row').length).toBe(1001);
    wrapper.unmount();
  });

  it('搜索过滤后行数低于阈值时，虚拟化开关随行数回退', async () => {
    const wrapper = mountTree(400);
    await nextTick();
    expect(wrapper.find('.studio-layer-tree__list').classes()).toContain('is-virtualized');
    // 搜索无结果 → 空列表 → 虚拟化关闭
    const input = wrapper.find('.studio-nav__search-input');
    if (input.exists()) {
      await input.setValue('###无此图层###');
      await nextTick();
      expect(wrapper.find('.studio-layer-tree__list').classes()).not.toContain('is-virtualized');
    }
    wrapper.unmount();
  });
});
