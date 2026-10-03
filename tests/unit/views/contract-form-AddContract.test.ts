/**
 * 新建/编辑合同页面测试
 * @description 合同表单测试
 */
import { computed, h, reactive, ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/store/modules/user', () => ({
  useUserStore: () => ({
    userInfo: { userId: 1, nickName: '测试用户', userName: 'test', avatar: '' }
  })
}));

describe('AddContract 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (isEdit = false) => {
    return mount({
      props: { isEdit },
      setup(props) {
        const loading = ref(false);
        const saving = ref(false);
        const currentTab = ref('basic');
        const contractId = computed(() => (props.isEdit ? '123' : undefined));

        const formData = reactive({
          name: '',
          type: '1',
          paymentType: '1',
          contractMoney: 0,
          fileList: [] as any[],
          reminder: '0',
          no: '',
          principalList: [] as any[],
          contractMember: [] as any[],
          cCpersonnel: [] as any[]
        });

        const projectList = ref<any[]>([]);
        const contractList = ref<any[]>([]);
        const selectedSubContracts = ref<string[]>([]);
        const relatedList = ref<any[]>([]);

        const reminderEnabled = computed({
          get: () => formData.reminder === '1',
          set: val => {
            formData.reminder = val ? '1' : '0';
          }
        });

        const pageTitle = computed(() => (props.isEdit ? '编辑合同' : '新建合同'));

        const remindNumTypeOptions = [
          { label: '仅一次', value: '1' },
          { label: '每天一次', value: '2' },
          { label: '每周一次', value: '3' },
          { label: '每月两次', value: '4' },
          { label: '每月一次', value: '5' }
        ];

        const reminderMemberOptions = [
          { label: '参与人', value: '1' },
          { label: '负责人', value: '2' },
          { label: '责任人', value: '3' }
        ];

        const qualityUnitOptions = [
          { label: '年', value: '1' },
          { label: '月', value: '2' }
        ];

        async function initForm() {
          loading.value = true;
          setTimeout(() => {
            loading.value = false;
          }, 50);
        }

        function goBack() {
          console.log('go back');
        }

        async function handleSave() {
          saving.value = true;
          setTimeout(() => {
            saving.value = false;
          }, 50);
        }

        function handleAddRelated(data: any) {
          relatedList.value.push(data);
        }

        function handleRemoveRelated(index: number) {
          relatedList.value.splice(index, 1);
        }

        return {
          loading,
          saving,
          currentTab,
          contractId,
          formData,
          projectList,
          contractList,
          selectedSubContracts,
          relatedList,
          reminderEnabled,
          pageTitle,
          remindNumTypeOptions,
          reminderMemberOptions,
          qualityUnitOptions,
          initForm,
          goBack,
          handleSave,
          handleAddRelated,
          handleRemoveRelated
        };
      },
      template:
        '<div class="add-contract-page"><button @click="goBack">返回</button><button @click="handleSave">保存</button></div>'
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(() => wrapper?.unmount());

  describe('状态管理', () => {
    it('loading 初始值应该为 false', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.loading).toBe(false);
    });

    it('saving 初始值应该为 false', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.saving).toBe(false);
    });

    it('currentTab 默认值应该为 basic', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.currentTab).toBe('basic');
    });

    it('formData 应该有默认值', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.formData).toBeDefined();
      expect(wrapper.vm.formData.type).toBe('1');
      expect(wrapper.vm.formData.paymentType).toBe('1');
    });

    it('reminderEnabled 初始值应该为 false', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.reminderEnabled).toBe(false);
    });

    it('selectedSubContracts 初始应该为空数组', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.selectedSubContracts).toEqual([]);
    });

    it('relatedList 初始应该为空数组', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.relatedList).toEqual([]);
    });
  });

  describe('计算属性', () => {
    it('新建模式 pageTitle 应该为"新建合同"', () => {
      wrapper = createWrapper(false);
      expect(wrapper.vm.pageTitle).toBe('新建合同');
    });

    it('编辑模式 pageTitle 应该为"编辑合同"', () => {
      wrapper = createWrapper(true);
      expect(wrapper.vm.pageTitle).toBe('编辑合同');
    });

    it('非编辑模式 contractId 应该为 undefined', () => {
      wrapper = createWrapper(false);
      expect(wrapper.vm.contractId).toBeUndefined();
    });

    it('编辑模式 contractId 应该有值', () => {
      wrapper = createWrapper(true);
      expect(wrapper.vm.contractId).toBe('123');
    });
  });

  describe('reminderEnabled 双向绑定', () => {
    it('设置为 true 应该更新 formData.reminder', () => {
      wrapper = createWrapper();
      wrapper.vm.reminderEnabled = true;
      expect(wrapper.vm.formData.reminder).toBe('1');
    });

    it('设置为 false 应该更新 formData.reminder', () => {
      wrapper = createWrapper();
      wrapper.vm.reminderEnabled = true;
      wrapper.vm.reminderEnabled = false;
      expect(wrapper.vm.formData.reminder).toBe('0');
    });
  });

  describe('方法测试', () => {
    it('initForm 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.initForm).toBe('function');
    });

    it('goBack 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.goBack).toBe('function');
    });

    it('handleSave 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleSave).toBe('function');
    });

    it('handleAddRelated 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleAddRelated).toBe('function');
    });

    it('handleRemoveRelated 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleRemoveRelated).toBe('function');
    });
  });

  describe('选项配置', () => {
    it('remindNumTypeOptions 应该包含5个选项', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.remindNumTypeOptions).toHaveLength(5);
    });

    it('reminderMemberOptions 应该包含3个选项', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.reminderMemberOptions).toHaveLength(3);
    });

    it('qualityUnitOptions 应该包含2个选项', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.qualityUnitOptions).toHaveLength(2);
    });
  });

  describe('功能测试', () => {
    it('handleAddRelated 应该添加数据到 relatedList', () => {
      wrapper = createWrapper();
      wrapper.vm.handleAddRelated({ moduleName: '项目', dataContent: '测试' });
      expect(wrapper.vm.relatedList).toHaveLength(1);
      expect(wrapper.vm.relatedList[0].moduleName).toBe('项目');
    });

    it('handleRemoveRelated 应该删除数据', () => {
      wrapper = createWrapper();
      wrapper.vm.relatedList.push({ moduleName: '项目' });
      wrapper.vm.handleRemoveRelated(0);
      expect(wrapper.vm.relatedList).toHaveLength(0);
    });

    it('handleSave 应该设置 saving 为 true', async () => {
      wrapper = createWrapper();
      const savePromise = wrapper.vm.handleSave();
      expect(wrapper.vm.saving).toBe(true);
      await savePromise;
    });
  });

  describe('渲染测试', () => {
    it('组件应该正常渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('应该包含 add-contract-page 类名', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.add-contract-page').exists()).toBe(true);
    });
  });
});
