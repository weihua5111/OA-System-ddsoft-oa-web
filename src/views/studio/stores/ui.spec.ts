/**
 * 外壳界面状态的单测
 *
 * 20260916-chenweihua
 * 「切形态时右面板页签跟着走」是一条状态不变式而不是渲染细节，
 * 所以它放在 store 的 watch 里，也就必须有测试守住 ——
 * 一旦有人把这个 watch 挪回组件，切到原型形态会看到设计与原型两个页签对不上。
 */

import { nextTick } from 'vue';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { useUiStore } from './ui';

describe('stores/ui', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('切到原型时右面板跟到原型页签', async () => {
    const store = useUiStore();
    store.setSurface('prototype');
    await nextTick();
    expect(store.rightTab).toBe('prototype');
  });

  it('切回设计时右面板跟回设计页签', async () => {
    const store = useUiStore();
    store.setSurface('prototype');
    await nextTick();
    store.setSurface('design');
    await nextTick();
    expect(store.rightTab).toBe('design');
  });

  it('切到白板时保留用户上次选择的右面板页签', async () => {
    const store = useUiStore();
    store.setRightTab('prototype');
    store.setSurface('whiteboard');
    await nextTick();
    expect(store.rightTab).toBe('prototype');
  });

  it('面板开合可切换', () => {
    const store = useUiStore();
    expect(store.leftCollapsed).toBe(false);

    store.toggleLeftCollapse();
    store.toggleRightCollapse();

    expect(store.leftCollapsed).toBe(true);
    expect(store.rightCollapsed).toBe(true);
  });
});
