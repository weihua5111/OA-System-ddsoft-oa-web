import { nextTick, reactive, ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import HomeIndexVue from '@/views/home/index.vue';

// Mock naive-ui
vi.mock('naive-ui', () => ({
  NSpace: {
    name: 'NSpace',
    props: ['vertical', 'size'],
    template: '<div class="n-space"><slot /></div>'
  },
  NCard: {
    name: 'NCard',
    props: ['bordered', 'class'],
    template: '<div class="n-card"><slot /></div>'
  },
  NGrid: {
    name: 'NGrid',
    props: ['cols', 'x-gap', 'y-gap', 'responsive', 'item-responsive'],
    template: '<div class="n-grid"><slot /></div>'
  },
  NGi: {
    name: 'NGi',
    props: ['span'],
    template: '<div class="n-gi"><slot /></div>'
  },
  NAlert: {
    name: 'NAlert',
    props: ['type', 'title'],
    template: '<div class="n-alert"><slot /></div>'
  },
  NA: {
    name: 'NA',
    props: ['href', 'target', 'rel'],
    template: '<a class="n-a" :href="href"><slot /></a>'
  }
}));

// Mock components
vi.mock('@/store/modules/app', () => ({
  useAppStore: () => ({
    isMobile: false
  })
}));

describe('Home 组件测试', () => {
  const createWrapper = () => {
    return mount(HomeIndexVue, {
      global: {
        stubs: {
          'n-space': { template: '<div class="n-space"><slot /></div>' },
          'n-card': { template: '<div class="n-card"><slot /></div>' },
          'n-grid': { template: '<div class="n-grid"><slot /></div>' },
          'n-gi': { template: '<div class="n-gi"><slot /></div>' },
          'n-alert': { template: '<div class="n-alert"><slot /></div>' },
          'n-a': { template: '<a class="n-a"><slot /></a>' },
          'header-banner': { template: '<div class="header-banner"></div>' },
          'card-data': { template: '<div class="card-data"></div>' },
          'line-chart': { template: '<div class="line-chart"></div>' },
          'pie-chart': { template: '<div class="pie-chart"></div>' },
          'project-news': { template: '<div class="project-news"></div>' },
          'creativity-banner': { template: '<div class="creativity-banner"></div>' }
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
      expect(wrapper.find('.n-space').exists()).toBe(true);
    });

    it('应该渲染警告提示', () => {
      const wrapper = createWrapper();
      expect(wrapper.find('.n-alert').exists()).toBe(true);
    });

    it('应该渲染头部横幅', () => {
      const wrapper = createWrapper();
      expect(wrapper.find('.header-banner').exists()).toBe(true);
    });

    it('应该渲染数据卡片', () => {
      const wrapper = createWrapper();
      expect(wrapper.find('.card-data').exists()).toBe(true);
    });

    it('应该渲染网格布局', () => {
      const wrapper = createWrapper();
      expect(wrapper.find('.n-grid').exists()).toBe(true);
    });
  });

  describe('图表组件测试', () => {
    it('应该渲染折线图', () => {
      const wrapper = createWrapper();
      expect(wrapper.find('.line-chart').exists()).toBe(true);
    });

    it('应该渲染饼图', () => {
      const wrapper = createWrapper();
      expect(wrapper.find('.pie-chart').exists()).toBe(true);
    });

    it('应该渲染项目新闻', () => {
      const wrapper = createWrapper();
      expect(wrapper.find('.project-news').exists()).toBe(true);
    });

    it('应该渲染创意横幅', () => {
      const wrapper = createWrapper();
      expect(wrapper.find('.creativity-banner').exists()).toBe(true);
    });
  });

  describe('间距计算测试', () => {
    it('gap 应该基于 isMobile 计算', () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.gap).toBe(16);
    });
  });

  describe('组件渲染结构测试', () => {
    it('应该有多个 n-gi 组件', () => {
      const wrapper = createWrapper();
      const gis = wrapper.findAll('.n-gi');
      expect(gis.length).toBeGreaterThanOrEqual(4);
    });
  });
});
