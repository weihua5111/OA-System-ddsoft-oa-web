/**
 * 20261227-chenweihua（STUDIO-AI-02-B2-WP3）
 * B2 缺件属性面板单测：13 类字段渲染、回显、写回文档、校验失败不落盘、多选同类同步。
 */

import { nextTick } from 'vue';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ComponentSchema, StudioDocument, StudioPage } from '../../types';
import { createPage, useDocumentStore } from '../../stores/document';
import { useSelectionStore } from '../../stores/selection';
import { b2UiDefaultProps } from '../../core/ui/meta';
import { b2PanelFields } from '../../core/ui/panelSchema';
import { type B2UiType, B2_UI_LABELS, B2_UI_TYPES } from '../../core/ui/types';
import B2UiPanel from './B2UiPanel.vue';

function makeNode(id: string, type: B2UiType): ComponentSchema {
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
    props: { ...b2UiDefaultProps(type) }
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
  return { document, wrapper: mount(B2UiPanel) };
}

function propsOf(document: ReturnType<typeof useDocumentStore>, id: string): Record<string, unknown> {
  return document.currentPage?.components.find(node => node.id === id)?.props ?? {};
}

async function setControlValue(wrapper: ReturnType<typeof mount>, selector: string, value: string) {
  const control = wrapper.find(selector);
  expect(control.exists(), `缺少控件 ${selector}`).toBe(true);
  (control.element as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement).value = value;
  await control.trigger('change');
  await nextTick();
}

describe('B2UiPanel', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('选中 B2 组件时显示面板与默认值，非 B2 类型不渲染', () => {
    const { wrapper } = setup([makeNode('n1', 'qrcode')], ['n1']);
    expect(wrapper.find('[data-panel="b2Ui"]').exists()).toBe(true);
    expect(wrapper.find('.studio-group__title').text()).toBe('二维码');
    expect((wrapper.find('[data-field="value"]').element as HTMLInputElement).value).toBe('https://example.com/studio');
    wrapper.unmount();

    const rect: ComponentSchema = { ...makeNode('r1', 'qrcode'), type: 'rect' };
    const other = setup([rect], ['r1']);
    expect(other.wrapper.find('[data-panel="b2Ui"]').exists()).toBe(false);
    other.wrapper.unmount();

    const basic: ComponentSchema = { ...makeNode('b1', 'qrcode'), type: 'pageHeader' };
    const mixed = setup([basic], ['b1']);
    expect(mixed.wrapper.find('[data-panel="b2Ui"]').exists()).toBe(false);
    mixed.wrapper.unmount();
  });

  it('13 类均有字段渲染，标题与字段数量与 panelSchema 对齐', () => {
    for (const type of B2_UI_TYPES) {
      const { wrapper } = setup([makeNode('n1', type)], ['n1']);
      expect(wrapper.find('[data-panel="b2Ui"]').exists(), `${type} 未渲染面板`).toBe(true);
      expect(wrapper.find('.studio-group__title').text()).toBe(B2_UI_LABELS[type]);
      const fields = b2PanelFields(type);
      expect(wrapper.findAll('[data-field]')).toHaveLength(fields.length);
      for (const field of fields) {
        expect(wrapper.find(`[data-field="${field.key}"]`).exists(), `${type}.${field.key} 未渲染控件`).toBe(true);
      }
      wrapper.unmount();
    }
  });

  it('文本 / 枚举 / 布尔 / 多行 / 数字字段写回文档', async () => {
    // popselect：文本 + 枚举 + 布尔
    const pop = setup([makeNode('n1', 'popselect')], ['n1']);
    await setControlValue(pop.wrapper, '[data-field="triggerText"]', '全部状态');
    expect(propsOf(pop.document, 'n1').triggerText).toBe('全部状态');

    await setControlValue(pop.wrapper, 'select[data-field="placement"]', 'top');
    expect(propsOf(pop.document, 'n1').placement).toBe('top');

    const disabledButton = pop.wrapper.find('button[data-field="disabled"]');
    expect(disabledButton.exists()).toBe(true);
    await disabledButton.trigger('click');
    expect(propsOf(pop.document, 'n1').disabled).toBe(true);
    expect(pop.wrapper.find('button[data-field="disabled"]').classes()).toContain('is-active');
    pop.wrapper.unmount();

    // qrcode：文本 + 枚举
    const qr = setup([makeNode('n2', 'qrcode')], ['n2']);
    await setControlValue(qr.wrapper, '[data-field="value"]', 'https://oa.example.com/qr');
    expect(propsOf(qr.document, 'n2').value).toBe('https://oa.example.com/qr');
    await setControlValue(qr.wrapper, 'select[data-field="type"]', 'canvas');
    expect(propsOf(qr.document, 'n2').type).toBe('canvas');
    await setControlValue(qr.wrapper, 'select[data-field="errorCorrectionLevel"]', 'H');
    expect(propsOf(qr.document, 'n2').errorCorrectionLevel).toBe('H');
    qr.wrapper.unmount();

    // menu：多行字段按行解析写入数组
    const menu = setup([makeNode('n3', 'menu')], ['n3']);
    await setControlValue(menu.wrapper, 'textarea[data-field="items"]', '工作台\n订单中心\n系统设置');
    expect(propsOf(menu.document, 'n3').items).toEqual(['工作台', '订单中心', '系统设置']);
    menu.wrapper.unmount();

    // inputOtp：数字字段超界钳制
    const otp = setup([makeNode('n4', 'inputOtp')], ['n4']);
    await setControlValue(otp.wrapper, '[data-field="length"]', '99');
    expect(propsOf(otp.document, 'n4').length).toBe(12);
    otp.wrapper.unmount();

    // floatButton：枚举字段
    const float = setup([makeNode('n5', 'floatButton')], ['n5']);
    await setControlValue(float.wrapper, 'select[data-field="placement"]', 'top-left');
    expect(propsOf(float.document, 'n5').placement).toBe('top-left');
    float.wrapper.unmount();

    // mention：多行字段写入候选列表
    const mention = setup([makeNode('n6', 'mention')], ['n6']);
    await setControlValue(mention.wrapper, 'textarea[data-field="options"]', '张三\n李四');
    expect(propsOf(mention.document, 'n6').options).toEqual(['张三', '李四']);
    mention.wrapper.unmount();
  });

  it('数字非法 / 枚举非法时显示错误且不写入文档', async () => {
    const { document, wrapper } = setup([makeNode('n1', 'inputOtp')], ['n1']);
    await setControlValue(wrapper, '[data-field="length"]', '6');
    expect(propsOf(document, 'n1').length).toBe(6);

    // jsdom 对 input[type=number] 写入非数字会清空 value，提交空串走「请输入数字」
    await setControlValue(wrapper, '[data-field="length"]', 'abc');
    expect(wrapper.find('.studio-b2-ui-panel__error').exists()).toBe(true);
    expect(wrapper.find('.studio-b2-ui-panel__error').text()).toBe('请输入数字');
    expect(propsOf(document, 'n1').length).toBe(6);
    wrapper.unmount();

    const qr = setup([makeNode('n2', 'qrcode')], ['n2']);
    await setControlValue(qr.wrapper, 'select[data-field="type"]', 'not-a-render-type');
    expect(qr.wrapper.find('.studio-b2-ui-panel__error').exists()).toBe(true);
    expect(propsOf(qr.document, 'n2').type).toBe('svg');
    qr.wrapper.unmount();
  });

  it('多选同类型节点时一次写入全部命中节点', async () => {
    const { document, wrapper } = setup([makeNode('n1', 'carousel'), makeNode('n2', 'carousel')], ['n1', 'n2']);
    await setControlValue(wrapper, '[data-field="interval"]', '5000');
    expect(propsOf(document, 'n1').interval).toBe(5000);
    expect(propsOf(document, 'n2').interval).toBe(5000);

    const autoplay = wrapper.find('button[data-field="autoplay"]');
    expect(autoplay.exists()).toBe(true);
    await autoplay.trigger('click');
    expect(propsOf(document, 'n1').autoplay).toBe(true);
    expect(propsOf(document, 'n2').autoplay).toBe(true);
    wrapper.unmount();
  });

  it('多选混合类型时只写入与首个 B2 节点同类型的节点', async () => {
    const { document, wrapper } = setup(
      [makeNode('n1', 'anchor'), makeNode('n2', 'anchor'), makeNode('n3', 'menu')],
      ['n1', 'n2', 'n3']
    );
    await setControlValue(wrapper, 'textarea[data-field="items"]', '甲\n乙');
    expect(propsOf(document, 'n1').items).toEqual(['甲', '乙']);
    expect(propsOf(document, 'n2').items).toEqual(['甲', '乙']);
    expect(propsOf(document, 'n3').items).toEqual(['工作台', '项目管理', '系统设置']);
    wrapper.unmount();
  });
});
