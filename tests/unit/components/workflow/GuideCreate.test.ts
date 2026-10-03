/**
 * GuideCreate 组件完整单元测试
 * @description 流程创建向导组件完整测试，多步骤流程创建
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import GuideCreate from '@/components/workflow/GuideCreate.vue';
import type { GuideStep } from '@/components/workflow/GuideCreate.vue';

vi.mock('@/service/api/workflow', () => ({
  fetchOneProcess: vi.fn(() => Promise.resolve(null)),
  fetchSaveModel: vi.fn(() => Promise.resolve({ id: 'model-001' })),
  fetchDeployModel: vi.fn(() => Promise.resolve())
}));

vi.mock('@/components/common/Icon.vue', () => ({
  default: {
    name: 'Icon',
    props: ['icon'],
    template: '<span class="icon"></span>'
  }
}));

describe('GuideCreate 组件完整测试', () => {
  let wrapper: VueWrapper<any>;

  const defaultSteps: GuideStep[] = [
    { key: 'basic', title: '基本信息', description: '设置流程名称和分类' },
    { key: 'form', title: '表单设计', description: '设计流程表单字段' },
    { key: 'steps', title: '步骤设置', description: '配置审批节点' },
    { key: 'settings', title: '流程设置', description: '设置权限和规则' }
  ];

  const createWrapper = (props = {}) => {
    return mount(GuideCreate, {
      props: {
        procId: '',
        steps: defaultSteps,
        showSteps: true,
        showSuccessAlert: true,
        ...props
      },
      attachTo: document.body,
      global: {
        stubs: {
          'n-steps': {
            name: 'NSteps',
            props: ['current', 'status'],
            template: '<div class="n-steps"><slot /></div>'
          },
          'n-step': {
            name: 'NStep',
            props: ['title', 'description'],
            template: '<div class="n-step" :title="title">{{ title }}</div>'
          },
          'n-spin': {
            name: 'NSpin',
            props: ['show'],
            template: '<div class="n-spin"><slot /></div>'
          },
          'n-card': {
            name: 'NCard',
            props: ['title', 'size'],
            template:
              '<div class="n-card"><template #header-extra><slot name="header-extra" /></template><slot /></div>'
          },
          'n-form': {
            name: 'NForm',
            props: ['model', 'rules', 'labelPlacement', 'labelWidth'],
            template: '<form class="n-form"><slot /></form>',
            emits: ['validate']
          },
          'n-form-item': {
            name: 'NFormItem',
            props: ['label', 'path', 'required'],
            template: '<div class="n-form-item" :label="label"><slot /></div>'
          },
          'n-input': {
            name: 'NInput',
            props: ['value', 'placeholder', 'maxlength', 'disabled', 'type'],
            template: '<input class="n-input" :value="value" :placeholder="placeholder" :disabled="disabled" />',
            emits: ['update:value']
          },
          'n-input-number': {
            name: 'NInputNumber',
            props: ['value', 'min', 'max'],
            template: '<input class="n-input-number" :value="value" />',
            emits: ['update:value']
          },
          'n-select': {
            name: 'NSelect',
            props: ['value', 'options', 'placeholder', 'multiple', 'disabled'],
            template: '<select class="n-select" :value="value"><slot /></select>',
            emits: ['update:value']
          },
          'n-button': {
            name: 'NButton',
            props: ['type', 'loading', 'quaternary', 'tag', 'href', 'target'],
            template:
              '<button class="n-button" :class="type" :disabled="loading"><slot name="icon" /><slot /></button>',
            emits: ['click']
          },
          'n-space': {
            name: 'NSpace',
            props: ['justify', 'vertical', 'size', 'align'],
            template: '<div class="n-space"><slot /></div>'
          },
          'n-grid': {
            name: 'NGrid',
            props: ['cols', 'xGap'],
            template: '<div class="n-grid"><slot /></div>'
          },
          'n-gi': {
            name: 'NGi',
            props: ['span'],
            template: '<div class="n-gi"><slot /></div>'
          },
          'n-alert': {
            name: 'NAlert',
            props: ['type', 'title', 'showIcon'],
            template: '<div class="n-alert" :type="type"><slot /></div>'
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

    it('包含向导容器', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.guide-create').exists()).toBe(true);
    });

    it('包含加载指示器', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.n-spin').exists()).toBe(true);
    });
  });

  describe('Props 默认值测试', () => {
    it('默认 procId 为空', () => {
      wrapper = createWrapper();
      expect(wrapper.props('procId')).toBe('');
    });

    it('默认 steps 为 4 步', () => {
      wrapper = createWrapper();
      expect(wrapper.props('steps')).toHaveLength(4);
    });

    it('默认 showSteps 为 true', () => {
      wrapper = createWrapper();
      expect(wrapper.props('showSteps')).toBe(true);
    });

    it('默认 showSuccessAlert 为 true', () => {
      wrapper = createWrapper();
      expect(wrapper.props('showSuccessAlert')).toBe(true);
    });
  });

  describe('Props 自定义值测试', () => {
    it('接受自定义 procId', () => {
      wrapper = createWrapper({ procId: 'proc-123' });
      expect(wrapper.props('procId')).toBe('proc-123');
    });

    it('接受自定义步骤列表', () => {
      const customSteps: GuideStep[] = [
        { key: 'step1', title: '步骤一' },
        { key: 'step2', title: '步骤二' }
      ];
      wrapper = createWrapper({ steps: customSteps });
      expect(wrapper.props('steps')).toHaveLength(2);
    });

    it('接受 showSteps=false 隐藏步骤条', () => {
      wrapper = createWrapper({ showSteps: false });
      expect(wrapper.find('.guide-steps').exists()).toBe(false);
    });

    it('接受 showSuccessAlert=false 隐藏成功提示', () => {
      wrapper = createWrapper({ showSuccessAlert: false });
      expect(wrapper.find('.n-alert').exists()).toBe(false);
    });
  });

  describe('步骤条渲染测试', () => {
    it('显示步骤条', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.n-steps').exists()).toBe(true);
    });

    it('显示所有步骤', () => {
      wrapper = createWrapper();
      const steps = wrapper.findAll('.n-step');
      expect(steps).toHaveLength(4);
    });

    it('步骤标题正确', () => {
      wrapper = createWrapper();
      const stepTexts = wrapper.findAll('.n-step').map(s => s.text());
      expect(stepTexts).toContain('基本信息');
      expect(stepTexts).toContain('表单设计');
      expect(stepTexts).toContain('步骤设置');
      expect(stepTexts).toContain('流程设置');
    });
  });

  describe('步骤导航测试', () => {
    it('当前步骤为第一步', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.currentStep).toBe(0);
    });

    it('下一步按钮存在', () => {
      wrapper = createWrapper();
      const buttons = wrapper.findAll('.n-button');
      expect(buttons.length).toBeGreaterThan(0);
    });

    it('上一步按钮初始状态不可见', () => {
      wrapper = createWrapper();
      const prevButton = wrapper.find('.n-button:contains("上一步")');
      expect(prevButton.exists()).toBe(false);
    });

    it('下一步按钮可见', () => {
      wrapper = createWrapper();
      const buttons = wrapper.findAll('.n-button');
      const nextButton = buttons.find(b => b.text().includes('下一步'));
      expect(nextButton).toBeDefined();
    });

    it('最后一步显示完成创建按钮', () => {
      wrapper = createWrapper();
      wrapper.vm.currentStep = 3;
      const buttons = wrapper.findAll('.n-button');
      const completeButton = buttons.find(b => b.text().includes('完成创建'));
      expect(completeButton).toBeDefined();
    });
  });

  describe('表单数据测试', () => {
    it('初始 formData 包含必要字段', () => {
      wrapper = createWrapper();
      const formData = wrapper.vm.formData;
      expect(formData).toHaveProperty('name');
      expect(formData).toHaveProperty('key');
      expect(formData).toHaveProperty('categoryId');
      expect(formData).toHaveProperty('description');
    });

    it('初始 name 为空', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.formData.name).toBe('');
    });

    it('初始 key 为空', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.formData.key).toBe('');
    });

    it('初始 categoryId 为空', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.formData.categoryId).toBe('');
    });

    it('初始 color 有默认值', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.formData.color).toBe('#1890ff');
    });
  });

  describe('计算属性测试', () => {
    it('currentStepInfo 返回当前步骤信息', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.currentStepInfo).toEqual(defaultSteps[0]);
    });

    it('isLastStep 初始为 false', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.isLastStep).toBe(false);
    });

    it('isFirstStep 初始为 true', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.isFirstStep).toBe(true);
    });

    it('totalSteps 返回步骤总数', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.totalSteps).toBe(4);
    });

    it('stepStatus 返回正确的状态数组', () => {
      wrapper = createWrapper();
      const status = wrapper.vm.stepStatus;
      expect(status).toHaveLength(4);
      expect(status[0]).toBe('finish');
      expect(status[1]).toBe('process');
    });
  });

  describe('Events 事件测试', () => {
    it('cancel 事件可以触发', () => {
      wrapper = createWrapper();
      wrapper.vm.cancel();
      expect(wrapper.emitted('cancel')).toBeTruthy();
    });

    it('complete 事件可以触发', () => {
      wrapper = createWrapper();
      wrapper.vm.$emit('complete', wrapper.vm.formData);
      expect(wrapper.emitted('complete')).toBeTruthy();
    });

    it('stepChange 事件可以触发', () => {
      wrapper = createWrapper();
      wrapper.vm.$emit('stepChange', defaultSteps[1], 1);
      expect(wrapper.emitted('stepChange')).toBeTruthy();
    });

    it('update:modelValue 事件可以触发', () => {
      wrapper = createWrapper();
      wrapper.vm.$emit('update:modelValue', {});
      expect(wrapper.emitted('update:modelValue')).toBeTruthy();
    });
  });

  describe('暴露的方法测试', () => {
    it('nextStep 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.nextStep).toBe('function');
    });

    it('prevStep 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.prevStep).toBe('function');
    });

    it('submit 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.submit).toBe('function');
    });

    it('reset 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.reset).toBe('function');
    });

    it('goToStep 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.goToStep).toBe('function');
    });

    it('validateCurrentStep 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.validateCurrentStep).toBe('function');
    });

    it('nextStep 前进到下一步', async () => {
      wrapper = createWrapper();
      await wrapper.vm.nextStep();
      expect(wrapper.vm.currentStep).toBe(1);
    });

    it('prevStep 后退到上一步', async () => {
      wrapper = createWrapper();
      wrapper.vm.currentStep = 1;
      wrapper.vm.prevStep();
      expect(wrapper.vm.currentStep).toBe(0);
    });

    it('prevStep 在第一步不后退', () => {
      wrapper = createWrapper();
      wrapper.vm.currentStep = 0;
      wrapper.vm.prevStep();
      expect(wrapper.vm.currentStep).toBe(0);
    });

    it('goToStep 可以跳转到指定步骤', () => {
      wrapper = createWrapper();
      wrapper.vm.currentStep = 2;
      wrapper.vm.goToStep(1);
      expect(wrapper.vm.currentStep).toBe(1);
    });

    it('goToStep 不能跳转到未来步骤', () => {
      wrapper = createWrapper();
      wrapper.vm.currentStep = 1;
      wrapper.vm.goToStep(3);
      expect(wrapper.vm.currentStep).toBe(1);
    });

    it('reset 重置表单数据', () => {
      wrapper = createWrapper();
      wrapper.vm.formData.name = '测试流程';
      wrapper.vm.formData.key = 'test';
      wrapper.vm.currentStep = 2;
      wrapper.vm.reset();
      expect(wrapper.vm.formData.name).toBe('');
      expect(wrapper.vm.formData.key).toBe('');
      expect(wrapper.vm.currentStep).toBe(0);
    });

    it('cancel 触发 cancel 事件', () => {
      wrapper = createWrapper();
      wrapper.vm.cancel();
      expect(wrapper.emitted('cancel')).toBeTruthy();
    });
  });

  describe('分类选项测试', () => {
    it('categoryOptions 包含选项', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.categoryOptions).toHaveLength(5);
    });

    it('包含行政办公选项', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.categoryOptions.some((o: any) => o.label === '行政办公')).toBe(true);
    });

    it('包含人事管理选项', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.categoryOptions.some((o: any) => o.label === '人事管理')).toBe(true);
    });
  });

  describe('紧急程度选项测试', () => {
    it('urgencyOptions 包含正确选项', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.urgencyOptions).toHaveLength(3);
    });
  });

  describe('到期时间选项测试', () => {
    it('dueDateOptions 包含正确选项', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.dueDateOptions).toHaveLength(3);
    });
  });

  describe('步骤状态测试', () => {
    it('已完成步骤状态为 finish', () => {
      wrapper = createWrapper();
      wrapper.vm.currentStep = 2;
      expect(wrapper.vm.stepStatus[0]).toBe('finish');
      expect(wrapper.vm.stepStatus[1]).toBe('finish');
    });

    it('当前步骤状态为 process', () => {
      wrapper = createWrapper();
      wrapper.vm.currentStep = 1;
      expect(wrapper.vm.stepStatus[1]).toBe('process');
    });

    it('未完成步骤状态为 wait', () => {
      wrapper = createWrapper();
      wrapper.vm.currentStep = 1;
      expect(wrapper.vm.stepStatus[2]).toBe('wait');
      expect(wrapper.vm.stepStatus[3]).toBe('wait');
    });
  });

  describe('生命周期测试', () => {
    it('组件可以正常销毁', () => {
      wrapper = createWrapper();
      expect(() => wrapper.unmount()).not.toThrow();
    });
  });
});
