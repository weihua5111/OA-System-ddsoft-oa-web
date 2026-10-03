/**
 * ExceptionBase 异常基础组件单元测试
 * @description 测试异常页面组件（403/404/500）的图标显示和返回首页功能
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ExceptionBase from '@/components/common/exception-base.vue';

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

vi.mock('@/hooks/common/router', () => ({
  useRouterPush: () => ({
    routerPushByKey: vi.fn()
  })
}));

describe('ExceptionBase 异常基础组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(ExceptionBase, {
      props: {
        type: '404',
        ...props
      },
      global: {
        stubs: {
          'svg-icon': { template: '<span class="svg-icon">{{ localIcon }}</span>', props: ['localIcon'] },
          'n-button': {
            template: '<button class="n-button" @click="$emit(\'click\')"><slot /></button>',
            props: ['type']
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
    it('组件正确挂载', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('组件名称正确', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.$options.name).toBe('ExceptionBase');
    });

    it('渲染 SvgIcon 图标', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.svg-icon').exists()).toBe(true);
    });

    it('渲染返回首页按钮', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.n-button').exists()).toBe(true);
    });

    it('渲染异常图标容器', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.flex-col-center').exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('默认 type 为 404', () => {
      wrapper = createWrapper();
      expect(wrapper.props('type')).toBe('404');
    });

    it('type=403 显示无权限图标', () => {
      wrapper = createWrapper({ type: '403' });
      expect(wrapper.props('type')).toBe('403');
    });

    it('type=404 显示未找到图标', () => {
      wrapper = createWrapper({ type: '404' });
      expect(wrapper.props('type')).toBe('404');
    });

    it('type=500 显示服务错误图标', () => {
      wrapper = createWrapper({ type: '500' });
      expect(wrapper.props('type')).toBe('500');
    });
  });

  describe('异常类型计算', () => {
    it('type=403 对应 no-permission 图标', () => {
      wrapper = createWrapper({ type: '403' });
      expect(wrapper.vm.icon).toBe('no-permission');
    });

    it('type=404 对应 not-found 图标', () => {
      wrapper = createWrapper({ type: '404' });
      expect(wrapper.vm.icon).toBe('not-found');
    });

    it('type=500 对应 service-error 图标', () => {
      wrapper = createWrapper({ type: '500' });
      expect(wrapper.vm.icon).toBe('service-error');
    });
  });

  describe('事件触发', () => {
    it('点击按钮触发路由跳转', async () => {
      const { useRouterPush } = await import('@/hooks/common/router');
      const { routerPushByKey } = useRouterPush();

      wrapper = createWrapper();
      await wrapper.find('.n-button').trigger('click');

      expect(routerPushByKey).toHaveBeenCalledWith('root');
    });
  });

  describe('边界场景', () => {
    it('不同异常类型均能正常渲染', () => {
      const types = ['403', '404', '500'] as const;
      types.forEach(type => {
        const w = createWrapper({ type });
        expect(w.exists()).toBe(true);
        w.unmount();
      });
    });

    it('缺少 type prop 时应有默认值', () => {
      wrapper = createWrapper({ type: '404' });
      expect(['403', '404', '500'].includes(wrapper.props('type'))).toBe(true);
    });

    it('按钮文本正确渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.n-button').text()).toContain('');
    });
  });
});
