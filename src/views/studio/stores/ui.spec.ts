/**
 * 外壳界面状态的单测
 *
 * 20260916-chenweihua
 * 这里守两条不变式：
 *   1. 右栏没有页签态（2026-09-17 起）。三种形态共用同一份属性面板，
 *      组件特有属性由选中对象的「能力」决定，不由任何「当前形态」开关决定。
 *      留一条反向用例守住它 —— 一旦有人为了「左右对称」把 rightTab 加回来，这里会红。
 *   2. 面板开合与左栏页签可独立切换。
 *   3. 20260922：折叠/浮动写入 prefs 布局记忆（P1-T26-16）。
 */

import { nextTick } from 'vue';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { LS_PREFS } from '../route';
import { usePrefsStore } from './prefs';
import { useUiStore } from './ui';

describe('stores/ui', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    localStorage.clear();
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

  it('左栏页签真源在偏好：写入落到 prefs，prefs 变更也直接反映到界面', () => {
    const store = useUiStore();
    const prefs = usePrefsStore();

    store.setLeftTab('versions');
    expect(prefs.prefs.leftTab).toBe('versions');

    // 反向：后台同步回来的值直接生效（可写 computed 代理，没有第二份 ref 需要对齐）
    prefs.updatePrefs({ leftTab: 'comments' });
    expect(store.leftTab).toBe('comments');
  });

  it('openAssetsPanel 展开左栏并切到资产、递增搜索聚焦序', () => {
    const store = useUiStore();
    store.leftCollapsed = true;
    const tick = store.assetsSearchFocusTick;
    store.openAssetsPanel();
    expect(store.leftCollapsed).toBe(false);
    expect(store.leftTab).toBe('assets');
    expect(store.assetsSearchFocusTick).toBe(tick + 1);
  });

  it('面板开合可切换并写入 prefs', async () => {
    const store = useUiStore();
    const prefs = usePrefsStore();
    expect(store.leftCollapsed).toBe(false);

    store.toggleLeftCollapse();
    store.toggleRightCollapse();

    expect(store.leftCollapsed).toBe(true);
    expect(store.rightCollapsed).toBe(true);
    await nextTick();
    expect(prefs.prefs.leftCollapsed).toBe(true);
    expect(prefs.prefs.rightCollapsed).toBe(true);
    expect(JSON.parse(localStorage.getItem(LS_PREFS) ?? '{}')).toMatchObject({
      leftCollapsed: true,
      rightCollapsed: true
    });
  });

  it('浮动切换写入 prefs；切入浮动时自动展开', async () => {
    const store = useUiStore();
    const prefs = usePrefsStore();
    store.toggleLeftCollapse();
    expect(store.leftCollapsed).toBe(true);

    store.toggleLeftFloat();
    expect(store.leftFloating).toBe(true);
    expect(store.leftCollapsed).toBe(false);
    await nextTick();
    expect(prefs.prefs.leftFloating).toBe(true);
    expect(prefs.prefs.leftCollapsed).toBe(false);
  });

  it('专注模式可切换且不落 prefs', async () => {
    const store = useUiStore();
    expect(store.focusMode).toBe(false);
    store.toggleFocusMode();
    expect(store.focusMode).toBe(true);
    await nextTick();
    const raw = JSON.parse(localStorage.getItem(LS_PREFS) ?? '{}') as Record<string, unknown>;
    expect(raw.focusMode).toBeUndefined();
    store.setFocusMode(false);
    expect(store.focusMode).toBe(false);
  });

  it('性能面板开合不落 prefs', async () => {
    const store = useUiStore();
    expect(store.perfPanelOpen).toBe(false);
    store.togglePerfPanel();
    expect(store.perfPanelOpen).toBe(true);
    await nextTick();
    const raw = JSON.parse(localStorage.getItem(LS_PREFS) ?? '{}') as Record<string, unknown>;
    expect(raw.perfPanelOpen).toBeUndefined();
    store.setPerfPanelOpen(false);
    expect(store.perfPanelOpen).toBe(false);
  });

  it('命名检查浮层开合不落 prefs', async () => {
    const store = useUiStore();
    expect(store.namingLintOpen).toBe(false);
    store.toggleNamingLint();
    expect(store.namingLintOpen).toBe(true);
    await nextTick();
    const raw = JSON.parse(localStorage.getItem(LS_PREFS) ?? '{}') as Record<string, unknown>;
    expect(raw.namingLintOpen).toBeUndefined();
    store.setNamingLintOpen(false);
    expect(store.namingLintOpen).toBe(false);
  });

  it('文字溢出检查与命名检查互斥', async () => {
    const store = useUiStore();
    store.setNamingLintOpen(true);
    expect(store.namingLintOpen).toBe(true);
    store.toggleTextOverflowLint();
    expect(store.textOverflowLintOpen).toBe(true);
    expect(store.namingLintOpen).toBe(false);
    store.toggleNamingLint();
    expect(store.namingLintOpen).toBe(true);
    expect(store.textOverflowLintOpen).toBe(false);
  });

  it('质量检查与命名/溢出互斥', () => {
    const store = useUiStore();
    store.setNamingLintOpen(true);
    store.toggleQualityPanel();
    expect(store.qualityPanelOpen).toBe(true);
    expect(store.namingLintOpen).toBe(false);
    store.toggleTextOverflowLint();
    expect(store.textOverflowLintOpen).toBe(true);
    expect(store.qualityPanelOpen).toBe(false);
  });
});
