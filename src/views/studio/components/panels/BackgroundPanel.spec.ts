/**
 * 20261002-chenweihua
 * 背景面板「网格与吸附 → 网格线颜色」用例。
 *
 * 只钉面板接线这条链路：辅助网格关着不该出现取色项、开着必须出现、未设置时展示主题令牌默认色、
 * 已设置时给自定义值、「默认色」按钮把自定义色清回空串（空串 = 未设置 = 跟随主题默认色）。
 *
 * 断言统一走 ColorPicker 的 **props 接口**（label / modelValue），不查它内部的 DOM ——
 * 取色器本身在持续改造，绑死内部结构会让面板用例跟着无辜变红。
 */

import { nextTick } from 'vue';
import { mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usePrefsStore } from '../../stores/prefs';
import ColorPicker from '../commons/ColorPicker.vue';
import BackgroundPanel from './BackgroundPanel.vue';

/** store 启动会拉后台偏好、变更会防抖写后台；这里统一 mock，单测不碰真实网络 */
const prefHttp = vi.hoisted(() => ({
  listUserPreferences: vi.fn(async () => ({})),
  batchSaveUserPreferences: vi.fn(async () => {}),
  flushUserPreferencesOnUnload: vi.fn(() => {})
}));

vi.mock('../../repository/remote/studioPreferenceHttp', () => ({
  studioPreferenceHttp: prefHttp
}));

/**
 * 面板里的网格线取色器；辅助网格关闭时返回 undefined。
 *
 * 注意：画板背景类型选「网格」时也有一个同名 label 的取色器。本组用例的文档背景是 none，
 * 那一项不渲染，所以按 label 查到的必定是辅助网格这一项 —— 若日后要在此文件里铺网格背景，
 * 记得换个定位方式。
 */
function gridPicker(wrapper: VueWrapper) {
  return wrapper.findAllComponents(ColorPicker).find(picker => picker.props('label') === '网格线');
}

/** 「默认色」按钮 */
function resetButton(wrapper: VueWrapper) {
  return wrapper.findAll('button').find(button => button.text().includes('默认色'));
}

/**
 * 故意取一个与兜底常量（#e8e8e8）不同的令牌值：断言命中它才证明确实读了主题令牌，
 * 而不是碰巧落到了写死的默认色上。
 */
const TOKEN_GRID_COLOR = '#abcdef';

describe('BackgroundPanel 网格线颜色', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    localStorage.clear();
    // jsdom 不做样式计算，--st-grid 读出来是空串，面板会落回兜底常量。
    // 这里把该令牌替身成可辨识的值，把「未设置时的默认色来自主题令牌」钉成被测试保护的行为。
    vi.spyOn(window, 'getComputedStyle').mockReturnValue({
      getPropertyValue: (name: string) => (name === '--st-grid' ? TOKEN_GRID_COLOR : '')
    } as unknown as CSSStyleDeclaration);
  });

  it('辅助网格关闭时不出现网格线取色项', () => {
    usePrefsStore().updatePrefs({ showGrid: false });
    const wrapper = mount(BackgroundPanel);

    expect(gridPicker(wrapper)).toBeUndefined();
  });

  it('开启辅助网格后出现网格线取色项；未设置时展示主题令牌色且「默认色」不可点', async () => {
    usePrefsStore().updatePrefs({ showGrid: true, gridColor: '' });
    const wrapper = mount(BackgroundPanel);
    // 令牌在 onMounted 里才读得到（模板 ref 那时才绑上），而首帧渲染早于 onMounted，
    // 所以首帧拿到的是兜底常量，要等一次 nextTick 才能看到令牌生效后的重渲染。
    // 真实浏览器里 paint 晚于微任务清空，这次中间态不会闪给用户看。
    await nextTick();
    const picker = gridPicker(wrapper);

    expect(picker).toBeDefined();
    // 未设置时不能把空串丢给取色器（色块会空白，看着像坏了），也不能写死一个默认色常量：
    // 默认色随浅/深主题不同，只能取自令牌 —— 这样面板上看到的色就是画布上的色。
    expect(picker?.props('modelValue')).toBe(TOKEN_GRID_COLOR);
    expect(resetButton(wrapper)?.attributes('disabled')).toBeDefined();
  });

  it('已设置自定义色时取色器展示该值，且「默认色」可点', () => {
    usePrefsStore().updatePrefs({ showGrid: true, gridColor: '#ff0000' });
    const wrapper = mount(BackgroundPanel);

    expect(gridPicker(wrapper)?.props('modelValue')).toBe('#ff0000');
    expect(resetButton(wrapper)?.attributes('disabled')).toBeUndefined();
  });

  it('「默认色」把自定义色清回未设置', async () => {
    const prefs = usePrefsStore();
    prefs.updatePrefs({ showGrid: true, gridColor: '#ff0000' });
    const wrapper = mount(BackgroundPanel);

    await resetButton(wrapper)?.trigger('click');

    expect(prefs.prefs.gridColor).toBe('');
  });
});
