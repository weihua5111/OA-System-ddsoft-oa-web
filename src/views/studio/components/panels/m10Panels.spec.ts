/**
 * M10 面板：变量模式、组件库空态、主组件检查器。
 * 20260919-chenweihua
 */

import { nextTick } from 'vue';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ComponentSchema, StudioDocument, StudioPage } from '../../types';
import { createPage, useDocumentStore } from '../../stores/document';
import { useSelectionStore } from '../../stores/selection';
import ComponentInspector from './ComponentInspector.vue';
import ComponentLibraryPanel from './ComponentLibraryPanel.vue';
import AssetsPanel from './AssetsPanel.vue';
import TokenLibraryPanel from './TokenLibraryPanel.vue';

function makeNode(id: string): ComponentSchema {
  return {
    id,
    type: 'rect',
    left: 10,
    top: 20,
    width: 40,
    height: 24,
    rotate: 0,
    name: '按钮',
    zIndex: 1,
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
    docNo: 'ST202609190001',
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

describe('M10 panels', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('变量面板切到深色', async () => {
    const page = createPage('页');
    const document = useDocumentStore();
    document.load({ document: makeDocument([page], page.id) });
    const wrapper = mount(TokenLibraryPanel);
    expect(wrapper.text()).toContain('color/accent');
    const dark = wrapper.findAll('button').find(button => button.text() === '深色');
    expect(dark).toBeTruthy();
    await dark!.trigger('click');
    expect(document.tokenMode).toBe('dark');
    wrapper.unmount();
  });

  it('组件库没有定义时给出创建提示', () => {
    const page = createPage('页');
    useDocumentStore().load({ document: makeDocument([page], page.id) });
    const wrapper = mount(ComponentLibraryPanel);
    expect(wrapper.text()).toContain('还没有组件');
    wrapper.unmount();
  });

  it('资产面板含组件/变量/样式入口', () => {
    const page = createPage('页');
    useDocumentStore().load({ document: makeDocument([page], page.id) });
    const wrapper = mount(AssetsPanel);
    expect(wrapper.text()).toContain('组件');
    expect(wrapper.text()).toContain('变量');
    expect(wrapper.text()).toContain('样式');
    expect(wrapper.find('[data-assets-search]').exists()).toBe(true);
    expect(wrapper.text()).toContain('还没有文本样式');
    wrapper.unmount();
  });

  it('选中主组件时检查器可暴露属性', async () => {
    const page = createPage('页');
    page.components = [makeNode('n1')];
    const document = useDocumentStore();
    document.load({ document: makeDocument([page], page.id) });
    expect(document.createMainComponent(['n1'])).toBe(true);
    useSelectionStore().set(['n1']);
    const wrapper = mount(ComponentInspector);
    await nextTick();
    expect(wrapper.text()).toContain('暴露');
    expect(wrapper.text()).toContain('脱离组件');
    wrapper.unmount();
  });
});
