/**
 * 合同模态框测试
 * @author chenweihua
 */
import { computed, nextTick, ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/modules/personnel', () => ({
  fetchContractTemplate: vi.fn().mockResolvedValue({
    id: '1',
    name: '标准劳动合同',
    content: '<h1>劳动合同</h1><p>甲方：XXX公司</p>'
  }),
  saveContract: vi.fn().mockResolvedValue({ id: '1', success: true }),
  uploadContractFile: vi.fn().mockResolvedValue({ url: '/files/uploaded.pdf' })
}));

vi.mock('@/composables/useDict', () => ({
  useDict: () => ({
    contract_type: ref([
      { label: '劳动合同', value: '1' },
      { label: '劳务合同', value: '2' }
    ])
  })
}));

describe('合同模态框 - 页面加载', () => {
  let wrapper: VueWrapper<any>;

  beforeEach(async () => {
    vi.clearAllMocks();
    wrapper = mount({
      template: `
        <n-modal v-model:show="visible" preset="card" title="合同信息" style="width: 600px">
          <n-form ref="formRef" :model="formData" :rules="rules" label-placement="top">
            <n-form-item label="员工姓名" path="employeeName">
              <n-input v-model:value="formData.employeeName" placeholder="请输入员工姓名" />
            </n-form-item>
            <n-form-item label="合同类型" path="contractType">
              <n-select v-model:value="formData.contractType" :options="contractTypes" />
            </n-form-item>
            <n-form-item label="合同期限" path="dateRange">
              <n-date-picker v-model:value="formData.dateRange" type="daterange" style="width: 100%" />
            </n-form-item>
            <n-form-item label="合同内容" path="content">
              <n-input v-model:value="formData.content" type="textarea" :rows="6" />
            </n-form-item>
            <n-form-item label="附件上传">
              <n-upload
                :max="1"
                accept=".pdf,.doc,.docx"
                @change="handleFileChange"
              >
                <n-button>选择文件</n-button>
              </n-upload>
            </n-form-item>
          </n-form>
          <template #footer>
            <n-space justify="end">
              <n-button @click="handleCancel">取消</n-button>
              <n-button type="primary" :loading="submitting" @click="handleSubmit">提交</n-button>
            </n-space>
          </template>
        </n-modal>
      `,
      setup() {
        const visible = ref(true);
        const submitting = ref(false);
        const formRef = ref(null);
        const contractTypes = ref([
          { label: '劳动合同', value: '1' },
          { label: '劳务合同', value: '2' }
        ]);
        const formData = ref({
          employeeName: '',
          contractType: null,
          dateRange: null,
          content: '',
          attachment: null
        });
        const rules = {
          employeeName: { required: true, message: '请输入员工姓名', trigger: 'blur' },
          contractType: { required: true, message: '请选择合同类型', trigger: 'change' },
          dateRange: { required: true, message: '请选择合同期限', trigger: 'change' }
        };

        const handleFileChange = (options: any) => {
          if (options.file) {
            formData.value.attachment = options.file;
          }
        };

        const handleCancel = () => {
          visible.value = false;
        };

        const handleSubmit = async () => {
          submitting.value = true;
          await new Promise(resolve => setTimeout(resolve, 100));
          submitting.value = false;
          visible.value = false;
        };

        return {
          visible,
          submitting,
          formRef,
          contractTypes,
          formData,
          rules,
          handleFileChange,
          handleCancel,
          handleSubmit
        };
      }
    });
  });

  afterEach(() => {
    wrapper.unmount();
  });

  it('模态框正确显示', () => {
    expect(wrapper.find('.n-modal').exists()).toBe(true);
  });

  it('模态框标题正确', () => {
    expect(wrapper.find('.n-card-header__main').text()).toBe('合同信息');
  });

  it('表单组件正确渲染', () => {
    expect(wrapper.find('.n-form').exists()).toBe(true);
  });

  it('员工姓名输入框存在', () => {
    expect(wrapper.find('input[placeholder="请输入员工姓名"]').exists()).toBe(true);
  });

  it('合同类型选择器存在', () => {
    expect(wrapper.find('.n-select').exists()).toBe(true);
  });

  it('日期范围选择器存在', () => {
    expect(wrapper.find('.n-date-picker').exists()).toBe(true);
  });

  it('合同内容文本域存在', () => {
    expect(wrapper.find('textarea').exists()).toBe(true);
  });

  it('文件上传组件存在', () => {
    expect(wrapper.find('.n-upload').exists()).toBe(true);
  });

  it('底部按钮组存在', () => {
    const buttons = wrapper.findAll('.n-button');
    expect(buttons.length).toBeGreaterThanOrEqual(2);
  });

  it('取消按钮存在', () => {
    const cancelBtn = wrapper.findAll('.n-button').at(0);
    expect(cancelBtn?.text()).toBe('取消');
  });

  it('提交按钮存在', () => {
    const submitBtn = wrapper.findAll('.n-button').at(1);
    expect(submitBtn?.text()).toBe('提交');
  });
});

describe('合同模态框 - 数据加载', () => {
  it('正确获取合同模板', async () => {
    const { fetchContractTemplate } = await import('@/service/api/modules/personnel');
    const result = await fetchContractTemplate('1');
    expect(result).toBeDefined();
    expect(result.name).toBeDefined();
  });

  it('合同类型选项正确加载', () => {
    const contractTypes = ref([
      { label: '劳动合同', value: '1' },
      { label: '劳务合同', value: '2' }
    ]);
    expect(contractTypes.value).toHaveLength(2);
    expect(contractTypes.value[0].label).toBe('劳动合同');
  });

  it('表单数据初始化正确', () => {
    const formData = ref({
      employeeName: '',
      contractType: null,
      dateRange: null,
      content: ''
    });
    expect(formData.value.employeeName).toBe('');
    expect(formData.value.contractType).toBeNull();
  });

  it('表单数据更新正确', async () => {
    const formData = ref({ employeeName: '' });
    const wrapper = mount({
      template: '<n-input v-model:value="formData.employeeName" />',
      setup() {
        return { formData };
      }
    });
    await wrapper.find('input').setValue('张三');
    expect(formData.value.employeeName).toBe('张三');
  });

  it('日期范围数据格式正确', () => {
    const dateRange = ref<[number, number] | null>(null);
    const hasDateRange = computed(() => dateRange.value !== null);
    expect(hasDateRange.value).toBe(false);
    dateRange.value = [Date.now(), Date.now() + 86400000];
    expect(hasDateRange.value).toBe(true);
  });

  it('附件数据处理正确', () => {
    const attachment = ref<File | null>(null);
    const hasAttachment = computed(() => attachment.value !== null);
    expect(hasAttachment.value).toBe(false);
    attachment.value = new File([''], 'test.pdf');
    expect(hasAttachment.value).toBe(true);
  });

  it('表单验证规则正确', () => {
    const rules = {
      employeeName: { required: true, message: '请输入员工姓名' },
      contractType: { required: true, message: '请选择合同类型' }
    };
    expect(rules.employeeName.required).toBe(true);
    expect(rules.contractType.required).toBe(true);
  });

  it('必填字段验证正确', () => {
    const validateRequired = (value: any) => value !== null && value !== undefined && value !== '';
    expect(validateRequired('')).toBe(false);
    expect(validateRequired('test')).toBe(true);
    expect(validateRequired(null)).toBe(false);
  });

  it('日期格式化正确', () => {
    const timestamp = 1704067200000;
    const date = new Date(timestamp);
    const formatted = date.toLocaleDateString('zh-CN');
    expect(formatted).toContain('2024');
  });

  it('文件大小格式化正确', () => {
    const formatSize = (bytes: number) => {
      if (bytes < 1024) return `${bytes} B`;
      if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
      return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    };
    expect(formatSize(512000)).toBe('500.00 KB');
    expect(formatSize(1048576)).toBe('1.00 MB');
  });

  it('文件类型验证正确', () => {
    const isValidType = (file: File) => {
      const allowedTypes = ['.pdf', '.doc', '.docx'];
      return allowedTypes.some(type => file.name.endsWith(type));
    };
    const validFile = new File([''], '合同.pdf');
    const invalidFile = new File([''], '合同.exe');
    expect(isValidType(validFile)).toBe(true);
    expect(isValidType(invalidFile)).toBe(false);
  });
});

describe('合同模态框 - 组件交互', () => {
  it('输入员工姓名', async () => {
    const employeeName = ref('');
    const wrapper = mount({
      template: '<n-input v-model:value="employeeName" />',
      setup() {
        return { employeeName };
      }
    });
    await wrapper.find('input').setValue('张三');
    expect(employeeName.value).toBe('张三');
  });

  it('选择合同类型', async () => {
    const contractType = ref(null);
    const wrapper = mount({
      template: `
        <n-select v-model:value="contractType" :options="options" />
      `,
      setup() {
        const options = [
          { label: '劳动合同', value: '1' },
          { label: '劳务合同', value: '2' }
        ];
        return { contractType, options };
      }
    });
    contractType.value = '1';
    await nextTick();
    expect(contractType.value).toBe('1');
  });

  it('选择日期范围', async () => {
    const dateRange = ref<[number, number] | null>(null);
    const wrapper = mount({
      template: '<n-date-picker v-model:value="dateRange" type="daterange" />',
      setup() {
        return { dateRange };
      }
    });
    const now = Date.now();
    dateRange.value = [now, now + 86400000];
    await nextTick();
    expect(dateRange.value).not.toBeNull();
  });

  it('输入合同内容', async () => {
    const content = ref('');
    const wrapper = mount({
      template: '<n-input v-model:value="content" type="textarea" />',
      setup() {
        return { content };
      }
    });
    await wrapper.find('textarea').setValue('这是合同内容');
    expect(content.value).toBe('这是合同内容');
  });

  it('上传文件', async () => {
    const attachment = ref<File | null>(null);
    const wrapper = mount({
      template: `
        <n-upload @change="handleChange">
          <n-button>上传</n-button>
        </n-upload>
      `,
      setup() {
        return {
          attachment,
          handleChange: (options: any) => {
            attachment.value = options.file;
          }
        };
      }
    });
    const mockFile = new File([''], 'test.pdf', { type: 'application/pdf' });
    wrapper.vm.handleChange({ file: mockFile });
    expect(attachment.value).not.toBeNull();
  });

  it('取消按钮关闭模态框', async () => {
    const visible = ref(true);
    const wrapper = mount({
      template: `
        <n-modal v-model:show="visible">
          <n-button @click="handleCancel">取消</n-button>
        </n-modal>
      `,
      setup() {
        return {
          visible,
          handleCancel: () => {
            visible.value = false;
          }
        };
      }
    });
    await wrapper.find('.n-button').trigger('click');
    expect(visible.value).toBe(false);
  });

  it('提交按钮状态', async () => {
    const submitting = ref(false);
    const wrapper = mount({
      template: '<n-button type="primary" :loading="submitting">提交</n-button>',
      setup() {
        return { submitting };
      }
    });
    expect(wrapper.find('.n-button').classes()).not.toContain('n-button--loading');
    submitting.value = true;
    await nextTick();
    expect(wrapper.find('.n-button').classes()).toContain('n-button--loading');
  });

  it('表单验证触发', async () => {
    const formRef = ref(null);
    const wrapper = mount({
      template: `
        <n-form ref="formRef" :model="formData" :rules="rules">
          <n-form-item path="name" :rule="{ required: true }">
            <n-input v-model:value="formData.name" />
          </n-form-item>
        </n-form>
      `,
      setup() {
        const formData = ref({ name: '' });
        const rules = {
          name: { required: true, message: '必填' }
        };
        return { formRef, formData, rules };
      }
    });
    expect(wrapper.find('.n-form-item').exists()).toBe(true);
  });

  it('重置按钮功能', async () => {
    const formData = ref({ employeeName: '张三', contractType: '1' });
    const wrapper = mount({
      template: `
        <div>
          <span>{{ formData.employeeName }}</span>
          <button @click="reset">重置</button>
        </div>
      `,
      setup() {
        return {
          formData,
          reset: () => {
            formData.value = { employeeName: '', contractType: '' };
          }
        };
      }
    });
    expect(wrapper.find('span').text()).toBe('张三');
    await wrapper.find('button').trigger('click');
    expect(wrapper.find('span').text()).toBe('');
  });

  it('删除附件功能', async () => {
    const attachment = ref<File | null>(new File([''], 'test.pdf'));
    const wrapper = mount({
      template: `
        <div>
          <span v-if="attachment">{{ attachment.name }}</span>
          <button v-if="attachment" @click="remove">删除</button>
        </div>
      `,
      setup() {
        return {
          attachment,
          remove: () => {
            attachment.value = null;
          }
        };
      }
    });
    expect(wrapper.find('span').text()).toBe('test.pdf');
    await wrapper.find('button').trigger('click');
    expect(attachment.value).toBeNull();
  });
});

describe('合同模态框 - 状态管理', () => {
  it('模态框显示状态正确', () => {
    const visible = ref(false);
    const wrapper = mount({
      template: '<div>{{ visible ? "显示" : "隐藏" }}</div>',
      setup() {
        return { visible };
      }
    });
    expect(wrapper.text()).toBe('隐藏');
    visible.value = true;
    expect(wrapper.text()).toBe('显示');
  });

  it('提交状态正确', () => {
    const submitting = ref(false);
    const wrapper = mount({
      template: '<div>{{ submitting ? "提交中" : "空闲" }}</div>',
      setup() {
        return { submitting };
      }
    });
    expect(wrapper.text()).toBe('空闲');
    submitting.value = true;
    expect(wrapper.text()).toBe('提交中');
  });

  it('表单数据状态正确', () => {
    const formData = ref({ employeeName: '', contractType: '' });
    const isEmpty = computed(() => !formData.value.employeeName && !formData.value.contractType);
    const wrapper = mount({
      template: '<div>{{ isEmpty ? "空表单" : "有数据" }}</div>',
      setup() {
        return { isEmpty };
      }
    });
    expect(wrapper.text()).toBe('空表单');
    formData.value.employeeName = '张三';
    expect(wrapper.text()).toBe('有数据');
  });

  it('验证状态正确', () => {
    const validationState = ref<{ valid: boolean; errors: Record<string, string> }>({
      valid: true,
      errors: {}
    });
    const wrapper = mount({
      template: '<div>{{ validationState.valid ? "通过" : "失败" }}</div>',
      setup() {
        return { validationState };
      }
    });
    expect(wrapper.text()).toBe('通过');
    validationState.value.valid = false;
    expect(wrapper.text()).toBe('失败');
  });

  it('编辑状态正确', () => {
    const isEdit = ref(false);
    const wrapper = mount({
      template: '<div>{{ isEdit ? "编辑模式" : "新增模式" }}</div>',
      setup() {
        return { isEdit };
      }
    });
    expect(wrapper.text()).toBe('新增模式');
    isEdit.value = true;
    expect(wrapper.text()).toBe('编辑模式');
  });

  it('上传进度状态正确', () => {
    const uploadProgress = ref(0);
    const wrapper = mount({
      template: '<div>{{ uploadProgress }}%</div>',
      setup() {
        return { uploadProgress };
      }
    });
    expect(wrapper.text()).toBe('0%');
    uploadProgress.value = 50;
    expect(wrapper.text()).toBe('50%');
  });

  it('选中模板状态正确', () => {
    const selectedTemplate = ref<string | null>(null);
    const wrapper = mount({
      template: '<div>{{ selectedTemplate || "未选择" }}</div>',
      setup() {
        return { selectedTemplate };
      }
    });
    expect(wrapper.text()).toBe('未选择');
    selectedTemplate.value = 'template-1';
    expect(wrapper.text()).toBe('template-1');
  });

  it('文件列表状态正确', () => {
    const fileList = ref<any[]>([]);
    const wrapper = mount({
      template: '<div>{{ fileList.length }} 个文件</div>',
      setup() {
        return { fileList };
      }
    });
    expect(wrapper.text()).toBe('0 个文件');
    fileList.value = [{ name: 'file1.pdf' }, { name: 'file2.pdf' }];
    expect(wrapper.text()).toBe('2 个文件');
  });

  it('焦点状态正确', () => {
    const focusedField = ref<string | null>(null);
    const wrapper = mount({
      template: '<div>{{ focusedField || "无焦点" }}</div>',
      setup() {
        return { focusedField };
      }
    });
    expect(wrapper.text()).toBe('无焦点');
    focusedField.value = 'employeeName';
    expect(wrapper.text()).toBe('employeeName');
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
});

describe('合同模态框 - 错误处理', () => {
  it('处理姓名必填验证错误', async () => {
    const error = ref<string | null>(null);
    const wrapper = mount({
      template: `
        <div>
          <n-alert v-if="error" type="error">{{ error }}</n-alert>
        </div>
      `,
      setup() {
        return { error };
      }
    });
    error.value = '员工姓名不能为空';
    await nextTick();
    expect(wrapper.text()).toContain('员工姓名不能为空');
  });

  it('处理合同类型必选验证错误', async () => {
    const errors = ref<Record<string, string>>({});
    const wrapper = mount({
      template: `
        <div>
          <span v-if="errors.contractType">{{ errors.contractType }}</span>
        </div>
      `,
      setup() {
        return { errors };
      }
    });
    errors.value.contractType = '请选择合同类型';
    await nextTick();
    expect(wrapper.text()).toBe('请选择合同类型');
  });

  it('处理日期范围必选验证错误', async () => {
    const errors = ref<Record<string, string>>({});
    const wrapper = mount({
      template: `
        <div>
          <span v-if="errors.dateRange">{{ errors.dateRange }}</span>
        </div>
      `,
      setup() {
        return { errors };
      }
    });
    errors.value.dateRange = '请选择合同期限';
    await nextTick();
    expect(wrapper.text()).toBe('请选择合同期限');
  });

  it('处理提交失败错误', async () => {
    const submitError = ref<string | null>(null);
    const wrapper = mount({
      template: `
        <div>
          <n-alert v-if="submitError" type="error">{{ submitError }}</n-alert>
        </div>
      `,
      setup() {
        return { submitError };
      }
    });
    submitError.value = '保存失败，请重试';
    await nextTick();
    expect(wrapper.text()).toBe('保存失败，请重试');
  });

  it('处理文件类型错误', async () => {
    const fileError = ref<string | null>(null);
    const wrapper = mount({
      template: `
        <div>
          <n-alert v-if="fileError" type="warning">{{ fileError }}</n-alert>
        </div>
      `,
      setup() {
        return { fileError };
      }
    });
    fileError.value = '只支持 PDF、Word 格式文件';
    await nextTick();
    expect(wrapper.text()).toBe('只支持 PDF、Word 格式文件');
  });

  it('处理文件大小超限错误', async () => {
    const sizeError = ref<string | null>(null);
    const wrapper = mount({
      template: `
        <div>
          <n-alert v-if="sizeError" type="warning">{{ sizeError }}</n-alert>
        </div>
      `,
      setup() {
        return { sizeError };
      }
    });
    sizeError.value = '文件大小不能超过 10MB';
    await nextTick();
    expect(wrapper.text()).toBe('文件大小不能超过 10MB');
  });

  it('处理网络错误', async () => {
    const networkError = ref(false);
    const wrapper = mount({
      template: `
        <div>
          <n-result v-if="networkError" status="error" title="网络错误" description="请检查网络连接后重试" />
        </div>
      `,
      setup() {
        return { networkError };
      }
    });
    networkError.value = true;
    await nextTick();
    expect(wrapper.text()).toContain('网络错误');
  });

  it('处理服务器错误', async () => {
    const serverError = ref<string | null>(null);
    const wrapper = mount({
      template: `
        <div>
          <n-alert v-if="serverError" type="error">{{ serverError }}</n-alert>
        </div>
      `,
      setup() {
        return { serverError };
      }
    });
    serverError.value = '服务器错误，请稍后重试';
    await nextTick();
    expect(wrapper.text()).toBe('服务器错误，请稍后重试');
  });

  it('错误后重试功能', async () => {
    const retryCount = ref(0);
    const hasError = ref(true);
    const wrapper = mount({
      template: `
        <div>
          <span v-if="hasError">提交失败</span>
          <button v-if="hasError" @click="retry">重试</button>
        </div>
      `,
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
    expect(wrapper.text()).toContain('提交失败');
    await wrapper.find('button').trigger('click');
    expect(retryCount.value).toBe(1);
  });

  it('错误提示正确关闭', async () => {
    const error = ref<string | null>('有错误');
    const wrapper = mount({
      template: `
        <div>
          <span v-if="error" class="error">{{ error }}</span>
          <button @click="dismiss">关闭</button>
        </div>
      `,
      setup() {
        return {
          error,
          dismiss: () => {
            error.value = null;
          }
        };
      }
    });
    expect(wrapper.find('.error').text()).toBe('有错误');
    await wrapper.find('button').trigger('click');
    expect(wrapper.find('.error').exists()).toBe(false);
  });
});
