/**
 * 20261006-chenweihua
 * 图层树延时挂载（载入窗口 DOM 瘦身）：左栏默认落在「页面」页签时，图层树不进 DOM。
 *
 * 为什么测这三条：
 *   1. 这棵树是载入窗口里最大的一块 DOM（2000 行实测约 19k 个元素、约 236 ms 主线程任务），
 *      而默认页签下它只是躺在 display:none 里、既不进样式计算也不进布局的子树。
 *      有人改回无条件挂载，第一条会红。
 *   2. 打开过一次之后必须保持挂载（切回「页面」也走 v-show）—— 改成条件挂载会把滚动位置、
 *      搜索词与拖拽列表一起丢掉，第二条是那道界线。
 *   3. 「质量面板定位 / F2」这类入口会在结构导航器挂载前就把页签置为「图层」，
 *      这条意图路径不能漏（靠 structureSubTabIntent 的 immediate 消费）。
 *
 * 不覆盖：图层树自身的行点击/显隐/锁定/拖拽（本次未改动，见 LayerTree.spec.ts 与真机回归）。
 */

import { nextTick } from 'vue';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { structureSubTabIntent } from '../../core/structureNavIntent';
import StructureNavigator from './StructureNavigator.vue';

function mountNavigator() {
  return mount(StructureNavigator);
}

function subTabButton(wrapper: ReturnType<typeof mountNavigator>, label: string) {
  return wrapper.findAll('.studio-nav__tab').find(node => node.text() === label);
}

describe('StructureNavigator 图层树延时挂载', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    structureSubTabIntent.value = null;
  });

  it('默认「页面」页签下，图层树不进 DOM', () => {
    const wrapper = mountNavigator();
    expect(wrapper.find('.studio-layer-tree').exists()).toBe(false);
    wrapper.unmount();
  });

  it('点开「图层」页签后挂载', async () => {
    const wrapper = mountNavigator();
    await subTabButton(wrapper, '图层')?.trigger('click');
    await nextTick();
    expect(wrapper.find('.studio-layer-tree').exists()).toBe(true);
    wrapper.unmount();
  });

  it('挂载过之后再切回「页面」，只隐藏不卸载（保住滚动位置与搜索词）', async () => {
    const wrapper = mountNavigator();
    await subTabButton(wrapper, '图层')?.trigger('click');
    await nextTick();
    await subTabButton(wrapper, '页面')?.trigger('click');
    await nextTick();
    const tree = wrapper.find('.studio-layer-tree');
    expect(tree.exists()).toBe(true);
    expect(tree.isVisible()).toBe(false);
    wrapper.unmount();
  });

  it('挂载前就收到「图层」意图（质量面板定位 / F2）时直接挂载', async () => {
    structureSubTabIntent.value = 'layers';
    const wrapper = mountNavigator();
    await nextTick();
    expect(structureSubTabIntent.value).toBeNull();
    expect(wrapper.find('.studio-layer-tree').exists()).toBe(true);
    wrapper.unmount();
  });
});
