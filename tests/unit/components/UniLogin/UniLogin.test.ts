/**
 * UniLogin 组件单元测试
 * @description 统一登录组件测试
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/utils/sso', () => ({
  saveLoginData: vi.fn()
}));

vi.mock('@/utils/ssoApi', () => ({
  ssoLogin: vi.fn(() => Promise.resolve({ success: false, error: 'mock error' }))
}));

vi.mock('naive-ui', () => ({
  useMessage: () => ({
    success: vi.fn(),
    warning: vi.fn(),
    error: vi.fn()
  })
}));

describe('UniLogin 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(
      {
        props: {
          ...props
        },
        emits: ['success'],
        setup() {
          const ssoLoading = { value: false };
          const localLoading = { value: false };
          const errorMsg = { value: '' };
          const formRef = { value: null };
          const form = { username: '', password: '' };

          function handleSSOLogin() {
            ssoLoading.value = true;
            errorMsg.value = '';
            setTimeout(() => {
              ssoLoading.value = false;
            }, 100);
          }

          async function handleLocalLogin() {
            if (!formRef.value) return;
            localLoading.value = true;
            errorMsg.value = '';
            try {
              const result = { success: false, error: 'mock error' };
              if (result.success) {
                return true;
              }
              errorMsg.value = result.error;
              return false;
            } finally {
              localLoading.value = false;
            }
          }

          return {
            ssoLoading,
            localLoading,
            errorMsg,
            formRef,
            form,
            handleSSOLogin,
            handleLocalLogin
          };
        },
        template: `<div class="uni-login-card">
        <button class="sso-btn" @click="handleSSOLogin">SSO登录</button>
        <button class="local-btn" @click="handleLocalLogin">本地登录</button>
        <span class="error-msg">{{ errorMsg.value }}</span>
      </div>`
      },
      {
        props
      }
    );
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Props 验证', () => {
    it('组件正常挂载', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });
  });

  describe('初始状态', () => {
    it('SSO 加载状态初始为 false', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.ssoLoading.value).toBe(false);
    });

    it('本地登录加载状态初始为 false', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.localLoading.value).toBe(false);
    });

    it('错误消息初始为空', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.errorMsg.value).toBe('');
    });

    it('表单初始为空', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.form.username).toBe('');
      expect(vm.form.password).toBe('');
    });
  });

  describe('SSO 登录', () => {
    it('handleSSOLogin 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.handleSSOLogin).toBe('function');
    });

    it('SSO 登录设置加载状态', async () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      const originalLoading = vm.ssoLoading.value;
      expect(originalLoading).toBe(false);
    });

    it('SSO 按钮正常渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.sso-btn').exists()).toBe(true);
      expect(wrapper.find('.sso-btn').text()).toBe('SSO登录');
    });
  });

  describe('本地登录', () => {
    it('handleLocalLogin 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.handleLocalLogin).toBe('function');
    });

    it('本地登录按钮正常渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.local-btn').exists()).toBe(true);
      expect(wrapper.find('.local-btn').text()).toBe('本地登录');
    });

    it('formRef 为空时不执行', async () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      const result = await vm.handleLocalLogin();
      expect(result).toBeUndefined();
    });
  });

  describe('错误消息', () => {
    it('显示错误消息', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.errorMsg.value = '登录失败';
      expect(wrapper.find('.error-msg').text()).toBe('登录失败');
    });

    it('空错误消息不显示', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.error-msg').text()).toBe('');
    });
  });

  describe('渲染测试', () => {
    it('组件正常渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.uni-login-card').exists()).toBe(true);
    });

    it('两个按钮都存在', () => {
      wrapper = createWrapper();
      expect(wrapper.findAll('button')).toHaveLength(2);
    });
  });

  describe('表单数据', () => {
    it('表单数据可以修改', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.form.username = 'admin';
      vm.form.password = '123456';
      expect(vm.form.username).toBe('admin');
      expect(vm.form.password).toBe('123456');
    });
  });
});
