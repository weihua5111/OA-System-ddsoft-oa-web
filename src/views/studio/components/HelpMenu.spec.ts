/**
 * HelpMenu：开闭与 Esc（组件级，锁住底栏帮助交互）。
 * 20260918-chenweihua
 */

import { nextTick } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import HelpMenu from '../components/HelpMenu.vue';
import { useUiStore } from '../stores/ui';

vi.mock('@floating-ui/dom', () => ({
  computePosition: vi.fn(async () => ({ x: 10, y: 20, placement: 'top-end', strategy: 'fixed', middlewareData: {} })),
  autoUpdate: vi.fn(() => () => undefined),
  offset: vi.fn(() => ({})),
  flip: vi.fn(() => ({})),
  shift: vi.fn(() => ({}))
}));

describe('HelpMenu', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('点击打开菜单，Esc 关闭', async () => {
    const wrapper = mount(HelpMenu, { attachTo: document.body });
    const ui = useUiStore();
    expect(ui.helpMenuOpen).toBe(false);

    await wrapper.get('button.studio-statusbar__help').trigger('click');
    await flushPromises();
    await nextTick();
    expect(ui.helpMenuOpen).toBe(true);
    expect(document.querySelector('#studio-help-menu')).not.toBeNull();

    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', bubbles: true }));
    await nextTick();
    expect(ui.helpMenuOpen).toBe(false);

    wrapper.unmount();
  });

  it('点占位项显示即将上线，不关菜单', async () => {
    const wrapper = mount(HelpMenu, { attachTo: document.body });
    const ui = useUiStore();
    ui.setHelpMenuOpen(true);
    await flushPromises();
    await nextTick();

    const pending = document.querySelector('#studio-help-menu-0') as HTMLButtonElement | null;
    expect(pending).not.toBeNull();
    pending?.click();
    await nextTick();
    expect(ui.helpMenuOpen).toBe(true);
    expect(document.querySelector('.studio-help-menu__hint')?.textContent).toContain('即将上线');

    wrapper.unmount();
  });
});
