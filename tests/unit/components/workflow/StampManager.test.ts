/**
 * StampManager 组件单元测试
 * @description 印章管理组件
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import StampManager from '@/components/workflow/StampManager.vue';

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

vi.mock('@/service/api/workflow', () => ({
  fetchStampList: vi.fn().mockResolvedValue({ code: 200, data: [] }),
  fetchUploadStamp: vi.fn().mockResolvedValue({ code: 200, data: { id: 'stamp-1' } }),
  fetchDeleteStamp: vi.fn().mockResolvedValue({ code: 200 })
}));

describe('StampManager 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(StampManager, {
      props: {
        readonly: false,
        ...props
      },
      global: {
        stubs: {
          'n-card': {
            template: '<div class="n-card"><slot /></div>',
            props: ['title', 'bordered', 'size']
          },
          'n-button': {
            template: '<button class="n-button"><slot /></button>',
            props: ['type', 'size']
          },
          'n-space': {
            template: '<div class="n-space"><slot /></div>'
          },
          'n-empty': {
            template: '<div class="n-empty"></div>',
            props: ['description']
          },
          'n-image': {
            template: '<img class="n-image" />',
            props: ['src', 'previewSrc']
          },
          'n-modal': {
            template: '<div class="n-modal"></div>',
            props: ['show', 'preset']
          },
          'n-upload': {
            template: '<div class="n-upload"></div>',
            props: ['accept', 'showFileList']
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

    it('渲染 NCard', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.n-card').exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('readonly 默认 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('readonly')).toBe(false);
    });

    it('接受 readonly 为 true', () => {
      wrapper = createWrapper({ readonly: true });
      expect(wrapper.props('readonly')).toBe(true);
    });
  });
});
