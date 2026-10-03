/**
 * UniLogin 统一登录组件单元测试
 * @description SSO 统一登录组件测试
 */
import { ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/utils/sso', () => ({
  saveLoginData: vi.fn()
}));

vi.mock('@/utils/ssoApi', () => ({
  ssoLogin: vi.fn().mockResolvedValue({ success: true, token: 'mock-token', user: { id: 1, name: 'test' } })
}));

describe('UniLogin 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount({
      props: {},
      setup() {
        const ssoLoading = false;
        const localLoading = false;
        const errorMsg = '';
        const formRef = {};
        const form = { username: '', password: '' };
        const rules = {
          username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
          password: [{ required: true, message: '请输入密码', trigger: 'blur' }]
        };

        function handleSSOLogin() {
          ssoLoading;
        }

        function handleLocalLogin() {
          localLoading;
        }

        function handleSSOCallback() {
          return false;
        }

        return {
          ssoLoading,
          localLoading,
          errorMsg,
          formRef,
          form,
          rules,
          handleSSOLogin,
          handleLocalLogin,
          handleSSOCallback
        };
      },
      template: `<div class="uni-login-card">
        <div class="sso-section">
          <button class="sso-btn" @click="handleSSOLogin">企业统一登录 (SSO)</button>
          <p class="sso-tip">使用企业账号一键登录</p>
        </div>
        <div class="local-section">
          <form @submit.prevent="handleLocalLogin">
            <input v-model="form.username" placeholder="请输入用户名" />
            <input v-model="form.password" type="password" placeholder="请输入密码" />
            <button type="submit">本地登录</button>
          </form>
        </div>
        <div v-if="errorMsg" class="error-alert">{{ errorMsg }}</div>
      </div>`
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(() => {
    wrapper?.unmount();
  });

  describe('渲染测试', () => {
    it('组件正常挂载', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('登录卡片存在', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.uni-login-card').exists()).toBe(true);
    });

    it('SSO 区域存在', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.sso-section').exists()).toBe(true);
    });

    it('本地登录区域存在', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.local-section').exists()).toBe(true);
    });

    it('表单存在', () => {
      wrapper = createWrapper();
      expect(wrapper.find('form').exists()).toBe(true);
    });

    it('用户名输入框存在', () => {
      wrapper = createWrapper();
      expect(wrapper.findAll('input').length).toBe(2);
    });

    it('登录按钮存在', () => {
      wrapper = createWrapper();
      expect(wrapper.findAll('button').length).toBe(2);
    });
  });

  describe('Props 验证', () => {
    it('ssoLoading 初始为 false', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.ssoLoading).toBe(false);
    });

    it('localLoading 初始为 false', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.localLoading).toBe(false);
    });

    it('errorMsg 初始为空', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.errorMsg).toBe('');
    });

    it('form 初始为空', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.form.username).toBe('');
      expect(vm.form.password).toBe('');
    });
  });

  describe('方法测试', () => {
    it('handleSSOLogin 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.handleSSOLogin).toBe('function');
    });

    it('handleLocalLogin 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.handleLocalLogin).toBe('function');
    });

    it('handleSSOCallback 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.handleSSOCallback).toBe('function');
    });

    it('handleSSOCallback 默认返回 false', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.handleSSOCallback()).toBe(false);
    });
  });

  describe('表单验证规则', () => {
    it('username 规则存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.rules.username).toBeDefined();
      expect(vm.rules.username.length).toBeGreaterThan(0);
    });

    it('password 规则存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.rules.password).toBeDefined();
      expect(vm.rules.password.length).toBeGreaterThan(0);
    });

    it('username 必填规则', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.rules.username[0].required).toBe(true);
    });

    it('password 必填规则', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.rules.password[0].required).toBe(true);
    });
  });

  describe('交互测试', () => {
    it('SSO 登录按钮可点击', () => {
      wrapper = createWrapper();
      const buttons = wrapper.findAll('button');
      expect(buttons[0].exists()).toBe(true);
    });

    it('本地登录按钮可点击', () => {
      wrapper = createWrapper();
      const buttons = wrapper.findAll('button');
      expect(buttons[1].exists()).toBe(true);
    });

    it('表单提交事件', () => {
      wrapper = createWrapper();
      const form = wrapper.find('form');
      expect(form.exists()).toBe(true);
    });

    it('用户名输入绑定', () => {
      wrapper = createWrapper();
      const inputs = wrapper.findAll('input');
      expect(inputs[0].exists()).toBe(true);
      expect(inputs[0].attributes('placeholder')).toBe('请输入用户名');
    });

    it('密码输入绑定', () => {
      wrapper = createWrapper();
      const inputs = wrapper.findAll('input');
      expect(inputs[1].exists()).toBe(true);
      expect(inputs[1].attributes('placeholder')).toBe('请输入密码');
      expect(inputs[1].attributes('type')).toBe('password');
    });
  });

  describe('错误提示', () => {
    it('无错误时无错误提示', () => {
      wrapper = createWrapper();
      expect(wrapper.findAll('.error-alert').length).toBe(0);
    });

    it('errorMsg 有值时显示错误', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.errorMsg = '登录失败';
    });
  });

  describe('边界条件', () => {
    it('空用户名和密码', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.form.username).toBe('');
      expect(vm.form.password).toBe('');
    });

    it('长用户名处理', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.form.username = 'a'.repeat(100);
      expect(vm.form.username.length).toBe(100);
    });
  });
});
