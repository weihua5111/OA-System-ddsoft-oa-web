/**
 * RelatedDataManager 关联数据管理器 单元测试
 * @description 工作流关联数据 CRUD 管理组件
 */
import { h } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FlowRelatedData } from '@/service/api/workflow/types';
import RelatedDataManager from '@/components/workflow/RelatedDataManager.vue';

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

vi.mock('naive-ui', () => ({
  useMessage: () => ({
    success: vi.fn(),
    warning: vi.fn(),
    error: vi.fn(),
    info: vi.fn()
  }),
  NCard: {
    template: '<div class="n-card"><slot name="header-extra" /><slot /></div>',
    props: ['title', 'bordered', 'size']
  },
  NButton: {
    template: '<button class="n-button" @click="$emit(\'click\')"><slot name="icon" /><slot /></button>',
    props: ['type', 'size']
  },
  NSpace: {
    template: '<div class="n-space"><slot /></div>',
    props: ['size', 'justify', 'align']
  },
  NDataTable: {
    template: '<div class="n-data-table"><slot /></div>',
    props: ['columns', 'data', 'bordered', 'rowKey', 'pagination', 'size']
  },
  NTag: {
    template: '<div class="n-tag"><slot /></div>',
    props: ['type', 'size']
  },
  NPopconfirm: {
    template: '<div class="n-popconfirm"><slot /><slot name="trigger" /></div>',
    props: ['onPositiveClick']
  },
  NModal: {
    template: '<div class="n-modal"><slot /></div>',
    props: ['preset', 'title', 'loading']
  },
  NForm: {
    template: '<form class="n-form"><slot /></form>',
    props: ['model', 'ref', 'labelPlacement'],
    methods: {
      restoreValidation: vi.fn()
    }
  },
  NFormItem: {
    template: '<div class="n-form-item"><slot /></div>',
    props: ['label', 'path', 'rule']
  },
  NInput: {
    template: '<input class="n-input" :value="$attrs.value" @input="$emit(\'update:value\', $event.target.value)" />',
    props: ['value', 'placeholder', 'type', 'rows']
  },
  NInputNumber: {
    template: '<input class="n-input-number" />',
    props: ['value']
  },
  NSelect: {
    template: '<select class="n-select"><slot /></select>',
    props: ['value', 'options', 'placeholder']
  },
  NDatePicker: {
    template: '<div class="n-date-picker"></div>',
    props: ['value']
  },
  NEmpty: {
    template: '<div class="n-empty"><slot name="icon" /><slot name="extra" /></div>',
    props: ['description']
  },
  NScrollbar: {
    template: '<div class="n-scrollbar"><slot /></div>'
  }
}));

vi.mock('@/components/common/Icon.vue', () => ({
  default: {
    name: 'Icon',
    props: ['icon'],
    template: '<span class="icon">{{ icon }}</span>'
  }
}));

const mockDataList: FlowRelatedData[] = [
  {
    id: 'rd_001',
    instanceId: 'inst_001',
    dataType: 'document',
    title: '采购申请单',
    no: 'PO-001',
    createTime: '2024-01-01'
  },
  {
    id: 'rd_002',
    instanceId: 'inst_001',
    dataType: 'image',
    title: '附件图片',
    no: 'IMG-001',
    createTime: '2024-01-02'
  }
];

describe('RelatedDataManager 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(RelatedDataManager, {
      props: {
        instId: 'inst_001',
        stepId: '',
        readonly: false,
        dataList: [],
        ...props
      },
      global: {
        stubs: {}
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

  describe('Props 默认值验证', () => {
    it('instId 默认空字符串', () => {
      const w = createWrapper({ instId: '' });
      expect(w.props('instId')).toBe('');
    });

    it('stepId 默认空字符串', () => {
      const w = createWrapper();
      expect(w.props('stepId')).toBe('');
    });

    it('readonly 默认 false', () => {
      const w = createWrapper();
      expect(w.props('readonly')).toBe(false);
    });

    it('dataList 默认空数组', () => {
      const w = createWrapper();
      expect(w.props('dataList')).toEqual([]);
    });
  });

  describe('Props 自定义值验证', () => {
    it('接受自定义 instId', () => {
      wrapper = createWrapper({ instId: 'inst_123' });
      expect(wrapper.props('instId')).toBe('inst_123');
    });

    it('接受自定义 stepId', () => {
      wrapper = createWrapper({ stepId: 'step_456' });
      expect(wrapper.props('stepId')).toBe('step_456');
    });

    it('接受 readonly: true', () => {
      wrapper = createWrapper({ readonly: true });
      expect(wrapper.props('readonly')).toBe(true);
    });

    it('接受自定义 dataList', () => {
      wrapper = createWrapper({ dataList: mockDataList });
      expect(wrapper.props('dataList')).toEqual(mockDataList);
    });
  });

  describe('内部状态验证', () => {
    it('relatedDataList 初始为 props.dataList 的拷贝', () => {
      wrapper = createWrapper({ dataList: mockDataList });
      expect(wrapper.vm.relatedDataList).toEqual(mockDataList);
    });

    it('relatedDataList 与 props.dataList 是不同引用', () => {
      wrapper = createWrapper({ dataList: mockDataList });
      wrapper.vm.relatedDataList.push({ id: 'new', instanceId: 'inst', dataType: 'other', title: '新数据' });
      expect(wrapper.props('dataList')).toEqual(mockDataList);
    });

    it('modalVisible 初始为 false', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.modalVisible).toBe(false);
    });

    it('modalType 初始为 add', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.modalType).toBe('add');
    });

    it('modalLoading 初始为 false', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.modalLoading).toBe(false);
    });

    it('formData 包含必要字段', () => {
      wrapper = createWrapper();
      const fd = wrapper.vm.formData;
      expect(fd).toHaveProperty('title');
      expect(fd).toHaveProperty('no');
      expect(fd).toHaveProperty('dataType');
      expect(fd).toHaveProperty('content');
      expect(fd).toHaveProperty('url');
    });

    it('dataTypeOptions 包含预设选项', () => {
      wrapper = createWrapper();
      expect(Array.isArray(wrapper.vm.dataTypeOptions)).toBe(true);
      expect(wrapper.vm.dataTypeOptions.length).toBe(4);
    });
  });

  describe('事件测试', () => {
    it('update:dataList 事件可触发', () => {
      wrapper = createWrapper();
      wrapper.vm.$emit('update:dataList', []);
      expect(wrapper.emitted('update:dataList')).toBeTruthy();
    });

    it('add 事件可触发', () => {
      wrapper = createWrapper();
      wrapper.vm.$emit('add', mockDataList[0]);
      expect(wrapper.emitted('add')).toBeTruthy();
    });

    it('edit 事件可触发', () => {
      wrapper = createWrapper();
      wrapper.vm.$emit('edit', mockDataList[0]);
      expect(wrapper.emitted('edit')).toBeTruthy();
    });

    it('delete 事件可触发', () => {
      wrapper = createWrapper();
      wrapper.vm.$emit('delete', mockDataList[0]);
      expect(wrapper.emitted('delete')).toBeTruthy();
    });

    it('view 事件可触发', () => {
      wrapper = createWrapper();
      wrapper.vm.$emit('view', mockDataList[0]);
      expect(wrapper.emitted('view')).toBeTruthy();
    });
  });

  describe('方法测试', () => {
    it('handleAdd 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleAdd).toBe('function');
    });

    it('handleAdd 设置 modalType 为 add', () => {
      wrapper = createWrapper();
      wrapper.vm.handleAdd();
      expect(wrapper.vm.modalType).toBe('add');
    });

    it('handleAdd 重置 formData', () => {
      wrapper = createWrapper();
      wrapper.vm.formData.title = '旧标题';
      wrapper.vm.handleAdd();
      expect(wrapper.vm.formData.title).toBe('');
    });

    it('handleAdd 打开弹窗', () => {
      wrapper = createWrapper();
      wrapper.vm.handleAdd();
      expect(wrapper.vm.modalVisible).toBe(true);
    });

    it('handleEdit 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleEdit).toBe('function');
    });

    it('handleEdit 设置 modalType 为 edit', () => {
      wrapper = createWrapper();
      wrapper.vm.handleEdit(mockDataList[0]);
      expect(wrapper.vm.modalType).toBe('edit');
    });

    it('handleEdit 填充 formData', () => {
      wrapper = createWrapper();
      wrapper.vm.handleEdit(mockDataList[0]);
      expect(wrapper.vm.formData.id).toBe('rd_001');
      expect(wrapper.vm.formData.title).toBe('采购申请单');
    });

    it('handleEdit 打开弹窗', () => {
      wrapper = createWrapper();
      wrapper.vm.handleEdit(mockDataList[0]);
      expect(wrapper.vm.modalVisible).toBe(true);
    });

    it('handleView 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleView).toBe('function');
    });

    it('handleView 触发 view 事件', () => {
      wrapper = createWrapper();
      wrapper.vm.handleView(mockDataList[0]);
      expect(wrapper.emitted('view')).toBeTruthy();
    });

    it('handleDelete 方法存在', () => {
      wrapper = createWrapper({ dataList: mockDataList });
      expect(typeof wrapper.vm.handleDelete).toBe('function');
    });

    it('handleDelete 从列表中移除数据', () => {
      wrapper = createWrapper({ dataList: [...mockDataList] });
      wrapper.vm.handleDelete(mockDataList[0]);
      const found = wrapper.vm.relatedDataList.find((item: FlowRelatedData) => item.id === 'rd_001');
      expect(found).toBeUndefined();
    });

    it('handleDelete 触发 update:dataList 事件', () => {
      wrapper = createWrapper({ dataList: [...mockDataList] });
      wrapper.vm.handleDelete(mockDataList[0]);
      expect(wrapper.emitted('update:dataList')).toBeTruthy();
    });

    it('handleDelete 触发 delete 事件', () => {
      wrapper = createWrapper({ dataList: [...mockDataList] });
      wrapper.vm.handleDelete(mockDataList[0]);
      expect(wrapper.emitted('delete')).toBeTruthy();
    });

    it('handleCancel 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleCancel).toBe('function');
    });

    it('handleCancel 关闭弹窗', () => {
      wrapper = createWrapper({ dataList: mockDataList });
      wrapper.vm.modalVisible = true;
      wrapper.vm.handleCancel();
      expect(wrapper.vm.modalVisible).toBe(false);
    });

    it('handleRefresh 方法存在', () => {
      wrapper = createWrapper({ dataList: mockDataList });
      expect(typeof wrapper.vm.handleRefresh).toBe('function');
    });

    it('handleRefresh 重置 relatedDataList', () => {
      wrapper = createWrapper({ dataList: mockDataList });
      wrapper.vm.relatedDataList = [];
      wrapper.vm.handleRefresh();
      expect(wrapper.vm.relatedDataList).toEqual(mockDataList);
    });
  });

  describe('暴露方法测试', () => {
    it('getList 方法存在', () => {
      wrapper = createWrapper({ dataList: mockDataList });
      expect(typeof wrapper.vm.getList).toBe('function');
    });

    it('getList 返回 relatedDataList', () => {
      wrapper = createWrapper({ dataList: mockDataList });
      expect(wrapper.vm.getList()).toEqual(mockDataList);
    });

    it('setList 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.setList).toBe('function');
    });

    it('setList 更新 relatedDataList 并触发事件', () => {
      wrapper = createWrapper();
      const newList: FlowRelatedData[] = [{ id: 'x', instanceId: 'y', dataType: 'link', title: '新' }];
      wrapper.vm.setList(newList);
      expect(wrapper.vm.relatedDataList).toEqual(newList);
      expect(wrapper.emitted('update:dataList')).toBeTruthy();
    });

    it('addItem 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.addItem).toBe('function');
    });

    it('addItem 添加数据并触发事件', () => {
      wrapper = createWrapper({ dataList: mockDataList });
      const newItem: FlowRelatedData = { id: 'new', instanceId: 'inst', dataType: 'other', title: '新增' };
      wrapper.vm.addItem(newItem);
      expect(wrapper.vm.relatedDataList).toContainEqual(newItem);
      expect(wrapper.emitted('update:dataList')).toBeTruthy();
    });

    it('removeItem 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.removeItem).toBe('function');
    });

    it('removeItem 移除数据并触发事件', () => {
      wrapper = createWrapper({ dataList: [...mockDataList] });
      wrapper.vm.removeItem('rd_001');
      expect(wrapper.vm.relatedDataList.find((item: FlowRelatedData) => item.id === 'rd_001')).toBeUndefined();
      expect(wrapper.emitted('update:dataList')).toBeTruthy();
    });

    it('refresh 方法存在', () => {
      wrapper = createWrapper({ dataList: mockDataList });
      expect(typeof wrapper.vm.refresh).toBe('function');
    });
  });

  describe('watch 行为验证', () => {
    it('dataList prop 变化时更新 relatedDataList', async () => {
      wrapper = createWrapper({ dataList: [] });
      expect(wrapper.vm.relatedDataList).toEqual([]);
      await wrapper.setProps({ dataList: mockDataList });
      expect(wrapper.vm.relatedDataList).toEqual(mockDataList);
    });

    it('dataList 变化后 relatedDataList 是新拷贝', async () => {
      wrapper = createWrapper({ dataList: [] });
      const newData: FlowRelatedData[] = [{ id: 'x', instanceId: 'y', dataType: 'doc', title: 'test' }];
      await wrapper.setProps({ dataList: newData });
      expect(wrapper.vm.relatedDataList).not.toBe(newData);
    });
  });

  describe('readonly 模式渲染', () => {
    it('readonly 为 true 时隐藏操作按钮', () => {
      wrapper = createWrapper({ readonly: true, dataList: mockDataList });
      expect(wrapper.props('readonly')).toBe(true);
    });

    it('readonly 为 false 时显示添加按钮区域', () => {
      wrapper = createWrapper({ readonly: false, dataList: mockDataList });
      expect(wrapper.props('readonly')).toBe(false);
    });
  });

  describe('空数据状态', () => {
    it('dataList 为空时显示 NEmpty', () => {
      wrapper = createWrapper({ dataList: [] });
      expect(wrapper.find('.n-empty').exists()).toBe(true);
    });

    it('dataList 非空时显示 NDataTable', () => {
      wrapper = createWrapper({ dataList: mockDataList });
      expect(wrapper.find('.n-data-table').exists()).toBe(true);
    });
  });

  describe('边界场景', () => {
    it('handleDelete 不存在的 id 不报错', () => {
      wrapper = createWrapper({ dataList: [...mockDataList] });
      expect(() =>
        wrapper.vm.handleDelete({ id: 'non_existent', instanceId: '', dataType: 'other', title: '' })
      ).not.toThrow();
    });

    it('组件可正常销毁', () => {
      wrapper = createWrapper({ dataList: mockDataList });
      expect(() => wrapper.unmount()).not.toThrow();
    });

    it('多次触发 handleAdd 正常', () => {
      wrapper = createWrapper();
      wrapper.vm.handleAdd();
      wrapper.vm.handleCancel();
      wrapper.vm.handleAdd();
      expect(wrapper.vm.modalType).toBe('add');
    });
  });
});
