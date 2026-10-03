/**
 * WordExport 组件单元测试
 * @description Word导出组件
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import WordExport from '@/components/workflow/WordExport.vue';

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

vi.mock('@/service/api/workflow', () => ({
  fetchExportWord: vi.fn().mockResolvedValue({ code: 200, data: 'blob' })
}));

describe('WordExport 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(WordExport, {
      props: {
        instanceId: '',
        templateId: '',
        ...props
      },
      global: {
        stubs: {
          'n-button': {
            template: '<button class="n-button"><slot /></button>',
            props: ['type', 'loading']
          },
          'n-modal': {
            template: '<div class="n-modal"></div>',
            props: ['show', 'preset']
          }
        },
        mocks: {
          useMessage: () => ({
            success: vi.fn(),
            error: vi.fn(),
            warning: vi.fn(),
            info: vi.fn()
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
  });

  describe('Props 验证', () => {
    it('instanceId 默认空字符串', () => {
      wrapper = createWrapper();
      expect(wrapper.props('instanceId')).toBe('');
    });

    it('接受 instanceId', () => {
      wrapper = createWrapper({ instanceId: 'inst-001' });
      expect(wrapper.props('instanceId')).toBe('inst-001');
    });
  });
});
