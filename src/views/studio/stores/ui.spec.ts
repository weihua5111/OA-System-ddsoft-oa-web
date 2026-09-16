/**
 * 外壳界面状态的单测
 *
 * 20260916-chenweihua
 * 这里守的是「右面板页签为用户独立选择」这条不变式。
 * 2026-09-17 之前曾有一条「切形态时右面板页签跟着走」的联动，随三形态融合一并删除 ——
 * 融合口径下设计 / 原型 / 白板不互斥，右面板的「设计」「原型」只是同一节点的两个属性页签，
 * 由用户自由切换，不该被任何上层状态覆盖。留一条用例守住它，防止联动被加回来。
 */

import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { useUiStore } from './ui';

describe('stores/ui', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('右面板页签为用户独立选择，来回切换互不干扰', () => {
    const store = useUiStore();
    expect(store.rightTab).toBe('design');

    store.setRightTab('prototype');
    expect(store.rightTab).toBe('prototype');

    store.setRightTab('design');
    expect(store.rightTab).toBe('design');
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
