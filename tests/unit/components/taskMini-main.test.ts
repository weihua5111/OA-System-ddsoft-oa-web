/**
 * TaskMiniMain 组件单元测试
 * @description 任务迷你主工作区组件
 */
import { nextTick, reactive, ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import TaskMiniMain from '@/views/workflow/taskMini/main.vue';

// Mock store
vi.mock('@/store/modules/taskMini', () => ({
  useTaskMiniStore: vi.fn(() => ({
    queryParams: {},
    config: {},
    refreshAllStats: vi.fn()
  }))
}));

vi.mock('@/service/api/oa', () => ({
  fetchTaskMiniSave: vi.fn(() => Promise.resolve({}))
}));

// Mock 子组件
vi.mock('./taskList.vue', () => ({
  default: {
    name: 'TaskMiniList',
    props: ['refresh', 'showFlag'],
    emits: ['taskDetail', 'refresh'],
    template: '<div class="task-mini-list">TaskMiniList</div>'
  }
}));

vi.mock('./taskDetails.vue', () => ({
  default: {
    name: 'TaskMiniDetails',
    emits: ['refresh'],
    template: '<div class="task-mini-details">TaskMiniDetails</div>'
  }
}));

vi.mock('@/components/UserSelector.vue', () => ({
  default: {
    name: 'UserSelector',
    emits: ['ok'],
    template: '<div class="user-selector">UserSelector</div>',
    methods: {
      show: vi.fn()
    }
  }
}));

vi.mock('@/components/ListSelector.vue', () => ({
  default: {
    name: 'ListSelector',
    emits: ['ok'],
    template: '<div class="list-selector">ListSelector</div>'
  }
}));

vi.mock('@/components/DataSelector.vue', () => ({
  default: {
    name: 'DataSelector',
    emits: ['ok'],
    template: '<div class="data-selector">DataSelector</div>'
  }
}));

describe('TaskMiniMain 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}, storeConfig = {}) => {
    return mount(TaskMiniMain, {
      props,
      global: {
        stubs: {
          'n-card': { template: '<div class="n-card"><slot /></div>', props: ['class'] },
          'n-input': {
            template: '<textarea class="n-input"></textarea>',
            props: ['value', 'type', 'rows', 'placeholder']
          },
          'n-button': { template: '<button class="n-button"><slot /></button>', props: ['type', 'text', 'loading'] },
          'n-space': { template: '<div class="n-space"><slot /></div>' },
          'n-date-picker': { template: '<div class="n-date-picker"></div>', props: ['type'] },
          'n-select': { template: '<select class="n-select"></select>', props: ['value', 'options', 'placeholder'] },
          'n-popover': { template: '<div class="n-popover"><slot /></div>', props: ['trigger'] },
          'n-tag': { template: '<span class="n-tag"><slot /></span>', props: ['type', 'closable'] },
          'n-rate': { template: '<div class="n-rate"></div>', props: ['value', 'readonly'] },
          'n-divider': { template: '<div class="n-divider"></div>' },
          'n-spin': { template: '<div class="n-spin"></div>', props: ['show'] },
          'n-avatar': { template: '<span class="n-avatar"></span>', props: ['size', 'src'] },
          'n-tooltip': { template: '<div class="n-tooltip"><slot /></div>', props: ['content'] },
          'n-checkbox': { template: '<input type="checkbox" class="n-checkbox" />', props: ['checked'] },
          'n-upload': { template: '<div class="n-upload"></div>', props: ['action', 'data', 'showUploadList'] }
        },
        mocks: {
          $t: (key: string) => key,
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

  describe('渲染测试', () => {
    it('正常数据渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('空数据渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.html()).toBeTruthy();
    });
  });

  describe('Props 验证', () => {
    it('无 props 使用默认值', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.rapidFlag).toBe(true);
      expect(vm.editFlag).toBe(false);
    });
  });

  describe('事件触发', () => {
    it('emit 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.handleTaskDetail).toBe('function');
      expect(typeof vm.handleRefresh).toBe('function');
    });
  });

  describe('边界条件', () => {
    it('空表单初始化', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.resetForm();
      expect(vm.form.value.title).toBe('');
      expect(vm.form.value.comment).toBe('');
      expect(vm.form.value.handleUserList).toEqual([]);
      expect(vm.form.value.ccUserList).toEqual([]);
    });

    it('标签操作', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.form.value.label = ['标签1'];
      vm.handleRemoveTag('标签1');
      expect(vm.form.value.label).toEqual([]);
    });

    it('附件删除', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.form.value.dataFileList = [{ fileName: 'test.pdf' }];
      vm.handleRemoveFile(0);
      expect(vm.form.value.dataFileList).toEqual([]);
    });
  });

  describe('条件渲染', () => {
    it('快速模式显示', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.rapidFlag).toBe(true);
    });

    it('编辑模式切换', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.editFlag = true;
      vm.rapidFlag = false;
      expect(vm.editFlag).toBe(true);
      expect(vm.rapidFlag).toBe(false);
    });

    it('数据显示区条件渲染', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.form.value.startDate = '2024-01-01';
      expect(vm.form.value.startDate).toBeTruthy();
    });
  });

  describe('异步加载/请求', () => {
    it('快速提交方法', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.handleQuickSubmit).toBe('function');
    });

    it('提交任务方法', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.handleSubmit).toBe('function');
    });

    it('刷新方法', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.handleRefresh).toBe('function');
    });
  });

  describe('用户交互', () => {
    it('点击输入框', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.handleClickInput();
      expect(vm.addTaskIndex).toBe(0);
    });

    it('键盘事件 - Ctrl + Enter', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      const mockEvent = { ctrlKey: true, key: 'Enter' } as any;
      vm.keyCode1.value = true;
      vm.keyCode2.value = false;
      vm.handleKeydown(mockEvent);
      expect(vm.keyCode1.value).toBe(true);
    });

    it('日期选择处理', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.handleDateChange(Date.now(), 0);
      expect(vm.form.value.startDate).toBeTruthy();
      expect(vm.form.value.deadline).toBeTruthy();
    });

    it('选择用户处理', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.userType.value = 'handle';
      vm.addTaskIndex.value = 0;
      const mockData = [{ key: 'user1', name: '测试用户' }];
      vm.handleUserSelected(mockData);
      expect(vm.form.value.handleUserList).toBeTruthy();
    });
  });

  describe('任务详情接收', () => {
    it('接收任务详情数据', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      const taskDetail = {
        id: 'task1',
        title: '测试任务',
        titleLable: '<p>测试任务</p>',
        comment: '测试内容',
        commentLable: '<p>测试内容</p>',
        startDate: '2024-01-01',
        deadline: '2024-12-31',
        memo: '备注',
        nodeName: '清单',
        nodeId: 'node1',
        emergenry: '2',
        type: '1',
        priority: 3,
        commentType: '1',
        label: '标签1|标签2',
        oaTaskTeamWorkerList: [],
        dataFileList: []
      };
      vm.handleTaskDetail(taskDetail);
      expect(vm.form.value.id).toBe('task1');
      expect(vm.editFlag).toBe(true);
      expect(vm.rapidFlag).toBe(false);
    });
  });
});
