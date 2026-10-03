import { nextTick, reactive, ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PersonnelIndexVue from '@/views/personnelManagement/index.vue';

// Mock naive-ui
vi.mock('naive-ui', () => ({
  NCard: {
    name: 'NCard',
    props: ['bordered', 'hoverable', 'title'],
    template: '<div class="n-card"><slot /><slot name="header-extra" /></div>'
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
  NIcon: {
    name: 'NIcon',
    template: '<span class="n-icon"></span>'
  },
  NTag: {
    name: 'NTag',
    props: ['type', 'size', 'bordered'],
    template: '<span class="n-tag"><slot /></span>'
  },
  NButton: {
    name: 'NButton',
    props: ['text', 'type', 'size'],
    template: '<button class="n-button" @click="$emit(\'click\')"><slot /></button>'
  },
  NStatistic: {
    name: 'NStatistic',
    props: ['label', 'value'],
    template: '<div class="n-statistic"></div>'
  },
  NEmpty: {
    name: 'NEmpty',
    props: ['description'],
    template: '<div class="n-empty"></div>'
  },
  NSpin: {
    name: 'NSpin',
    props: ['show'],
    template: '<div class="n-spin"><slot /></div>'
  },
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn()
  })
}));

// Mock API
vi.mock('@/service/api/modules/personnel', () => ({
  fetchEmployeeStats: vi.fn().mockResolvedValue({ data: {} }),
  fetchPersonnelStats: vi.fn().mockResolvedValue({ data: { trialCount: 0, totalCount: 0 } })
}));

describe('PersonnelManagement 组件测试', () => {
  const createWrapper = () => {
    return mount(PersonnelIndexVue, {
      global: {
        stubs: {
          'n-card': { template: '<div class="n-card"><slot /><slot name="header-extra" /></div>' },
          'n-grid': { template: '<div class="n-grid"><slot /></div>' },
          'n-gi': { template: '<div class="n-gi"><slot /></div>' },
          'n-icon': { template: '<span class="n-icon"></span>' },
          'n-tag': { template: '<span class="n-tag"><slot /></span>' },
          'n-button': { template: '<button class="n-button"><slot /></button>' },
          'n-statistic': { template: '<div class="n-statistic"></div>' },
          'n-empty': { template: '<div class="n-empty"></div>' },
          'n-spin': { template: '<div class="n-spin"><slot /></div>' }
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
      expect(wrapper.find('.personnel-index-container').exists()).toBe(true);
    });

    it('应该渲染页面标题', () => {
      const wrapper = createWrapper();
      expect(wrapper.find('.page-header').exists()).toBe(true);
    });

    it('应该渲染统计卡片区域', () => {
      const wrapper = createWrapper();
      expect(wrapper.find('.core-stats-grid').exists()).toBe(true);
    });

    it('应该渲染主网格区域', () => {
      const wrapper = createWrapper();
      expect(wrapper.find('.main-grid').exists()).toBe(true);
    });
  });

  describe('状态初始化测试', () => {
    it('loading 初始为 false', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.loading).toBe(false);
    });

    it('activeTab 初始为 overview', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.activeTab).toBe('overview');
    });

    it('personnelStats 应该有默认值', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.personnelStats).toBeDefined();
      expect(instance.personnelStats.trialCount).toBe(0);
    });

    it('reminders 初始应该有数据', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(Array.isArray(instance.reminders)).toBe(true);
    });
  });

  describe('菜单选项测试', () => {
    it('menuOptions 应该有 3 个选项', () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.menuOptions.length).toBe(3);
    });

    it('每个菜单选项应该有必要的属性', () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      const menuItem = instance.menuOptions[0];
      expect(menuItem).toHaveProperty('label');
      expect(menuItem).toHaveProperty('key');
      expect(menuItem).toHaveProperty('icon');
      expect(menuItem).toHaveProperty('path');
    });

    it('菜单选项路径应该正确', () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.menuOptions[0].path).toBe('/personnel/archives');
      expect(instance.menuOptions[1].path).toBe('/personnel/wages');
      expect(instance.menuOptions[2].path).toBe('/personnel/contract');
    });
  });

  describe('方法测试', () => {
    it('navigateTo 应该调用 router.push', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      instance.navigateTo('/personnel/archives');
      expect(instance.router.push).toHaveBeenCalled();
    });
  });

  describe('统计数据测试', () => {
    it('统计数据卡片应该有 4 个', () => {
      const wrapper = createWrapper();
      const statCards = wrapper.findAll('.stat-card');
      expect(statCards.length).toBe(4);
    });

    it('统计数据内容应该包含人员信息', () => {
      const wrapper = createWrapper();
      expect(wrapper.find('.stat-label').exists()).toBe(true);
    });
  });

  describe('快捷入口测试', () => {
    it('快捷入口应该有 3 个', () => {
      const wrapper = createWrapper();
      const shortcuts = wrapper.findAll('.shortcut-item');
      expect(shortcuts.length).toBe(3);
    });

    it('快捷入口应该可点击', () => {
      const wrapper = createWrapper();
      const shortcut = wrapper.find('.shortcut-item');
      expect(shortcut.exists()).toBe(true);
    });
  });

  describe('提醒消息测试', () => {
    it('应该渲染提醒卡片', () => {
      const wrapper = createWrapper();
      expect(wrapper.find('.reminder-card').exists()).toBe(true);
    });

    it('提醒项应该有状态样式', () => {
      const wrapper = createWrapper();
      const dots = wrapper.findAll('.reminder-dot');
      expect(dots.length).toBeGreaterThan(0);
    });
  });
});
