/**
 * 20261227-chenweihua（STUDIO-AI-02-B1-WP2）
 * B1 常用 Naive UI 组件渲染器冒烟测试：28 类逐一挂载、关键内容/交互与编辑态/预览态切换。
 */

import { nextTick } from 'vue';
import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import type { ComponentSchema } from '../../types/schema';
import { BASIC_UI_GROUP, BASIC_UI_LABELS, BASIC_UI_TYPES, type BasicUiType } from '../../core/ui/types';
import { basicUiDefaultProps } from '../../core/ui/meta';
import StudioBasicUi from './StudioBasicUi.vue';

/** jsdom 没有 ResizeObserver；Naive UI 部分组件挂载时会创建，补一个空实现 */
class ResizeObserverStub {
  // eslint-disable-next-line class-methods-use-this -- 替身不需要实例状态
  observe() {
    // 尺寸变化不参与断言
  }

  // eslint-disable-next-line class-methods-use-this -- 替身不需要实例状态
  disconnect() {
    // 卸载时才调用
  }
}
vi.stubGlobal('ResizeObserver', ResizeObserverStub);

function makeNode(type: BasicUiType, props?: Record<string, unknown>): ComponentSchema {
  return {
    id: `n-${type}`,
    type,
    left: 0,
    top: 0,
    width: 360,
    height: 160,
    rotate: 0,
    name: BASIC_UI_LABELS[type],
    zIndex: 1,
    locked: false,
    hidden: false,
    groupId: null,
    parentId: null,
    style: {},
    radius: 0,
    opacity: 1,
    props: { ...basicUiDefaultProps(type), ...(props ?? {}) }
  };
}

function mountUi(type: BasicUiType, options: { interactive?: boolean; props?: Record<string, unknown> } = {}) {
  return mount(StudioBasicUi, {
    props: {
      node: makeNode(type, options.props),
      revision: 0,
      interactive: options.interactive ?? false
    }
  });
}

describe('StudioBasicUi 28 类渲染冒烟', () => {
  it('28 类均可挂载，根节点带类型 / 分组标记且内容非空', async () => {
    const mounted = BASIC_UI_TYPES.map(type => ({ type, wrapper: mountUi(type) }));
    await nextTick();
    for (const { type, wrapper } of mounted) {
      const root = wrapper.find('.studio-basic-ui');
      expect(root.exists(), `${type} 未渲染根节点`).toBe(true);
      expect(root.attributes('data-ui-type')).toBe(type);
      const kitGroup = type === 'codeBlock' || type === 'markdown' ? 'code' : BASIC_UI_GROUP[type];
      expect(root.attributes('data-ui-group')).toBe(kitGroup);
      expect(wrapper.html().length, `${type} 渲染内容为空`).toBeGreaterThan(120);
      wrapper.unmount();
    }
  });

  it('关键类型展示内容与默认 props 一致', async () => {
    const expectText: Partial<Record<BasicUiType, string>> = {
      breadcrumb: '首页',
      descriptions: '张三',
      empty: '暂无数据',
      result: '操作成功',
      alert: '这是一条提示信息',
      statistic: '用户总数',
      list: '待办事项一',
      pageHeader: '页面标题',
      spin: '加载中',
      popconfirm: '删除',
      tooltip: '悬停查看',
      dropdown: '更多操作',
      segmented: '周',
      grid: '单元格 1',
      space: '标签一',
      flex: 'A',
      split: '左侧面板',
      codeBlock: 'greet'
    };
    const mounted = (Object.entries(expectText) as [BasicUiType, string][]).map(([type, text]) => ({
      type,
      text,
      wrapper: mountUi(type)
    }));
    await nextTick();
    for (const { type, text, wrapper } of mounted) {
      expect(wrapper.text(), `${type} 缺少文案 ${text}`).toContain(text);
      wrapper.unmount();
    }
  });

  it('grid / split / markdown / codeBlock 结构标记正确', async () => {
    const grid = mountUi('grid');
    await nextTick();
    expect(grid.findAll('[data-ui-grid-item]')).toHaveLength(6);
    grid.unmount();

    const split = mountUi('split');
    await nextTick();
    expect(split.findAll('[data-ui-split-pane]')).toHaveLength(2);
    split.unmount();

    const code = mountUi('codeBlock');
    await nextTick();
    expect(code.find('.studio-code-kit__pre').exists()).toBe(true);
    expect(code.find('.studio-code-kit__pre').html()).toContain('hljs-');
    code.unmount();

    const markdown = mountUi('markdown');
    await nextTick();
    const md = markdown.find('.studio-code-kit__markdown');
    expect(md.exists()).toBe(true);
    expect(md.html()).toContain('<h1>');
    markdown.unmount();
  });
});

describe('StudioBasicUi 编辑态 / 预览态与响应', () => {
  it('interactive=false 时根节点禁用指针且分割面板不可拖拽', async () => {
    const wrapper = mountUi('split', { interactive: false });
    await nextTick();
    const root = wrapper.find('.studio-basic-ui');
    expect(root.attributes('data-interactive')).toBe('0');
    expect(root.attributes('style')).toContain('pointer-events: none');
    wrapper.unmount();
  });

  it('interactive=true 时根节点恢复指针事件', async () => {
    const wrapper = mountUi('split', { interactive: true });
    await nextTick();
    const root = wrapper.find('.studio-basic-ui');
    expect(root.attributes('data-interactive')).toBe('1');
    expect(root.attributes('style')).toContain('pointer-events: auto');
    wrapper.unmount();
  });

  it('节点 props / revision 变化时重新渲染', async () => {
    const wrapper = mountUi('codeBlock');
    await nextTick();
    expect(wrapper.text()).toContain('greet');
    await wrapper.setProps({
      node: makeNode('codeBlock', { code: 'const next = 1;' }),
      revision: 1
    });
    await nextTick();
    expect(wrapper.text()).toContain('next');
    wrapper.unmount();
  });

  it('codeBlock / markdown 对危险输入不透传脚本标签', async () => {
    const code = mountUi('codeBlock', { props: { language: 'unknown-lang', code: '<script>alert(1)</script>' } });
    await nextTick();
    expect(code.find('.studio-code-kit__pre').html()).not.toContain('<script');
    expect(code.find('.studio-code-kit__pre').text()).toContain('<script>alert(1)</script>');
    code.unmount();

    const markdown = mountUi('markdown', { props: { content: '# T\n\n<script>alert(1)</script>' } });
    await nextTick();
    const md = markdown.find('.studio-code-kit__markdown');
    expect(md.html()).not.toContain('<script');
    expect(md.html()).toContain('<h1>');
    markdown.unmount();
  });

  it('alert 可关闭：预览态点击关闭后隐藏', async () => {
    const wrapper = mountUi('alert', { interactive: true, props: { closable: true } });
    await nextTick();
    expect(wrapper.text()).toContain('这是一条提示信息');
    const close = wrapper.find('.n-base-close');
    expect(close.exists()).toBe(true);
    await close.trigger('click');
    await nextTick();
    expect(wrapper.text()).not.toContain('这是一条提示信息');
    wrapper.unmount();
  });
});
