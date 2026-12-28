/**
 * STUDIO-FE-05：选区浮层入口组件测试（显示条件、定位、aria-label、事件与反馈）。
 * 20261228-chenweihua STUDIO-FE-05
 */
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ComponentSchema, StudioDocument, StudioPage } from '../../../types';
import { useDocumentStore, useSelectionStore, useViewportStore } from '../../../stores';
import SelectionAiEntry from '../SelectionAiEntry.vue';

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
    view: { x: 0, y: 0, zoom: 1 },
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
    makeNode('a', { left: 20, top: 40, width: 100, height: 30 }),
    makeNode('b', { left: 200, top: 100, width: 80, height: 40 })
  ]);
  useDocumentStore().load({ document: makeDocument([page]) });
  const viewport = useViewportStore();
  viewport.setSize({ width: 800, height: 600 });
  return { selection: useSelectionStore(), viewport };
}

describe('STUDIO-FE-05 SelectionAiEntry', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('选区非空且可编辑时显示入口按钮，点击派发 request', async () => {
    const { selection } = setupPage();
    selection.set(['a']);
    const wrapper = mount(SelectionAiEntry, { props: { readonly: false, feedback: '' } });
    const button = wrapper.find('[data-role="selection-ai-entry"]');
    expect(button.exists()).toBe(true);
    expect(button.attributes('aria-label')).toBe('用 AI 修改选中节点');
    expect(button.attributes('style')).toContain('left: 20px');
    expect(button.attributes('style')).toContain('top: 4px');
    expect(button.text()).toContain('用 AI 修改');
    await button.trigger('click');
    expect(wrapper.emitted('request')).toHaveLength(1);
  });

  it('多选时 aria-label 带数量；只读或空选区不显示', async () => {
    const { selection } = setupPage();
    selection.set(['a', 'b']);
    const wrapper = mount(SelectionAiEntry, { props: { readonly: false, feedback: '' } });
    expect(wrapper.find('[data-role="selection-ai-entry"]').attributes('aria-label')).toBe('用 AI 修改选中的 2 个节点');

    const readonlyWrapper = mount(SelectionAiEntry, { props: { readonly: true, feedback: '' } });
    expect(readonlyWrapper.find('[data-role="selection-ai-entry"]').exists()).toBe(false);

    selection.clear();
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[data-role="selection-ai-entry"]').exists()).toBe(false);
  });

  it('视口尺寸不可用时不显示入口按钮', () => {
    const page = makePage([makeNode('a', { left: 20, top: 40, width: 100, height: 30 })]);
    useDocumentStore().load({ document: makeDocument([page]) });
    useSelectionStore().set(['a']);
    const wrapper = mount(SelectionAiEntry, { props: { readonly: false, feedback: '' } });
    expect(wrapper.find('[data-role="selection-ai-entry"]').exists()).toBe(false);
  });

  it('展示激活反馈并派发关闭事件', async () => {
    const { selection } = setupPage();
    selection.set(['a']);
    const wrapper = mount(SelectionAiEntry, {
      props: { readonly: false, feedback: '已切换到「AI 助手」：带入选区 1 个节点' }
    });
    const feedback = wrapper.find('[data-role="selection-ai-feedback"]');
    expect(feedback.exists()).toBe(true);
    expect(feedback.attributes('role')).toBe('status');
    expect(feedback.text()).toContain('已切换到「AI 助手」');
    await wrapper.find('.selection-ai__dismiss').trigger('click');
    expect(wrapper.emitted('dismissFeedback')).toHaveLength(1);
    expect(wrapper.emitted('request')).toBeUndefined();
  });
});
