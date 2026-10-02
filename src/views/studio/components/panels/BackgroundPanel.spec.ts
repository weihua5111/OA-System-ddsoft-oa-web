/**
 * 20261002-chenweihua
 * 背景面板「网格与吸附 → 网格线颜色」用例。
 *
 * 只钉面板接线这条链路：辅助网格关着不该出现取色项、开着必须出现、
 * 「默认色」按钮要把自定义色清回空串（空串 = 未设置 = 跟随主题默认色）。
 * 取色器自身的取值/回显行为归 commons/ColorPicker 负责，这里不重复覆盖。
 */

import { mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usePrefsStore } from '../../stores/prefs';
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

/** 面板里所有属性行标签，用来断言某个设置项是否存在（比整段 text 精确） */
function labels(wrapper: VueWrapper): string[] {
  return wrapper.findAll('.studio-prop__label').map(node => node.text());
}

describe('BackgroundPanel 网格线颜色', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    localStorage.clear();
  });

  it('辅助网格关闭时不出现网格线取色项', () => {
    usePrefsStore().updatePrefs({ showGrid: false });
    const wrapper = mount(BackgroundPanel);

    expect(labels(wrapper)).not.toContain('网格线');
  });

  it('开启辅助网格后出现网格线取色项；未设置时「默认色」为选中态且不可点', () => {
    usePrefsStore().updatePrefs({ showGrid: true, gridColor: '' });
    const wrapper = mount(BackgroundPanel);

    expect(labels(wrapper)).toContain('网格线');
    const reset = wrapper.findAll('button').find(button => button.text().includes('默认色'));
    expect(reset).toBeDefined();
    expect(reset?.attributes('disabled')).toBeDefined();
    // 未设置时展示主题默认色，不能是空值（否则色块是空白，看着像坏了）
    const shown = wrapper.find('.studio-input--color-fmt').element as HTMLInputElement;
    expect(shown.value).not.toBe('');
  });

  it('「默认色」把自定义色清回未设置', async () => {
    const prefs = usePrefsStore();
    prefs.updatePrefs({ showGrid: true, gridColor: '#ff0000' });
    const wrapper = mount(BackgroundPanel);

    const reset = wrapper.findAll('button').find(button => button.text().includes('默认色'));
    await reset?.trigger('click');

    expect(prefs.prefs.gridColor).toBe('');
  });
});
