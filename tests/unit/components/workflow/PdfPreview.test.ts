/**
 * PdfPreview 组件单元测试
 * @description PDF预览组件
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PdfPreview from '@/components/workflow/PdfPreview.vue';

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

describe('PdfPreview 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(PdfPreview, {
      props: {
        url: '',
        title: '',
        ...props
      },
      global: {
        stubs: {
          'n-modal': {
            template: '<div class="n-modal"><slot /></div>',
            props: ['show', 'preset', 'title']
          },
          'n-button': {
            template: '<button class="n-button"><slot /></button>',
            props: ['type']
          },
          'n-space': {
            template: '<div class="n-space"><slot /></div>'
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

  describe('基础渲染测试', () => {
    it('组件正常挂载', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('url 默认空字符串', () => {
      wrapper = createWrapper();
      expect(wrapper.props('url')).toBe('');
    });

    it('title 默认空字符串', () => {
      wrapper = createWrapper();
      expect(wrapper.props('title')).toBe('');
    });

    it('接受 url', () => {
      wrapper = createWrapper({ url: '/files/test.pdf' });
      expect(wrapper.props('url')).toBe('/files/test.pdf');
    });

    it('接受 title', () => {
      wrapper = createWrapper({ title: '测试文档' });
      expect(wrapper.props('title')).toBe('测试文档');
    });
  });
});
