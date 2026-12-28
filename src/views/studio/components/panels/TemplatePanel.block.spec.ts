/**
 * 20261227（STUDIO-AI-05-WP1）
 * TemplatePanel Block 接线单测：
 *   1. 既有组件预设 / 页面模板 / 白板模板不回归；
 *   2. Block 列表同时挂载且 ≥30 项；
 *   3. 点击 Block 的“插入”经既有 commitNodes 通道（addComponents + 选中）落到当前页，节点合法。
 */

import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { StudioDocument, StudioPage } from '../../types';
import { createPage, useDocumentStore } from '../../stores/document';
import { useSelectionStore } from '../../stores/selection';
import { BOARD_TEMPLATES } from '../../templates/catalog';
import { PAGE_TEMPLATES } from '../../templates/pageTemplates';
import { BLOCK_LIBRARY, getBlockLibraryItem } from '../../templates/blockLibrary';
import BlockTemplatePanel from './BlockTemplatePanel.vue';
import TemplatePanel from './TemplatePanel.vue';

// 拖拽绑定与插入路径无关（且 pragmatic-dnd 在 jsdom 下依赖真实布局），单测只验证点击插入链路
vi.mock('../../composables/useDragFromPanel', () => ({
  usePanelDrag: () => ({ bind: vi.fn(), unbind: vi.fn() })
}));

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

function setupPanel() {
  const page = createPage('页');
  const document = useDocumentStore();
  document.load({ document: makeDocument([page], page.id) });
  const selection = useSelectionStore();
  const wrapper = mount(TemplatePanel);
  return { document, selection, wrapper };
}

describe('TemplatePanel · Block 模板接线', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  it('既有页面模板 / 白板模板列表不回归，Block 面板同时渲染 ≥30 项', () => {
    const { wrapper } = setupPanel();
    expect(wrapper.findAll('.studio-template-card')).toHaveLength(PAGE_TEMPLATES.length + BOARD_TEMPLATES.length);
    for (const board of BOARD_TEMPLATES) expect(wrapper.text()).toContain(board.name);
    for (const heading of ['组件预设', '页面模板', 'Block 模板', '白板模板']) {
      expect(wrapper.text()).toContain(heading);
    }
    expect(wrapper.findAllComponents(BlockTemplatePanel)).toHaveLength(1);
    expect(wrapper.findAll('[data-block-id]')).toHaveLength(BLOCK_LIBRARY.length);
    expect(wrapper.findAll('[data-block-id]').length).toBeGreaterThanOrEqual(30);
    wrapper.unmount();
  });

  it('点击 Block 插入：调用既有 addComponents 入口并传入合法节点，节点落到当前页且被选中', async () => {
    const { document, selection, wrapper } = setupPanel();
    const addSpy = vi.spyOn(document, 'addComponents');
    const item = getBlockLibraryItem('block-kpi-card-group')!;
    expect(document.currentPage?.components).toHaveLength(0);

    await wrapper.find('[data-block-insert="block-kpi-card-group"]').trigger('click');
    await flushPromises();

    expect(addSpy).toHaveBeenCalledTimes(1);
    const [nodes, label] = addSpy.mock.calls[0]!;
    expect(label).toBe('插入 Block 模板');
    expect(nodes).toHaveLength(item.build(0, 0).length);
    expect([...new Set(nodes.map(node => node.type))].sort()).toEqual([...item.dependencies].sort());
    for (const node of nodes) {
      expect(node.id).toBeTruthy();
      expect(node.type).toBeTruthy();
      expect(node.name.trim()).not.toBe('');
      expect(Number.isFinite(node.left)).toBe(true);
      expect(Number.isFinite(node.top)).toBe(true);
      expect(node.width).toBeGreaterThan(0);
      expect(node.height).toBeGreaterThan(0);
      expect(node.props).toBeTypeOf('object');
    }

    const page = document.currentPage!;
    expect(page.components).toHaveLength(nodes.length);
    expect(page.components.map(node => node.id)).toEqual(nodes.map(node => node.id));
    expect(selection.selectedIds).toEqual(nodes.map(node => node.id));

    // 再插入另一个 Block：继续追加且节点 id 全局唯一
    const second = getBlockLibraryItem('block-login-card')!;
    await wrapper.find('[data-block-insert="block-login-card"]').trigger('click');
    await flushPromises();
    expect(page.components).toHaveLength(nodes.length + second.build(0, 0).length);
    expect(new Set(page.components.map(node => node.id)).size).toBe(page.components.length);
    expect(addSpy).toHaveBeenCalledTimes(2);
    wrapper.unmount();
  });
});
