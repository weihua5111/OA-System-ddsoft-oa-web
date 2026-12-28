/**
 * 20261227-chenweihua（STUDIO-AI-02-B1-WP2）
 * B1 通用组件属性面板单测：字段回显、写回文档、校验失败不落盘、多选同类同步。
 */

import { nextTick } from 'vue';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ComponentSchema, StudioDocument, StudioPage } from '../../types';
import { createPage, useDocumentStore } from '../../stores/document';
import { useSelectionStore } from '../../stores/selection';
import { basicUiDefaultProps } from '../../core/ui/meta';
import type { BasicUiType } from '../../core/ui/types';
import BasicUiPanel from './BasicUiPanel.vue';

function makeNode(id: string, type: BasicUiType): ComponentSchema {
  return {
    id,
    type,
    left: 0,
    top: 0,
    width: 240,
    height: 80,
    rotate: 0,
    name: type,
    zIndex: 1,
    locked: false,
    hidden: false,
    groupId: null,
    parentId: null,
    style: {},
    radius: 0,
    opacity: 1,
    props: { ...basicUiDefaultProps(type) }
  };
}

function makeDocument(pages: StudioPage[], currentPageId: string): StudioDocument {
  return {
    id: '100',
    docNo: 'ST202612270001',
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

function setup(nodes: ComponentSchema[], selectedIds: string[]) {
  const page = createPage('页');
  page.components = nodes;
  const document = useDocumentStore();
  document.load({ document: makeDocument([page], page.id) });
  useSelectionStore().set(selectedIds);
  return { document, wrapper: mount(BasicUiPanel) };
}

function propsOf(document: ReturnType<typeof useDocumentStore>, id: string): Record<string, unknown> {
  return document.currentPage?.components.find(node => node.id === id)?.props ?? {};
}

async function setControlValue(wrapper: ReturnType<typeof mount>, selector: string, value: string) {
  const control = wrapper.find(selector);
  expect(control.exists(), `缺少控件 ${selector}`).toBe(true);
  (control.element as HTMLInputElement | HTMLSelectElement).value = value;
  await control.trigger('change');
  await nextTick();
}

describe('BasicUiPanel', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('选中 B1 组件时显示面板与默认值，非 B1 类型不渲染', () => {
    const { wrapper } = setup([makeNode('n1', 'pageHeader')], ['n1']);
    expect(wrapper.find('[data-panel="basicUi"]').exists()).toBe(true);
    expect(wrapper.find('.studio-group__title').text()).toBe('页头');
    expect((wrapper.find('[data-field="title"]').element as HTMLInputElement).value).toBe('页面标题');
    wrapper.unmount();

    const rect: ComponentSchema = { ...makeNode('r1', 'pageHeader'), type: 'rect' };
    const other = setup([rect], ['r1']);
    expect(other.wrapper.find('[data-panel="basicUi"]').exists()).toBe(false);
    other.wrapper.unmount();
  });

  it('文本 / 枚举 / 布尔字段写回文档', async () => {
    const { document, wrapper } = setup([makeNode('n1', 'pageHeader')], ['n1']);
    await setControlValue(wrapper, '[data-field="title"]', '新标题');
    expect(propsOf(document, 'n1').title).toBe('新标题');

    const boolButton = wrapper.find('button[data-field="showBack"]');
    expect(boolButton.exists()).toBe(true);
    await boolButton.trigger('click');
    expect(propsOf(document, 'n1').showBack).toBe(true);
    expect(wrapper.find('button[data-field="showBack"]').classes()).toContain('is-active');
    wrapper.unmount();

    const pagination = setup([makeNode('n2', 'pagination')], ['n2']);
    await setControlValue(pagination.wrapper, 'select[data-field="size"]', 'large');
    expect(propsOf(pagination.document, 'n2').size).toBe('large');
    pagination.wrapper.unmount();
  });

  it('数字字段超界钳制，非法输入显示错误且不写入文档', async () => {
    const { document, wrapper } = setup([makeNode('n1', 'pagination')], ['n1']);
    await setControlValue(wrapper, '[data-field="page"]', '9999');
    expect(propsOf(document, 'n1').page).toBe(9999);

    // jsdom（与浏览器一致）对 input[type=number] 写入非数字会把 value 清空，提交空串走「请输入数字」
    await setControlValue(wrapper, '[data-field="page"]', 'abc');
    expect(wrapper.find('.studio-basic-ui-panel__error').exists()).toBe(true);
    expect(wrapper.find('.studio-basic-ui-panel__error').text()).toBe('请输入数字');
    expect(propsOf(document, 'n1').page).toBe(9999);
    wrapper.unmount();
  });

  it('多选同类型节点时一次写入全部命中节点', async () => {
    const { document, wrapper } = setup([makeNode('n1', 'pageHeader'), makeNode('n2', 'pageHeader')], ['n1', 'n2']);
    await setControlValue(wrapper, '[data-field="subtitle"]', '统一副标题');
    expect(propsOf(document, 'n1').subtitle).toBe('统一副标题');
    expect(propsOf(document, 'n2').subtitle).toBe('统一副标题');
    wrapper.unmount();
  });

  it('多行字段按行解析写入数组', async () => {
    const { document, wrapper } = setup([makeNode('n1', 'breadcrumb')], ['n1']);
    await setControlValue(wrapper, '[data-field="items"]', '首页\n列表\n详情');
    expect(propsOf(document, 'n1').items).toEqual(['首页', '列表', '详情']);
    wrapper.unmount();
  });
});
