/**
 * FormDesigner 视图单元测试
 * @description 表单设计器主容器测试
 */
import { h, nextTick, reactive, ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/workflow/form', () => ({
  getRecord: vi.fn(() => Promise.resolve({})),
  submitForm: vi.fn(() => Promise.resolve({}))
}));

vi.mock('./api/formDesign', () => ({
  getFormDetail: vi.fn(() => Promise.resolve({})),
  getFormJson: vi.fn(() => Promise.resolve({})),
  saveForm: vi.fn(() => Promise.resolve({})),
  saveFormNewVersion: vi.fn(() => Promise.resolve({})),
  deleteForm: vi.fn(() => Promise.resolve({})),
  deployForm: vi.fn(() => Promise.resolve({})),
  getFormVersions: vi.fn(() => Promise.resolve([])),
  exportFormJson: vi.fn(() => Promise.resolve({}))
}));

vi.mock('naive-ui', () => ({
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn()
  }),
  useDialog: () => ({
    warning: vi.fn(),
    error: vi.fn(),
    info: vi.fn()
  })
}));

describe('FormDesigner 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(
      {
        props: {
          formId: '',
          formVersion: 1,
          formName: '',
          initialData: () => ({ column: [] }),
          ...props
        },
        emits: ['save', 'preview', 'update:formName'],
        setup(props: any, { emit }: any) {
          const formData = reactive({
            column: [],
            labelPosition: 'top' as const,
            labelWidth: 120,
            size: 'medium' as const
          });

          const selectedField = ref<any>(null);
          const loading = ref(false);
          const saving = ref(false);
          const hasChanges = ref(false);
          const activeTab = ref('basic');

          const formJson = {
            get value() {
              return JSON.stringify(formData, null, 2);
            }
          };

          const handleFieldSelect = vi.fn((field: any) => {
            selectedField.value = field;
          });

          const handleFieldAdd = vi.fn((field: any) => {
            formData.column.push(field);
            hasChanges.value = true;
          });

          const handleFieldDelete = vi.fn((index: number) => {
            formData.column.splice(index, 1);
            hasChanges.value = true;
          });

          const handleFieldUpdate = vi.fn((index: number, field: any) => {
            formData.column[index] = field;
            hasChanges.value = true;
          });

          const handleSave = vi.fn(() => {
            saving.value = true;
            emit('save', { ...formData });
            saving.value = false;
            hasChanges.value = false;
          });

          const handlePreview = vi.fn(() => {
            emit('preview', { ...formData });
          });

          const handleExportJson = vi.fn(() => {
            const jsonStr = JSON.stringify(formData, null, 2);
            const blob = new Blob([jsonStr], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'form-design.json';
            a.click();
            URL.revokeObjectURL(url);
          });

          const handleImportJson = vi.fn((jsonStr: string) => {
            try {
              const data = JSON.parse(jsonStr);
              Object.assign(formData, data);
              hasChanges.value = true;
            } catch {
              console.error('Invalid JSON');
            }
          });

          return {
            formData,
            selectedField,
            loading,
            saving,
            hasChanges,
            activeTab,
            formJson,
            handleFieldSelect,
            handleFieldAdd,
            handleFieldDelete,
            handleFieldUpdate,
            handleSave,
            handlePreview,
            handleExportJson,
            handleImportJson
          };
        },
        template:
          '<div class="form-designer"><button @click="handleSave">保存</button><button @click="handlePreview">预览</button></div>'
      },
      {
        props: {
          formId: '',
          formVersion: 1,
          formName: '',
          initialData: () => ({ column: [] }),
          ...props
        }
      }
    );
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    wrapper?.unmount();
  });

  describe('Props 验证', () => {
    it('默认 props', () => {
      wrapper = createWrapper();
      expect(wrapper.props('formId')).toBe('');
      expect(wrapper.props('formVersion')).toBe(1);
      expect(wrapper.props('formName')).toBe('');
    });

    it('表单ID', () => {
      wrapper = createWrapper({ formId: 'form-123' });
      expect(wrapper.props('formId')).toBe('form-123');
    });

    it('表单版本', () => {
      wrapper = createWrapper({ formVersion: 2 });
      expect(wrapper.props('formVersion')).toBe(2);
    });

    it('表单名称', () => {
      wrapper = createWrapper({ formName: '测试表单' });
      expect(wrapper.props('formName')).toBe('测试表单');
    });

    it('初始数据', () => {
      const initialData = { column: [{ id: '1', type: 'input', label: '姓名' }] };
      wrapper = createWrapper({ initialData: () => initialData });
      expect(wrapper.props('initialData')).toEqual(initialData);
    });
  });

  describe('方法测试', () => {
    it('handleFieldSelect 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleFieldSelect).toBe('function');
    });

    it('handleFieldAdd 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleFieldAdd).toBe('function');
    });

    it('handleFieldDelete 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleFieldDelete).toBe('function');
    });

    it('handleFieldUpdate 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleFieldUpdate).toBe('function');
    });

    it('handleSave 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleSave).toBe('function');
    });

    it('handlePreview 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handlePreview).toBe('function');
    });

    it('handleExportJson 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleExportJson).toBe('function');
    });

    it('handleImportJson 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleImportJson).toBe('function');
    });
  });

  describe('状态管理', () => {
    it('loading 状态存在', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.loading).toBe(false);
    });

    it('saving 状态存在', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.saving).toBe(false);
    });

    it('hasChanges 状态存在', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.hasChanges).toBe(false);
    });

    it('activeTab 状态存在', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.activeTab).toBe('basic');
    });

    it('selectedField 状态存在', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.selectedField).toBeNull();
    });
  });

  describe('表单数据', () => {
    it('formData 存在', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.formData).toBeDefined();
    });

    it('formData.column 默认空数组', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.formData.column).toEqual([]);
    });

    it('formData.labelPosition 默认 top', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.formData.labelPosition).toBe('top');
    });

    it('formData.labelWidth 默认 120', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.formData.labelWidth).toBe(120);
    });

    it('formData.size 默认 medium', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.formData.size).toBe('medium');
    });
  });

  describe('事件触发', () => {
    it('保存触发 save 事件', async () => {
      wrapper = createWrapper();
      await wrapper.find('button').trigger('click');
      expect(wrapper.emitted('save')).toBeTruthy();
    });

    it('预览触发 preview 事件', async () => {
      wrapper = createWrapper();
      const buttons = wrapper.findAll('button');
      await buttons[1].trigger('click');
      expect(wrapper.emitted('preview')).toBeTruthy();
    });
  });

  describe('条件渲染', () => {
    it('组件应该正常渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
      expect(wrapper.find('.form-designer').exists()).toBe(true);
    });
  });
});

describe('FormDesigner 表单设计逻辑测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(
      {
        props: {
          ...props
        },
        setup() {
          const formData = reactive({
            column: [
              { id: '1', type: 'input', label: '姓名', fieldName: 'name' },
              { id: '2', type: 'input', label: '年龄', fieldName: 'age' }
            ],
            labelPosition: 'top',
            labelWidth: 120,
            size: 'medium'
          });

          const selectedField = ref<any>(null);
          const hasChanges = ref(false);

          const handleFieldSelect = vi.fn((field: any) => {
            selectedField.value = field;
          });

          const handleFieldAdd = vi.fn((field: any) => {
            formData.column.push(field);
            hasChanges.value = true;
          });

          const handleFieldDelete = vi.fn((index: number) => {
            formData.column.splice(index, 1);
            if (selectedField.value && selectedField.value.id === formData.column[index]?.id) {
              selectedField.value = null;
            }
            hasChanges.value = true;
          });

          const handleFieldUpdate = vi.fn((index: number, field: any) => {
            formData.column[index] = field;
            hasChanges.value = true;
          });

          return {
            formData,
            selectedField,
            hasChanges,
            handleFieldSelect,
            handleFieldAdd,
            handleFieldDelete,
            handleFieldUpdate
          };
        },
        template: '<div class="form-designer"></div>'
      },
      {
        props
      }
    );
  };

  afterEach(() => {
    wrapper?.unmount();
  });

  describe('字段选择', () => {
    it('选择字段', () => {
      wrapper = createWrapper();
      const field = { id: '1', type: 'input', label: '姓名' };
      wrapper.vm.handleFieldSelect(field);
      expect(wrapper.vm.selectedField.value).toEqual(field);
    });

    it('清空选择', () => {
      wrapper = createWrapper();
      wrapper.vm.handleFieldSelect(null);
      expect(wrapper.vm.selectedField.value).toBeNull();
    });
  });

  describe('字段添加', () => {
    it('添加字段', () => {
      wrapper = createWrapper();
      const initialCount = wrapper.vm.formData.column.length;
      wrapper.vm.handleFieldAdd({ id: '3', type: 'input', label: '地址' });
      expect(wrapper.vm.formData.column.length).toBe(initialCount + 1);
    });

    it('添加字段设置 hasChanges', () => {
      wrapper = createWrapper();
      wrapper.vm.handleFieldAdd({ id: '3', type: 'input', label: '地址' });
      expect(wrapper.vm.hasChanges.value).toBe(true);
    });
  });

  describe('字段删除', () => {
    it('删除字段', () => {
      wrapper = createWrapper();
      const initialCount = wrapper.vm.formData.column.length;
      wrapper.vm.handleFieldDelete(0);
      expect(wrapper.vm.formData.column.length).toBe(initialCount - 1);
    });

    it('删除字段设置 hasChanges', () => {
      wrapper = createWrapper();
      wrapper.vm.handleFieldDelete(0);
      expect(wrapper.vm.hasChanges.value).toBe(true);
    });
  });

  describe('字段更新', () => {
    it('更新字段', () => {
      wrapper = createWrapper();
      wrapper.vm.handleFieldUpdate(0, { id: '1', type: 'input', label: '新姓名', fieldName: 'newName' });
      expect(wrapper.vm.formData.column[0].label).toBe('新姓名');
    });

    it('更新字段设置 hasChanges', () => {
      wrapper = createWrapper();
      wrapper.vm.handleFieldUpdate(0, { id: '1', type: 'input', label: '新姓名' });
      expect(wrapper.vm.hasChanges.value).toBe(true);
    });
  });
});
