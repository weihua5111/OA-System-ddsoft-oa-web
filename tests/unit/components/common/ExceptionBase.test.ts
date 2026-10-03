/**
 * ExceptionBase 组件单元测试
 * @description 异常页面基础组件
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ExceptionBase from '@/components/common/exception-base.vue';

vi.mock('@/hooks/common/router', () => ({
  useRouterPush: () => ({
    routerPushByKey: vi.fn()
  })
}));

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

describe('ExceptionBase 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(ExceptionBase, {
      props: {
        type: '404',
        ...props
      },
      global: {
        stubs: {
          'n-button': {
            template: '<button class="n-button" @click="$emit(\'click\')"><slot /></button>',
            props: ['type']
          },
          'svg-icon': {
            template: '<span class="svg-icon"></span>',
            props: ['icon', 'local-icon']
          }
        },
        mocks: {
          useRouterPush: () => ({
            routerPushByKey: vi.fn()
          })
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

  describe('基础渲染测试', () => {
    it('组件正常挂载', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('渲染图标', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.svg-icon').exists()).toBe(true);
    });

    it('渲染返回主页按钮', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.n-button').exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('type 默认 404', () => {
      wrapper = createWrapper();
      expect(wrapper.props('type')).toBe('404');
    });

    it('接受 type 为 403', () => {
      wrapper = createWrapper({ type: '403' });
      expect(wrapper.props('type')).toBe('403');
    });

    it('接受 type 为 500', () => {
      wrapper = createWrapper({ type: '500' });
      expect(wrapper.props('type')).toBe('500');
    });
  });

  describe('计算属性测试', () => {
    it('icon 计算属性存在', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.icon).toBeDefined();
    });

    it('type 为 404 时 icon 为 not-found', () => {
      wrapper = createWrapper({ type: '404' });
      expect(wrapper.vm.icon).toBe('not-found');
    });

    it('type 为 403 时 icon 为 no-permission', () => {
      wrapper = createWrapper({ type: '403' });
      expect(wrapper.vm.icon).toBe('no-permission');
    });

    it('type 为 500 时 icon 为 service-error', () => {
      wrapper = createWrapper({ type: '500' });
      expect(wrapper.vm.icon).toBe('service-error');
    });
  });
});
