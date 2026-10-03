/**
 * OssUpload 组件单元测试
 * @description OSS上传组件测试
 */
import { nextTick, ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import OssUpload from '@/components/custom/oss-upload.vue';

vi.mock('@/service/api/system/oss', () => ({
  fetchGetOssListByIds: vi.fn(() => Promise.resolve({ error: null, data: [] }))
}));

vi.mock('@/components/custom/file-upload.vue', () => ({
  default: { name: 'FileUpload', template: '<div class="file-upload"></div>' }
}));

vi.mock('@sa/hooks', () => ({
  useLoading: () => ({
    loading: ref(false),
    startLoading: vi.fn(),
    endLoading: vi.fn()
  })
}));

vi.mock('@/utils/common', () => ({
  isNotNull: vi.fn(val => val != null)
}));

describe('OssUpload 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(OssUpload, {
      props: {
        value: '',
        ...props
      },
      global: {
        stubs: {
          'n-spin': { template: '<div class="n-spin"></div>', props: ['show'] },
          'file-upload': { template: '<div class="file-upload"></div>' }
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
      expect(wrapper.props('value')).toBe('');
    });

    it('自定义 props', () => {
      wrapper = createWrapper({ value: '123,456' });
      expect(wrapper.props('value')).toBe('123,456');
    });
  });

  describe('边界条件', () => {
    it('空值处理', () => {
      wrapper = createWrapper({ value: '' });
      const vm = wrapper.vm as any;
      expect(vm.fileList).toEqual([]);
    });
  });
});
