/**
 * TenantSelect 租户选择下拉组件 测试
 * @author chenweihua
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import TenantSelect from '@/components/custom/tenant-select.vue';

vi.mock('@/service/api', () => ({
  fetchTenantList: vi.fn(() =>
    Promise.resolve({
      error: null,
      data: {
        tenantEnabled: true,
        voList: [
          { tenantId: 1, companyName: '租户A' },
          { tenantId: 2, companyName: '租户B' }
        ]
      }
    })
  )
}));

vi.mock('@/service/api/system/tenant', () => ({
  fetchChangeTenant: vi.fn(() => Promise.resolve({ error: null })),
  fetchClearTenant: vi.fn(() => Promise.resolve({ error: null }))
}));

vi.mock('@/store/modules/auth', () => ({
  useAuthStore: vi.fn(() => ({
    userInfo: { user: { userId: 1 } }
  }))
}));

vi.mock('@/store/modules/app', () => ({
  useAppStore: vi.fn(() => ({
    reloadPage: vi.fn()
  }))
}));

vi.mock('@/store/modules/tab', () => ({
  useTabStore: vi.fn(() => ({
    clearTabs: vi.fn()
  }))
}));

vi.mock('@/hooks/common/router', () => ({
  useRouterPush: vi.fn(() => ({
    toHome: vi.fn()
  }))
}));

vi.mock('@sa/hooks', () => ({
  useLoading: () => ({ loading: { value: false }, startLoading: vi.fn(), endLoading: vi.fn() })
}));

vi.mock('naive-ui', () => ({
  NSelect: {
    template: '<div class="n-select-mock"></div>',
    props: ['value', 'options', 'loading', 'clearable', 'placeholder'],
    emits: ['update:value']
  }
}));

describe('TenantSelect', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(TenantSelect, {
      props: {
        tenantId: undefined,
        enabled: false,
        clearable: false,
        ...props
      },
      global: { stubs: {} }
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('组件挂载', () => {
    it('应该正确挂载', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('tenantId 默认值应为 undefined', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.tenantId).toBeUndefined();
    });

    it('enabled 默认值应为 false', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.enabled).toBe(false);
    });

    it('clearable 默认值应为 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('clearable')).toBe(false);
    });

    it('应该接受 enabled: true', () => {
      wrapper = createWrapper({ enabled: true });
      const vm = wrapper.vm as any;
      expect(vm.enabled).toBe(true);
    });

    it('应该接受自定义 tenantId', () => {
      wrapper = createWrapper({ tenantId: 1 });
      const vm = wrapper.vm as any;
      expect(vm.tenantId).toBe(1);
    });

    it('应该接受 clearable: true', () => {
      wrapper = createWrapper({ clearable: true });
      expect(wrapper.props('clearable')).toBe(true);
    });
  });

  describe('方法测试', () => {
    it('handleChangeTenant 方法应该存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.handleChangeTenant).toBe('function');
    });

    it('handleClearTenant 方法应该存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.handleClearTenant).toBe('function');
    });
  });

  describe('边界条件', () => {
    it('空 props 应该正常渲染', () => {
      wrapper = createWrapper({});
      expect(wrapper.exists()).toBe(true);
    });
  });
});
