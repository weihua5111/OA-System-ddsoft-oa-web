/**
 * OssUpload OSS文件上传组件 测试
 * @author chenweihua
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import OssUpload from '@/components/custom/oss-upload.vue';

vi.mock('@/service/api/system/oss', () => ({
  fetchGetOssListByIds: vi.fn(() =>
    Promise.resolve({
      error: null,
      data: [
        { ossId: 1, url: 'https://example.com/1.jpg', originalName: 'file1.jpg' },
        { ossId: 2, url: 'https://example.com/2.jpg', originalName: 'file2.jpg' }
      ]
    })
  )
}));

vi.mock('@/utils/common', () => ({
  isNotNull: (val: any) => val !== null && val !== undefined
}));

vi.mock('@/components/custom/file-upload.vue', () => ({
  default: { name: 'FileUpload', props: ['fileList'], template: '<div class="file-upload-mock"></div>' }
}));

vi.mock('@sa/hooks', () => ({
  useLoading: () => ({ loading: { value: false }, startLoading: vi.fn(), endLoading: vi.fn() })
}));

vi.mock('naive-ui', () => ({
  NSpin: { template: '<div class="n-spin-mock"></div>', props: ['show'] }
}));

describe('OssUpload', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(OssUpload, {
      props: { value: '', ...props },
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

    it('FileUpload 或 NSpin 组件应该存在', () => {
      wrapper = createWrapper();
      const hasUpload = wrapper.findComponent({ name: 'FileUpload' }).exists();
      const hasSpin = wrapper.findComponent({ name: 'NSpin' }).exists();
      expect(hasUpload || hasSpin).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('value 默认值应为空字符串', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.value).toBe('');
    });

    it('应该接受自定义 value', () => {
      wrapper = createWrapper({ value: '1,2,3' });
      const vm = wrapper.vm as any;
      expect(vm.value).toBe('1,2,3');
    });

    it('应该接受空字符串 value', () => {
      wrapper = createWrapper({ value: '' });
      const vm = wrapper.vm as any;
      expect(vm.value).toBe('');
    });
  });

  describe('方法测试', () => {
    it('handleFetchOssList 方法应该存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.handleFetchOssList).toBe('function');
    });

    it('fileList 应该为数组', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(Array.isArray(vm.fileList)).toBe(true);
    });
  });

  describe('边界条件', () => {
    it('空 props 应该正常渲染', () => {
      wrapper = createWrapper({});
      expect(wrapper.exists()).toBe(true);
    });

    it('value 为特殊字符串应该正常渲染', () => {
      wrapper = createWrapper({ value: 'a,b,c' });
      expect(wrapper.exists()).toBe(true);
    });
  });
});
