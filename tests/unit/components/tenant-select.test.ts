/**
 * TenantSelect 组件单元测试
 * @description 租户选择组件测试
 */
import { nextTick, ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import TenantSelect from '@/components/custom/tenant-select.vue';

vi.mock('@/service/api', () => ({
  fetchTenantList: vi.fn(() => Promise.resolve({ error: null, data: { tenantEnabled: false, voList: [] } }))
}));

vi.mock('@/service/api/system/tenant', () => ({
  fetchChangeTenant: vi.fn(() => Promise.resolve()),
  fetchClearTenant: vi.fn(() => Promise.resolve())
}));

vi.mock('@/store/modules/app', () => ({
  useAppStore: () => ({
    reloadPage: vi.fn()
  })
}));

vi.mock('@/store/modules/tab', () => ({
  useTabStore: () => ({
    clearTabs: vi.fn()
  })
}));

vi.mock('@/store/modules/auth', () => ({
  useAuthStore: () => ({
    userInfo: { user: { userId: 1 } }
  })
}));

vi.mock('@/hooks/common/router', () => ({
  useRouterPush: () => ({
    toHome: vi.fn()
  })
}));

vi.mock('@sa/hooks', () => ({
  useLoading: () => ({
    loading: ref(false),
    startLoading: vi.fn(),
    endLoading: vi.fn()
  })
}));

describe('TenantSelect 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(TenantSelect, {
      props: {
        tenantId: undefined,
        enabled: false,
        clearable: false,
        ...props
      },
      global: {
        stubs: {
          'n-select': {
            template: '<select class="n-select"></select>',
            props: ['value', 'options', 'loading', 'clearable', 'placeholder']
          }
        }
      }
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    wrapper?.unmount();
  });

  describe('渲染测试', () => {
    it('正常渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('默认 props', () => {
      wrapper = createWrapper();
      expect(wrapper.props('clearable')).toBe(false);
    });

    it('自定义 props', () => {
      wrapper = createWrapper({ clearable: true });
      expect(wrapper.props('clearable')).toBe(true);
    });
  });

  describe('边界条件', () => {
    it('空选项', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.tenantOption).toEqual([]);
    });
  });

  describe('异步加载/请求', () => {
    it('handleChangeTenant 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.handleChangeTenant).toBe('function');
    });

    it('handleClearTenant 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.handleClearTenant).toBe('function');
    });
  });
});
