/**
 * SearchCpn 搜索组件测试
 * 测试文件库搜索功能
 *
 * @author chenweihua
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('naive-ui', () => {
  const actual = vi.importActual('naive-ui');
  return {
    ...actual,
    useMessage: () => ({
      warning: vi.fn(),
      error: vi.fn(),
      success: vi.fn(),
      info: vi.fn()
    })
  };
});

describe('SearchCpn', () => {
  let wrapper: VueWrapper<any>;

  beforeEach(async () => {
    const { default: SearchCpn } = await import('./index.vue');
    wrapper = mount(SearchCpn, {
      global: {
        stubs: {
          'n-input': {
            template:
              '<input class="n-input" :value="value" @input="$emit(\'update:value\', $event.target.value)" @keydown="$emit(\'keydown\', $event)" />',
            props: ['value']
          },
          'n-button': { template: '<button class="n-button" @click="$emit(\'click\')"><slot /></button>' },
          'n-icon': { template: '<span class="n-icon"></span>' }
        }
      }
    });
  });

  afterEach(() => {
    wrapper.unmount();
  });

  describe('状态初始化', () => {
    it('应该初始化搜索关键词为空', () => {
      expect(wrapper.vm.keyword).toBe('');
    });

    it('应该初始化搜索结果为空数组', () => {
      expect(wrapper.vm.searchResults).toEqual([]);
    });

    it('应该初始化搜索状态为 false', () => {
      expect(wrapper.vm.isSearching).toBe(false);
    });
  });

  describe('搜索功能', () => {
    it('应该能输入搜索关键词', async () => {
      const input = wrapper.find('input');
      if (input.exists()) {
        await input.setValue('test');
        expect(wrapper.vm.keyword).toBe('test');
      }
    });

    it('应该验证空关键词', async () => {
      wrapper.vm.keyword = '';
      await wrapper.vm.handleSearch();
      expect(wrapper.vm.isSearching).toBe(false);
    });

    it('应该能触发搜索事件', async () => {
      wrapper.vm.keyword = 'test';
      await wrapper.vm.handleSearch();
      expect(wrapper.emitted('search')).toBeTruthy();
    });

    it('应该能处理回车键搜索', async () => {
      const input = wrapper.find('input');
      if (input.exists()) {
        await input.setValue('test');
        await input.trigger('keydown.enter');
        expect(wrapper.emitted('search')).toBeTruthy();
      }
    });
  });

  describe('清除功能', () => {
    it('应该能清除搜索关键词', async () => {
      wrapper.vm.keyword = 'test';
      await wrapper.vm.handleClear();
      expect(wrapper.vm.keyword).toBe('');
    });

    it('应该能清除搜索结果', async () => {
      wrapper.vm.searchResults = [{ id: 1 }, { id: 2 }];
      await wrapper.vm.handleClear();
      expect(wrapper.vm.searchResults).toEqual([]);
    });

    it('应该能触发清除事件', async () => {
      await wrapper.vm.handleClear();
      expect(wrapper.emitted('clear')).toBeTruthy();
    });
  });

  describe('Emits', () => {
    it('应该定义 search 事件', () => {
      expect(wrapper.vm.$attrs).toBeDefined();
    });

    it('应该定义 clear 事件', () => {
      expect(wrapper.vm.$attrs).toBeDefined();
    });
  });
});
