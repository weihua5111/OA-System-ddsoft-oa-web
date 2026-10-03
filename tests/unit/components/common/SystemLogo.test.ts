/**
 * SystemLogo 组件单元测试
 * @description 系统 Logo 组件
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SystemLogo from '@/components/common/system-logo.vue';

describe('SystemLogo 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = () => {
    return mount(SystemLogo, {
      global: {
        stubs: {}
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
  });
});
