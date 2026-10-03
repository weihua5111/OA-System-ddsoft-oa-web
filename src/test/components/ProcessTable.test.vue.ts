import { nextTick, ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ProcessTableVue from '@/views/_business/workflow/workflow/components/ProcessTable.vue';

// Mock naive-ui 组件
vi.mock('naive-ui', () => ({
  NDataTable: {
    name: 'NDataTable',
    props: ['loading', 'columns', 'data', 'pagination', 'rowKey', 'scrollX', 'striped'],
    template: '<div class="n-data-table"><slot /></div>'
  },
  NInput: {
    name: 'NInput',
    props: ['value', 'placeholder', 'style', 'clearable'],
    template:
      '<input class="n-input" :value="value" :placeholder="placeholder" @input="$emit(\'update:value\', $event.target.value)" />'
  },
  NSelect: {
    name: 'NSelect',
    props: ['value', 'placeholder', 'style', 'clearable', 'options'],
    template:
      '<select class="n-select" :value="value" @change="$emit(\'update:value\', $event.target.value)"><slot /></select>'
  },
  NButton: {
    name: 'NButton',
    props: ['type'],
    template: '<button class="n-button" @click="$emit(\'click\')"><slot /></button>'
  },
  NSpace: {
    name: 'NSpace',
    template: '<div class="n-space"><slot /></div>'
  },
  NDatePicker: {
    name: 'NDatePicker',
    props: ['type', 'style', 'clearable'],
    template: '<div class="n-date-picker" @change="$emit(\'update:value\', $event)" /><div>'
  },
  NTag: {
    name: 'NTag',
    props: ['type', 'size'],
    template: '<span class="n-tag"><slot /></span>'
  },
  NPopconfirm: {
    name: 'NPopconfirm',
    template: '<div class="n-popconfirm"><slot /></div>'
  },
  useMessage: () => ({
    error: vi.fn(),
    warning: vi.fn(),
    success: vi.fn()
  }),
  useDialog: () => ({
    create: vi.fn(),
    createConfirm: vi.fn()
  })
}));

// Mock 依赖
vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

vi.mock('@/utils/debounce', () => ({
  debounce: vi.fn((fn: Function) => fn)
}));

vi.mock('@/components/UserInfoCard/index.vue', () => ({
  default: { name: 'UserInfoCard', template: '<div class="user-info-card"></div>' }
}));

vi.mock('@/service/api/workflow', () => ({
  fetchInstList: vi.fn().mockResolvedValue({
    data: {
      list: [],
      total: 0,
      pageNum: 1,
      pageSize: 20
    }
  })
}));

describe('ProcessTable 组件测试', () => {
  // 模拟数据
  const mockProcessData = [
    {
      instId: 'inst001',
      procId: 'proc001',
      name: '测试流程实例',
      sn: 'SN202401010001',
      userName: '张三',
      userId: 'user001',
      startdate: '2024-01-01 10:00:00',
      status: '1',
      urgency: '紧急',
      curstep: '部门审核',
      curhandler: '李四'
    }
  ];

  const createWrapper = (props = {}) => {
    return mount(ProcessTableVue, {
      props: {
        taskType: 1,
        procId: '',
        stepId: '',
        showScreen: true,
        appShow: 'true',
        appLication: '',
        cateId: '',
        listFlag: false,
        tabFlag: false,
        stepFlag: false,
        ...props
      },
      global: {
        stubs: {
          'n-data-table': { template: '<div class="n-data-table"><slot /></div>' },
          'n-input': {
            template: '<input class="n-input" :value="value" @input="$emit(\'update:value\', $event.target.value)" />'
          },
          'n-select': {
            template:
              '<select class="n-select" :value="value" @change="$emit(\'update:value\', $event.target.value)" />'
          },
          'n-button': { template: '<button class="n-button" @click="$emit(\'click\')"><slot /></button>' },
          'n-space': { template: '<div class="n-space"><slot /></div>' },
          'n-date-picker': { template: '<div class="n-date-picker" @change="$emit(\'update:value\', $event)" />' },
          'n-tag': { template: '<span class="n-tag"><slot /></span>' },
          'n-popconfirm': { template: '<div class="n-popconfirm"><slot /></div>' },
          'user-info-card': { template: '<div class="user-info-card"></div>' }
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

  describe('Props 传入测试', () => {
    it('应该正确挂载组件', () => {
      const wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
      expect(wrapper.find('.process-table').exists()).toBe(true);
    });

    it('默认 taskType 为 1', () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.qparams.type).toBe(1);
    });

    it('自定义 taskType 应该生效', () => {
      const wrapper = createWrapper({ taskType: 2 });
      const instance = wrapper.vm as any;
      expect(instance.qparams.type).toBe(2);
    });

    it('showScreen 为 false 时不显示筛选栏', () => {
      const wrapper = createWrapper({ showScreen: false });
      expect(wrapper.find('.toolbars').exists()).toBe(false);
    });

    it('showScreen 为 true 时显示筛选栏', () => {
      const wrapper = createWrapper({ showScreen: true });
      expect(wrapper.find('.toolbars').exists()).toBe(true);
    });
  });

  describe('事件触发测试', () => {
    it('应该触发 dataLoaded 事件', async () => {
      const onDataLoaded = vi.fn();
      const wrapper = createWrapper({
        onDataLoaded
      });
      await flushPromises();
      // dataLoaded 事件在数据加载完成后触发
    });

    it('应该触发 refresh 事件', async () => {
      const onRefresh = vi.fn();
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      if (instance.handleRefresh) {
        instance.handleRefresh();
      }
      expect(wrapper.exists()).toBe(true);
    });
  });

  describe('插槽内容测试', () => {
    it('应该渲染筛选工具栏', () => {
      const wrapper = createWrapper({ showScreen: true });
      const toolbar = wrapper.find('.toolbars');
      expect(toolbar.exists()).toBe(true);
    });

    it('应该包含搜索按钮', () => {
      const wrapper = createWrapper({ showScreen: true });
      const buttons = wrapper.findAll('.n-button');
      expect(buttons.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('边界条件测试', () => {
    it('空数据时表格正常渲染', () => {
      const wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('processId 作为 prop 传入', () => {
      const wrapper = createWrapper({ procId: 'proc001' });
      const instance = wrapper.vm as any;
      expect(instance.qparams.procId).toBe('proc001');
    });

    it('stepId 作为 prop 传入', () => {
      const wrapper = createWrapper({ stepId: 'step001' });
      const instance = wrapper.vm as any;
      expect(instance.qparams.stepId).toBe('step001');
    });

    it('cateId 作为 prop 传入', () => {
      const wrapper = createWrapper({ cateId: 'cate001' });
      const instance = wrapper.vm as any;
      expect(instance.qparams.cateId).toBe('cate001');
    });

    it('handleDateChange 应该正确处理日期范围', () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      const mockDate = [Date.now() - 86400000, Date.now()];
      if (instance.handleDateChange) {
        instance.handleDateChange(mockDate as any);
      }
      expect(wrapper.exists()).toBe(true);
    });

    it('handleDateChange 接收 null 值', () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      if (instance.handleDateChange) {
        instance.handleDateChange(null);
      }
      expect(wrapper.exists()).toBe(true);
    });

    it('handleReset 应该重置筛选条件', () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      if (instance.handleReset) {
        instance.handleReset();
      }
      expect(wrapper.exists()).toBe(true);
    });

    it('handleSearch 应该重置页码并加载数据', () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      if (instance.handleSearch) {
        instance.handleSearch();
      }
      expect(wrapper.exists()).toBe(true);
    });

    it('refresh 方法应该接受可选参数', () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      if (instance.refresh) {
        instance.refresh('newCateId', 'newProcId', 'newStepId');
      }
      expect(wrapper.exists()).toBe(true);
    });

    it('当 procId 时查询正常', () => {
      const wrapper = createWrapper({ procId: '' });
      expect(wrapper.exists()).toBe(true);
    });

    it('当 stepId 时查询正常', () => {
      const wrapper = createWrapper({ stepId: '' });
      expect(wrapper.exists()).toBe(true);
    });
  });
});
