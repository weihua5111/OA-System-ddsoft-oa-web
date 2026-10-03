/**
 * UserSelector 组件单元测试
 * @description UserSelector.vue 重导出包装组件测试
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import UserSelector from '@/components/UserSelector.vue';

vi.mock('@/service/api/system/user', () => ({
  fetchGetUserList: vi.fn().mockResolvedValue({
    error: null,
    data: { list: [], total: 0 }
  }),
  fetchGetDeptUserList: vi.fn().mockResolvedValue({
    error: null,
    data: []
  })
}));

vi.mock('naive-ui', () => ({
  NModal: { template: '<div class="n-modal"><slot /></div>' },
  NCard: { template: '<div class="n-card"><slot /></div>' },
  NInput: { template: '<input />' },
  NButton: { template: '<button><slot /></button>' },
  NTable: { template: '<div class="n-table"></div>' },
  NTag: { template: '<span class="n-tag"></span>' },
  NEmpty: { template: '<div class="n-empty"></div>' },
  NGrid: { template: '<div class="n-grid"><slot /></div>' },
  NGridItem: { template: '<div class="n-grid-item"><slot /></div>' },
  NTabs: { template: '<div class="n-tabs"><slot /></div>' },
  NTabPane: { template: '<div class="n-tab-pane"><slot /></div>' },
  NCheckbox: { template: '<input type="checkbox" />' },
  NSpin: { template: '<div class="n-spin"></div>' },
  useMessage: () => ({
    success: vi.fn(),
    warning: vi.fn(),
    error: vi.fn(),
    info: vi.fn()
  })
}));

describe('UserSelector 组件测试（重导出包装）', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(UserSelector, {
      props: {
        ...props
      },
      global: {
        stubs: {
          'n-modal': true,
          'n-card': true,
          'n-input': true,
          'n-button': true,
          'n-table': true,
          'n-tag': true,
          'n-empty': true,
          'n-grid': true,
          'n-grid-item': true,
          'n-tabs': true,
          'n-tab-pane': true,
          'n-checkbox': true,
          'n-spin': true
        }
      }
    });
  };

  afterEach(() => {
    wrapper?.unmount();
  });

  describe('渲染测试', () => {
    it('组件正常渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });
  });

  describe('重导出行为验证', () => {
    it('UserSelector 是 UserSelectorModal 的重导出', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.$options.name).toBe('UserSelector');
    });
  });
});
