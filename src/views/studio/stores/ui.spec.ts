/**
 * 外壳界面状态的单测
 *
 * 20260916-chenweihua
 * 这里守两条不变式：
 *   1. 右栏没有页签态（2026-09-17 起）。三种形态共用同一份属性面板，
 *      组件特有属性由选中对象的「能力」决定，不由任何「当前形态」开关决定。
 *      留一条反向用例守住它 —— 一旦有人为了「左右对称」把 rightTab 加回来，这里会红。
 *   2. 面板开合与左栏页签可独立切换。
 */

import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { useUiStore } from './ui';

describe('stores/ui', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('右栏不带页签态：rightTab / setRightTab 不得存在', () => {
    const store = useUiStore();
    // 反向断言：加回来就说明有人把「按形态分家」的口径又引进了右栏
    expect('rightTab' in store).toBe(false);
    expect('setRightTab' in store).toBe(false);
  });

  it('左面板页签可切换', () => {
    const store = useUiStore();
    store.setLeftTab('assets');
    expect(store.leftTab).toBe('assets');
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
