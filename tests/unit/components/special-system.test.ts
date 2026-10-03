import { nextTick, reactive, ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SpecialSystemVue from '@/views/specialSystem/index.vue';

// Mock naive-ui
vi.mock('naive-ui', () => ({
  NCard: {
    name: 'NCard',
    props: ['bordered', 'hoverable'],
    template: '<div class="n-card"><slot /><slot name="header" /></div>'
  },
  NCarousel: {
    name: 'NCarousel',
    props: ['effect', 'interval', 'autoplay', 'show-arrow'],
    template: '<div class="n-carousel"><slot /></div>'
  },
  NCarouselItem: {
    name: 'NCarouselItem',
    template: '<div class="n-carousel-item"><slot /></div>'
  },
  NTabs: {
    name: 'NTabs',
    props: ['value', 'type'],
    template: '<div class="n-tabs"><slot /></div>'
  },
  NTabPane: {
    name: 'NTabPane',
    props: ['name', 'tab'],
    template: '<div class="n-tab-pane"><slot /></div>'
  },
  NGrid: {
    name: 'NGrid',
    props: ['cols', 'x-gap', 'y-gap'],
    template: '<div class="n-grid"><slot /></div>'
  },
  NGi: {
    name: 'NGi',
    props: ['span'],
    template: '<div class="n-gi"><slot /></div>'
  },
  NSpin: {
    name: 'NSpin',
    props: ['show'],
    template: '<div class="n-spin"><slot /></div>'
  },
  NEmpty: {
    name: 'NEmpty',
    props: ['description'],
    template: '<div class="n-empty"></div>'
  },
  NImage: {
    name: 'NImage',
    props: ['src', 'alt', 'object-fit', 'preview-disabled'],
    template: '<img class="n-image" />'
  },
  NIcon: {
    name: 'NIcon',
    template: '<span class="n-icon"><slot /></span>'
  },
  NButton: {
    name: 'NButton',
    props: ['type', 'size'],
    template: '<button class="n-button" @click="$emit(\'click\')"><slot /></button>'
  },
  NTag: {
    name: 'NTag',
    props: ['type', 'size', 'round'],
    template: '<span class="n-tag"><slot /></span>'
  },
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn()
  })
}));

// Mock API
vi.mock('@/service/api/specialSystem', () => ({
  getServiceSpecialList: vi.fn().mockResolvedValue([]),
  filterSpecialsByPermission: vi.fn().mockImplementation(data => data)
}));

describe('SpecialSystem 组件测试', () => {
  const createWrapper = () => {
    return mount(SpecialSystemVue, {
      global: {
        stubs: {
          'n-card': { template: '<div class="n-card"><slot /><slot name="header" /></div>' },
          'n-carousel': { template: '<div class="n-carousel"><slot /></div>' },
          'n-carousel-item': { template: '<div class="n-carousel-item"><slot /></div>' },
          'n-tabs': { template: '<div class="n-tabs"><slot /></div>' },
          'n-tab-pane': { template: '<div class="n-tab-pane"><slot /></div>' },
          'n-grid': { template: '<div class="n-grid"><slot /></div>' },
          'n-gi': { template: '<div class="n-gi"><slot /></div>' },
          'n-spin': { template: '<div class="n-spin"><slot /></div>' },
          'n-empty': { template: '<div class="n-empty"></div>' },
          'n-image': { template: '<img class="n-image" />' },
          'n-icon': { template: '<span class="n-icon"><slot /></span>' },
          'n-button': { template: '<button class="n-button"><slot /></button>' },
          'n-tag': { template: '<span class="n-tag"><slot /></span>' },
          icon: { template: '<span class="icon"></span>' }
        }
      }
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('组件挂载测试', () => {
    it('应该正确挂载组件', () => {
      const wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
      expect(wrapper.find('.special-system-container').exists()).toBe(true);
    });

    it('应该渲染轮播图卡片', () => {
      const wrapper = createWrapper();
      expect(wrapper.find('.banner-card').exists()).toBe(true);
    });

    it('应该渲染内容卡片', () => {
      const wrapper = createWrapper();
      expect(wrapper.find('.content-card').exists()).toBe(true);
    });
  });

  describe('组件名称测试', () => {
    it('组件应该有正确的名称', () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.$options.name).toBe('SpecialSystemIndex');
    });
  });

  describe('状态初始化测试', () => {
    it('loading 初始为 false', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.loading).toBe(false);
    });

    it('specialLoading 初始为 false', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.specialLoading).toBe(false);
    });

    it('activeTab 初始为 all', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.activeTab).toBe('all');
    });

    it('specialData 初始为空数组', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(Array.isArray(instance.specialData)).toBe(true);
    });

    it('relatedSpecials 初始为空数组', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(Array.isArray(instance.relatedSpecials)).toBe(true);
    });
  });

  describe('分类标签测试', () => {
    it('tabList 应该有 3 个标签', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.tabList.length).toBe(3);
    });

    it('tabList 包含推荐、最新、热门', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.tabList[0].value).toBe('recommend');
      expect(instance.tabList[1].value).toBe('latest');
      expect(instance.tabList[2].value).toBe('hot');
    });
  });

  describe('轮播图测试', () => {
    it('bannerList 应该有 3 个轮播项', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.bannerList.length).toBe(3);
    });

    it('每个轮播项应该有 id 和 cover', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      instance.bannerList.forEach((banner: any) => {
        expect(banner).toHaveProperty('id');
        expect(banner).toHaveProperty('cover');
      });
    });
  });

  describe('辅助方法测试', () => {
    it('getTypeTag 应该返回正确的标签配置', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.getTypeTag('recommend')).toEqual({ label: '推荐', type: 'success' });
      expect(instance.getTypeTag('latest')).toEqual({ label: '最新', type: 'info' });
      expect(instance.getTypeTag('hot')).toEqual({ label: '热门', type: 'warning' });
    });

    it('getTypeTag 无效类型返回 null', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.getTypeTag('invalid')).toBeNull();
    });

    it('getLabels 应该返回标签数组', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      const item = { labelOne: '前端', labelTwo: 'Vue', labelTree: '实战' };
      const labels = instance.getLabels(item);
      expect(labels).toContain('前端');
      expect(labels).toContain('Vue');
      expect(labels).toContain('实战');
    });

    it('getLabels 空项返回空数组', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      const labels = instance.getLabels({});
      expect(labels).toEqual([]);
    });
  });

  describe('计算属性测试', () => {
    it('allSpecials 应该返回权限过滤后的专题', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      const result = instance.allSpecials;
      expect(Array.isArray(result)).toBe(true);
    });
  });

  describe('方法测试', () => {
    it('filterByType 应该按类型筛选', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      instance.specialData = [
        { id: '1', type: 'recommend' },
        { id: '2', type: 'latest' },
        { id: '3', type: 'hot' }
      ];
      const result = instance.filterByType('recommend');
      expect(result.length).toBe(1);
      expect(result[0].type).toBe('recommend');
    });
  });
});
