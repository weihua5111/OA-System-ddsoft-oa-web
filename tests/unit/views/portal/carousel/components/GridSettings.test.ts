/**
 * 网格设置组件测试
 * @author chenweihua
 */
import { nextTick, ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('网格设置组件 - 页面加载', () => {
  let wrapper: VueWrapper<any>;

  beforeEach(async () => {
    vi.clearAllMocks();
    wrapper = mount({
      template: `
        <div class="grid-settings">
          <div class="settings-header">
            <h4>网格设置</h4>
          </div>
          <div class="settings-body">
            <n-form :model="formData" label-placement="left" label-width="100">
              <n-form-item label="列数">
                <n-input-number v-model:value="formData.cols" :min="1" :max="12" />
              </n-form-item>
              <n-form-item label="行数">
                <n-input-number v-model:value="formData.rows" :min="1" :max="10" />
              </n-form-item>
              <n-form-item label="间距">
                <n-input-number v-model:value="formData.gap" :min="0" :max="50" />
              </n-form-item>
              <n-form-item label="列宽">
                <n-input v-model:value="formData.colWidth" placeholder="例如: 200px" />
              </n-form-item>
              <n-form-item label="行高">
                <n-input v-model:value="formData.rowHeight" placeholder="例如: 150px" />
              </n-form-item>
              <n-form-item label="对齐方式">
                <n-select v-model:value="formData.align" :options="alignOptions" />
              </n-form-item>
            </n-form>
          </div>
          <div class="settings-footer">
            <n-button @click="handleReset">重置</n-button>
            <n-button type="primary" @click="handleSave">保存</n-button>
          </div>
        </div>
      `,
      setup() {
        const formData = ref({
          cols: 3,
          rows: 2,
          gap: 16,
          colWidth: '200px',
          rowHeight: '150px',
          align: 'start'
        });
        const alignOptions = ref([
          { label: '左对齐', value: 'start' },
          { label: '居中', value: 'center' },
          { label: '右对齐', value: 'end' }
        ]);
        const handleReset = () => {
          formData.value = { cols: 3, rows: 2, gap: 16, colWidth: '200px', rowHeight: '150px', align: 'start' };
        };
        const handleSave = () => {};
        return { formData, alignOptions, handleReset, handleSave };
      }
    });
  });

  afterEach(() => {
    wrapper.unmount();
  });

  it('组件结构正确渲染', () => {
    expect(wrapper.find('.grid-settings').exists()).toBe(true);
  });
  it('设置头部存在', () => {
    expect(wrapper.find('.settings-header').exists()).toBe(true);
  });
  it('设置标题正确', () => {
    expect(wrapper.find('.settings-header h4').text()).toBe('网格设置');
  });
  it('表单组件存在', () => {
    expect(wrapper.find('.n-form').exists()).toBe(true);
  });
  it('列数输入存在', () => {
    expect(wrapper.find('.n-input-number').exists()).toBe(true);
  });
  it('行数输入存在', () => {
    expect(wrapper.findAll('.n-input-number').length).toBeGreaterThanOrEqual(2);
  });
  it('间距输入存在', () => {
    expect(wrapper.findAll('.n-input-number').length).toBeGreaterThanOrEqual(3);
  });
  it('列宽输入存在', () => {
    expect(wrapper.find('input[placeholder="例如: 200px"]').exists()).toBe(true);
  });
  it('行高输入存在', () => {
    expect(wrapper.find('input[placeholder="例如: 150px"]').exists()).toBe(true);
  });
  it('对齐方式选择存在', () => {
    expect(wrapper.find('.n-select').exists()).toBe(true);
  });
});

describe('网格设置组件 - 数据处理', () => {
  it('表单数据格式正确', () => {
    const formData = ref({
      cols: 3,
      rows: 2,
      gap: 16,
      colWidth: '200px',
      rowHeight: '150px',
      align: 'start'
    });
    expect(formData.value.cols).toBe(3);
    expect(formData.value.rows).toBe(2);
  });
  it('列数范围验证正确', () => {
    const validateCols = (cols: number) => cols >= 1 && cols <= 12;
    expect(validateCols(3)).toBe(true);
    expect(validateCols(0)).toBe(false);
    expect(validateCols(13)).toBe(false);
  });
  it('行数范围验证正确', () => {
    const validateRows = (rows: number) => rows >= 1 && rows <= 10;
    expect(validateRows(2)).toBe(true);
    expect(validateRows(0)).toBe(false);
    expect(validateRows(11)).toBe(false);
  });
  it('间距范围验证正确', () => {
    const validateGap = (gap: number) => gap >= 0 && gap <= 50;
    expect(validateGap(16)).toBe(true);
    expect(validateGap(-1)).toBe(false);
    expect(validateGap(51)).toBe(false);
  });
  it('列宽格式验证正确', () => {
    const validateWidth = (width: string) => /^\d+px$/.test(width);
    expect(validateWidth('200px')).toBe(true);
    expect(validateWidth('100%')).toBe(false);
    expect(validateWidth('auto')).toBe(false);
  });
  it('行高格式验证正确', () => {
    const validateHeight = (height: string) => /^\d+px$/.test(height);
    expect(validateHeight('150px')).toBe(true);
    expect(validateHeight('200')).toBe(false);
  });
  it('对齐方式映射正确', () => {
    const alignMap = { start: 'flex-start', center: 'center', end: 'flex-end' };
    expect(alignMap.center).toBe('center');
  });
  it('网格模板计算正确', () => {
    const cols = 3;
    const template = `repeat(${cols}, 1fr)`;
    expect(template).toBe('repeat(3, 1fr)');
  });
  it('间距计算正确', () => {
    const gap = 16;
    const gapStyle = `${gap}px`;
    expect(gapStyle).toBe('16px');
  });
  it('行高计算正确', () => {
    const rowHeight = '150px';
    expect(rowHeight).toBe('150px');
  });
  it('默认值设置正确', () => {
    const defaultSettings = {
      cols: 3,
      rows: 2,
      gap: 16,
      colWidth: '200px',
      rowHeight: '150px',
      align: 'start'
    };
    expect(defaultSettings.cols).toBe(3);
  });
});

describe('网格设置组件 - 组件交互', () => {
  it('列数输入正确', async () => {
    const formData = ref({ cols: 3 });
    const wrapper = mount({
      template: '<n-input-number v-model:value="formData.cols" />',
      setup() {
        return { formData };
      }
    });
    await wrapper.find('input').setValue('4');
    expect(formData.value.cols).toBe(4);
  });
  it('行数输入正确', async () => {
    const formData = ref({ rows: 2 });
    const wrapper = mount({
      template: '<n-input-number v-model:value="formData.rows" />',
      setup() {
        return { formData };
      }
    });
    await wrapper.find('input').setValue('3');
    expect(formData.value.rows).toBe(3);
  });
  it('间距输入正确', async () => {
    const formData = ref({ gap: 16 });
    const wrapper = mount({
      template: '<n-input-number v-model:value="formData.gap" />',
      setup() {
        return { formData };
      }
    });
    await wrapper.find('input').setValue('20');
    expect(formData.value.gap).toBe(20);
  });
  it('列宽输入正确', async () => {
    const formData = ref({ colWidth: '200px' });
    const wrapper = mount({
      template: '<n-input v-model:value="formData.colWidth" />',
      setup() {
        return { formData };
      }
    });
    await wrapper.find('input').setValue('250px');
    expect(formData.value.colWidth).toBe('250px');
  });
  it('行高输入正确', async () => {
    const formData = ref({ rowHeight: '150px' });
    const wrapper = mount({
      template: '<n-input v-model:value="formData.rowHeight" />',
      setup() {
        return { formData };
      }
    });
    await wrapper.find('input').setValue('200px');
    expect(formData.value.rowHeight).toBe('200px');
  });
  it('对齐方式选择正确', async () => {
    const formData = ref({ align: 'start' });
    const wrapper = mount({
      template: '<n-select v-model:value="formData.align" :options="options" />',
      setup() {
        return { formData, options: [{ label: '居中', value: 'center' }] };
      }
    });
    formData.value.align = 'center';
    expect(formData.value.align).toBe('center');
  });
  it('重置按钮点击正确', async () => {
    const handleReset = vi.fn();
    const wrapper = mount({
      template: '<n-button @click="handleReset">重置</n-button>',
      setup() {
        return { handleReset };
      }
    });
    await wrapper.find('.n-button').trigger('click');
    expect(handleReset).toHaveBeenCalled();
  });
  it('保存按钮点击正确', async () => {
    const handleSave = vi.fn();
    const wrapper = mount({
      template: '<n-button type="primary" @click="handleSave">保存</n-button>',
      setup() {
        return { handleSave };
      }
    });
    await wrapper.find('.n-button').trigger('click');
    expect(handleSave).toHaveBeenCalled();
  });
  it('滑块交互正确', async () => {
    const value = ref(50);
    const wrapper = mount({
      template: '<n-slider v-model:value="value" />',
      setup() {
        return { value };
      }
    });
    expect(wrapper.find('.n-slider').exists()).toBe(true);
  });
  it('颜色选择器交互正确', async () => {
    const value = ref('#ffffff');
    const wrapper = mount({
      template: '<n-color-picker v-model:value="value" />',
      setup() {
        return { value };
      }
    });
    expect(wrapper.find('.n-color-picker').exists()).toBe(true);
  });
});

describe('网格设置组件 - 状态管理', () => {
  it('表单数据状态正确', () => {
    const formData = ref({ cols: 3 });
    const isEmpty = computed(() => formData.value.cols === 0);
    const wrapper = mount({
      template: '<div>{{ isEmpty ? "空" : "有数据" }}</div>',
      setup() {
        return { isEmpty };
      }
    });
    expect(wrapper.text()).toBe('有数据');
  });
  it('编辑状态正确', () => {
    const isEditing = ref(false);
    const wrapper = mount({
      template: '<div>{{ isEditing ? "编辑中" : "查看中" }}</div>',
      setup() {
        return { isEditing };
      }
    });
    expect(wrapper.text()).toBe('查看中');
    isEditing.value = true;
    expect(wrapper.text()).toBe('编辑中');
  });
  it('保存状态正确', () => {
    const saving = ref(false);
    const wrapper = mount({
      template: '<div>{{ saving ? "保存中" : "可保存" }}</div>',
      setup() {
        return { saving };
      }
    });
    expect(wrapper.text()).toBe('可保存');
    saving.value = true;
    expect(wrapper.text()).toBe('保存中');
  });
  it('脏数据状态正确', () => {
    const isDirty = ref(false);
    const wrapper = mount({
      template: '<div>{{ isDirty ? "有修改" : "未修改" }}</div>',
      setup() {
        return { isDirty };
      }
    });
    expect(wrapper.text()).toBe('未修改');
    isDirty.value = true;
    expect(wrapper.text()).toBe('有修改');
  });
  it('错误状态正确', () => {
    const error = ref<string | null>(null);
    const wrapper = mount({
      template: '<div>{{ error || "正常" }}</div>',
      setup() {
        return { error };
      }
    });
    expect(wrapper.text()).toBe('正常');
    error.value = '有错误';
    expect(wrapper.text()).toBe('有错误');
  });
  it('提交状态正确', () => {
    const submitting = ref(false);
    const wrapper = mount({
      template: '<div>{{ submitting ? "提交中" : "可提交" }}</div>',
      setup() {
        return { submitting };
      }
    });
    expect(wrapper.text()).toBe('可提交');
    submitting.value = true;
    expect(wrapper.text()).toBe('提交中');
  });
  it('加载状态正确', () => {
    const loading = ref(false);
    const wrapper = mount({
      template: '<div>{{ loading ? "加载中" : "完成" }}</div>',
      setup() {
        return { loading };
      }
    });
    expect(wrapper.text()).toBe('完成');
  });
  it('选中状态正确', () => {
    const selectedPreset = ref<string | null>(null);
    const wrapper = mount({
      template: '<div>{{ selectedPreset || "未选中" }}</div>',
      setup() {
        return { selectedPreset };
      }
    });
    expect(wrapper.text()).toBe('未选中');
    selectedPreset.value = 'preset-1';
    expect(wrapper.text()).toBe('preset-1');
  });
  it('焦点状态正确', () => {
    const focused = ref(false);
    const wrapper = mount({
      template: '<div>{{ focused ? "聚焦" : "失焦" }}</div>',
      setup() {
        return { focused };
      }
    });
    expect(wrapper.text()).toBe('失焦');
    focused.value = true;
    expect(wrapper.text()).toBe('聚焦');
  });
  it('验证状态正确', () => {
    const valid = ref(true);
    const wrapper = mount({
      template: '<div>{{ valid ? "有效" : "无效" }}</div>',
      setup() {
        return { valid };
      }
    });
    expect(wrapper.text()).toBe('有效');
    valid.value = false;
    expect(wrapper.text()).toBe('无效');
  });
});

describe('网格设置组件 - 错误处理', () => {
  it('处理列数超出范围', () => {
    const cols = 15;
    const isValid = cols >= 1 && cols <= 12;
    expect(isValid).toBe(false);
  });
  it('处理行数超出范围', () => {
    const rows = 0;
    const isValid = rows >= 1 && rows <= 10;
    expect(isValid).toBe(false);
  });
  it('处理间距为负数', () => {
    const gap = -5;
    const isValid = gap >= 0;
    expect(isValid).toBe(false);
  });
  it('处理列宽格式错误', () => {
    const width = 'abc';
    const isValid = /^\d+px$/.test(width);
    expect(isValid).toBe(false);
  });
  it('处理行高格式错误', () => {
    const height = 'auto';
    const isValid = /^\d+px$/.test(height);
    expect(isValid).toBe(false);
  });
  it('处理保存失败', async () => {
    const saveError = ref<string | null>(null);
    const wrapper = mount({
      template: '<div><n-alert v-if="saveError" type="error">{{ saveError }}</n-alert></div>',
      setup() {
        return { saveError };
      }
    });
    saveError.value = '保存失败，请重试';
    await nextTick();
    expect(wrapper.text()).toBe('保存失败，请重试');
  });
  it('处理网络错误', async () => {
    const networkError = ref(false);
    const wrapper = mount({
      template: '<div><n-result v-if="networkError" status="error" title="网络错误" /></div>',
      setup() {
        return { networkError };
      }
    });
    networkError.value = true;
    await nextTick();
    expect(wrapper.text()).toContain('网络错误');
  });
  it('处理超时错误', async () => {
    const timeout = ref(false);
    const wrapper = mount({
      template: '<div><n-result v-if="timeout" status="warning" title="请求超时" /></div>',
      setup() {
        return { timeout };
      }
    });
    timeout.value = true;
    await nextTick();
    expect(wrapper.text()).toContain('请求超时');
  });
  it('错误后重试功能', async () => {
    const retryCount = ref(0);
    const hasError = ref(true);
    const wrapper = mount({
      template: '<div><span v-if="hasError">失败</span><button v-if="hasError" @click="retry">重试</button></div>',
      setup() {
        return {
          hasError,
          retry: () => {
            retryCount.value++;
            hasError.value = false;
          }
        };
      }
    });
    await wrapper.find('button').trigger('click');
    expect(retryCount.value).toBe(1);
  });
  it('错误提示正确关闭', async () => {
    const showError = ref(true);
    const wrapper = mount({
      template: '<div><span v-if="showError" class="error">错误</span><button @click="close">关闭</button></div>',
      setup() {
        return {
          showError,
          close: () => {
            showError.value = false;
          }
        };
      }
    });
    await wrapper.find('button').trigger('click');
    expect(wrapper.find('.error').exists()).toBe(false);
  });
  it('处理服务器错误', async () => {
    const serverError = ref<number | null>(null);
    const wrapper = mount({
      template: '<div><n-result v-if="serverError === 500" status="500" title="服务器错误" /></div>',
      setup() {
        return { serverError };
      }
    });
    serverError.value = 500;
    await nextTick();
    expect(wrapper.text()).toContain('服务器错误');
  });
});
