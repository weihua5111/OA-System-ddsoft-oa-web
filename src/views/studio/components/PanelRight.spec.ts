/**
 * 20260922-chenweihua
 * PanelRight 冒烟测试：验证「能力注册表 → 分组渲染」链路。
 *
 * 为什么要有这个测试：
 *   PanelRight 从「硬编码 8 个面板」改为按 sectionsForSelection 动态渲染后，
 *   分组可见性的唯一真源移到了 core/attributeRegistry.ts。本测试钉死两条关键不变式：
 *   1. 注册表推导出的分组能真实挂载对应面板组件（组件注册表装订正确）；
 *   2. 空能力类型只出恒显组；text/table/connector 各自命中才挂载对应面板。
 *   这样既能证明接入没写错，又能防回归（比如某天有人把注册表分组 id 改错
 *   导致面板静默消失）。
 *
 * 不覆盖：面板内部业务行为（由各 panels/*.spec.ts 负责）。
 */

import { nextTick } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ComponentSchema, StudioDocument, StudioPage } from '../types';
import { createPage, useDocumentStore } from '../stores/document';
import { useSelectionStore } from '../stores/selection';
import type { ComponentType } from '../types/schema';
import { STICKY_FONT_SIZES } from '../core/whiteboard/attrs';
import PanelRight from './PanelRight.vue';
import ComponentInspector from './panels/ComponentInspector.vue';
import SpecificPanel from './panels/SpecificPanel.vue';
import TextPanel from './panels/TextPanel.vue';
import ConnectorPanel from './panels/ConnectorPanel.vue';
import StickySection from './panels/StickySection.vue';
import TablePanel from './panels/TablePanel.vue';
import AutoLayoutPanel from './panels/AutoLayoutPanel.vue';
import ConstraintPanel from './panels/ConstraintPanel.vue';
import StylePanel from './panels/StylePanel.vue';
import EventPanel from './panels/EventPanel.vue';
import RuntimeVariablePanel from './panels/RuntimeVariablePanel.vue';

function makeNode(id: string, type: ComponentType): ComponentSchema {
  return {
    id,
    type,
    left: 10,
    top: 20,
    width: 40,
    height: 24,
    rotate: 0,
    name: '节点',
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

/** 挂载 PanelRight：props 只注入「选中集」相关，行为无关的锁定/隐藏开关给假值 */
function mountPanel(types: ComponentType[], hasParent = false) {
  const page = createPage('页');
  page.components = types.map((type, i) => makeNode(`n${i}`, type));
  useDocumentStore().load({ document: makeDocument([page], page.id) });
  return mount(PanelRight, {
    props: {
      collapsed: false,
      selectedCount: types.length,
      selectedType: types[0],
      selectedTypes: types,
      hasParent,
      allLocked: false,
      allHidden: false
    }
  });
}

/**
 * 等异步面板真正挂载完成。
 *
 * PanelRight 的 panels/* 自 20260930「左右栏二级面板按需异步加载」起全部换成
 * defineAsyncComponent：动态 import 是微任务、挂载还要过一轮渲染队列，只 await nextTick()
 * 时组件树里还是空的，findComponent 必然落空（假失败），反向断言 toBe(false) 也会变成假通过。
 * 所以断言前必须先把这两步都走完。20260930-chenweihua
 */
async function settle(): Promise<void> {
  await flushPromises();
  await nextTick();
}

describe('PanelRight 按能力注册表渲染', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('无独有能力类型（group）：只挂载恒显组，不挂载 text/table/connector', async () => {
    const wrapper = mountPanel(['group']);
    await settle();
    // 默认落在「外观」Tab
    expect(wrapper.find('.studio-right-tabs__item.is-active').text()).toBe('外观');
    expect(wrapper.findComponent(ComponentInspector).exists()).toBe(true);
    expect(wrapper.findComponent(SpecificPanel).exists()).toBe(true);
    expect(wrapper.findComponent(AutoLayoutPanel).exists()).toBe(true);
    expect(wrapper.findComponent(ConstraintPanel).exists()).toBe(true);
    expect(wrapper.findComponent(StylePanel).exists()).toBe(true);
    expect(wrapper.findComponent(TextPanel).exists()).toBe(false);
    expect(wrapper.findComponent(TablePanel).exists()).toBe(false);
    expect(wrapper.findComponent(ConnectorPanel).exists()).toBe(false);
    wrapper.unmount();
  });

  it('统一事件 Tab：按选中切换组件/页面事件', async () => {
    const wrapper = mountPanel(['button']);
    useSelectionStore().set(['n0']);
    await settle();
    const tabs = wrapper.findAll('.studio-right-tabs__item');
    expect(tabs.map(t => t.text())).toEqual(['外观', '事件']);

    await tabs[1]!.trigger('click');
    await settle();
    expect(wrapper.findComponent(EventPanel).exists()).toBe(true);
    expect(wrapper.findComponent(RuntimeVariablePanel).exists()).toBe(true);
    expect(wrapper.findComponent(StylePanel).exists()).toBe(false);
    // 选中 button → 组件事件标题
    expect(wrapper.find('.studio-group__title').text()).toContain('组件事件');
    wrapper.unmount();
  });

  it('text 选中：挂载 TextPanel', async () => {
    const wrapper = mountPanel(['text']);
    await settle();
    expect(wrapper.findComponent(TextPanel).exists()).toBe(true);
    expect(wrapper.findComponent(TablePanel).exists()).toBe(false);
    expect(wrapper.findComponent(ConnectorPanel).exists()).toBe(false);
    wrapper.unmount();
  });

  it('table 选中：挂载 TablePanel；table 同时具备 textual 能力（文档10§4.5），text 组外壳也在但内部空', async () => {
    const wrapper = mountPanel(['table']);
    await settle();
    expect(wrapper.findComponent(TablePanel).exists()).toBe(true);
    // table 的能力为 fi st ef tx tb —— textual 是其独有能力之一，
    // 故 text 分组外壳同样命中（与原恒显 8 面板行为一致，内部 visible=false 空白）
    expect(wrapper.findComponent(TextPanel).exists()).toBe(true);
    expect(wrapper.find('.studio-text-panel').exists()).toBe(false);
    wrapper.unmount();
  });

  it('connector 选中：挂载 ConnectorPanel', async () => {
    const wrapper = mountPanel(['connector']);
    await settle();
    expect(wrapper.findComponent(ConnectorPanel).exists()).toBe(true);
    expect(wrapper.findComponent(TextPanel).exists()).toBe(false);
    wrapper.unmount();
  });

  it('sticky 选中：挂载 StickySection + TextPanel', async () => {
    const wrapper = mountPanel(['sticky']);
    await settle();
    expect(wrapper.findComponent(StickySection).exists()).toBe(true);
    expect(wrapper.findComponent(TextPanel).exists()).toBe(true);
    wrapper.unmount();
  });

  it('pen 选中：挂载 ConnectorPanel（画笔线性组）', async () => {
    const wrapper = mountPanel(['pen']);
    await settle();
    expect(wrapper.findComponent(ConnectorPanel).exists()).toBe(true);
    wrapper.unmount();
  });

  it('多选并集：text + table 同时挂载两组', async () => {
    const wrapper = mountPanel(['text', 'table']);
    await settle();
    expect(wrapper.findComponent(TextPanel).exists()).toBe(true);
    expect(wrapper.findComponent(TablePanel).exists()).toBe(true);
    wrapper.unmount();
  });

  it('hasParent 不影响恒显组挂载（约束组始终存在，内部自判禁用）', async () => {
    const wrapper = mountPanel(['rect'], true);
    await settle();
    expect(wrapper.findComponent(ConstraintPanel).exists()).toBe(true);
    expect(wrapper.findComponent(StylePanel).exists()).toBe(true);
    wrapper.unmount();
  });

  /**
   * 便签文本的三组控件（字号档 / 对齐 / 加粗）必须同处一行，且不再显示「字号」「对齐」标签。
   * 判据取「同一个 studio-btn-row 里同时有 3 个字号 chip 与 3 个图标按钮」：
   * 拆回三行时，含 3 个 chip 的那行不再带 studio-btn-row，用例即失败。20261002-chenweihua
   */
  it('便签文本：字号档 / 对齐 / 加粗同一行且不带标签', async () => {
    const wrapper = mountPanel(['sticky']);
    useSelectionStore().set(['n0']);
    await settle();
    const panel = wrapper.findComponent(TextPanel);
    expect(panel.find('.studio-text-panel').exists()).toBe(true);

    const row = panel
      .findAll('.studio-btn-row')
      .find(item => item.findAll('.studio-chip').length === STICKY_FONT_SIZES.length);
    expect(row).toBeTruthy();
    expect(row!.findAll('.studio-icon-btn').length).toBe(3);

    const labels = panel.findAll('.studio-prop__label').map(label => label.text());
    expect(labels).not.toContain('字号');
    expect(labels).not.toContain('对齐');
    wrapper.unmount();
  });

  it('折叠后露出右 rail 底端展开钮，内容区卸掉', async () => {
    const wrapper = mount(PanelRight, {
      props: {
        collapsed: true,
        selectedCount: 0,
        selectedType: '',
        selectedTypes: [],
        hasParent: false,
        allLocked: false,
        allHidden: false
      }
    });
    await nextTick();
    expect(wrapper.find('.studio-rail--right').exists()).toBe(true);
    const expand = wrapper.find('.studio-rail--right button[title="展开面板"]');
    expect(expand.exists()).toBe(true);
    expect(wrapper.find('.studio-panel__content').exists()).toBe(false);
    await expand.trigger('click');
    expect(wrapper.emitted('toggleCollapse')).toBeTruthy();
    wrapper.unmount();
  });
});
