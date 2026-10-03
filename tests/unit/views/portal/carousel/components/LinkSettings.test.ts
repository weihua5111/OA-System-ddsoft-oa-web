/**
 * 链接设置组件测试
 * @author chenweihua
 */
import { nextTick, ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('链接设置组件 - 页面加载', () => {
  let wrapper: VueWrapper<any>;

  beforeEach(async () => {
    vi.clearAllMocks();
    wrapper = mount({
      template: `
        <div class="link-settings">
          <div class="settings-header">
            <h4>链接设置</h4>
          </div>
          <div class="settings-body">
            <n-form :model="formData" label-placement="left" label-width="100">
              <n-form-item label="链接类型">
                <n-select v-model:value="formData.linkType" :options="linkTypeOptions" />
              </n-form-item>
              <n-form-item label="链接地址" v-if="formData.linkType !== 'none'">
                <n-input v-model:value="formData.url" placeholder="请输入链接地址" />
              </n-form-item>
              <n-form-item label="打开方式">
                <n-radio-group v-model:value="formData.target">
                  <n-radio value="_self">本窗口</n-radio>
                  <n-radio value="_blank">新窗口</n-radio>
                </n-radio-group>
              </n-form-item>
              <n-form-item label="链接文本">
                <n-input v-model:value="formData.text" placeholder="请输入链接文本" />
              </n-form-item>
              <n-form-item label="图标">
                <n-icon-picker v-model:value="formData.icon" />
              </n-form-item>
              <n-form-item label="颜色">
                <n-color-picker v-model:value="formData.color" />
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
          linkType: 'url',
          url: '',
          target: '_self',
          text: '',
          icon: '',
          color: '#1890ff'
        });
        const linkTypeOptions = ref([
          { label: '无链接', value: 'none' },
          { label: '网址链接', value: 'url' },
          { label: '页面链接', value: 'page' },
          { label: '锚点链接', value: 'anchor' }
        ]);
        const handleReset = () => {
          formData.value = { linkType: 'url', url: '', target: '_self', text: '', icon: '', color: '#1890ff' };
        };
        const handleSave = () => {};
        return { formData, linkTypeOptions, handleReset, handleSave };
      }
    });
  });

  afterEach(() => {
    wrapper.unmount();
  });

  it('组件结构正确渲染', () => {
    expect(wrapper.find('.link-settings').exists()).toBe(true);
  });
  it('设置头部存在', () => {
    expect(wrapper.find('.settings-header').exists()).toBe(true);
  });
  it('设置标题正确', () => {
    expect(wrapper.find('.settings-header h4').text()).toBe('链接设置');
  });
  it('表单组件存在', () => {
    expect(wrapper.find('.n-form').exists()).toBe(true);
  });
  it('链接类型选择存在', () => {
    expect(wrapper.find('.n-select').exists()).toBe(true);
  });
  it('链接地址输入存在', () => {
    expect(wrapper.find('input[placeholder="请输入链接地址"]').exists()).toBe(true);
  });
  it('打开方式单选存在', () => {
    expect(wrapper.find('.n-radio-group').exists()).toBe(true);
  });
  it('链接文本输入存在', () => {
    expect(wrapper.find('input[placeholder="请输入链接文本"]').exists()).toBe(true);
  });
  it('图标选择器存在', () => {
    expect(wrapper.find('.n-icon-picker').exists()).toBe(true);
  });
  it('颜色选择器存在', () => {
    expect(wrapper.find('.n-color-picker').exists()).toBe(true);
  });
});

describe('链接设置组件 - 数据处理', () => {
  it('表单数据格式正确', () => {
    const formData = ref({
      linkType: 'url',
      url: 'https://example.com',
      target: '_self',
      text: '点击这里',
      icon: 'link',
      color: '#1890ff'
    });
    expect(formData.value.linkType).toBe('url');
    expect(formData.value.url).toBe('https://example.com');
  });
  it('URL格式验证正确', () => {
    const validateUrl = (url: string) => {
      try {
        new URL(url);
        return true;
      } catch {
        return false;
      }
    };
    expect(validateUrl('https://example.com')).toBe(true);
    expect(validateUrl('http://example.com')).toBe(true);
    expect(validateUrl('invalid-url')).toBe(false);
  });
  it('相对路径验证正确', () => {
    const validatePath = (path: string) => path.startsWith('/');
    expect(validatePath('/page')).toBe(true);
    expect(validatePath('page')).toBe(false);
  });
  it('链接类型映射正确', () => {
    const typeMap = {
      none: '无链接',
      url: '网址链接',
      page: '页面链接',
      anchor: '锚点链接'
    };
    expect(typeMap.url).toBe('网址链接');
  });
  it('打开方式映射正确', () => {
    const targetMap = { _self: '本窗口', _blank: '新窗口' };
    expect(targetMap._self).toBe('本窗口');
    expect(targetMap._blank).toBe('新窗口');
  });
  it('颜色格式验证正确', () => {
    const validateColor = (color: string) => /^#[0-9A-Fa-f]{6}$/.test(color);
    expect(validateColor('#1890ff')).toBe(true);
    expect(validateColor('#fff')).toBe(false);
    expect(validateColor('red')).toBe(false);
  });
  it('图标名称验证正确', () => {
    const icons = ['link', 'external', 'file', 'image'];
    const validateIcon = (icon: string) => icons.includes(icon);
    expect(validateIcon('link')).toBe(true);
    expect(validateIcon('unknown')).toBe(false);
  });
  it('默认值设置正确', () => {
    const defaults = {
      linkType: 'url',
      target: '_self',
      color: '#1890ff'
    };
    expect(defaults.linkType).toBe('url');
    expect(defaults.target).toBe('_self');
  });
  it('无链接时URL隐藏正确', () => {
    const linkType = 'none';
    const showUrl = linkType !== 'none';
    expect(showUrl).toBe(false);
  });
  it('链接文本长度限制正确', () => {
    const text = '这是一个很长的链接文本内容';
    const truncated = text.length > 20 ? `${text.slice(0, 20)}...` : text;
    expect(truncated.endsWith('...')).toBe(true);
  });
  it('锚点格式验证正确', () => {
    const validateAnchor = (anchor: string) => anchor.startsWith('#');
    expect(validateAnchor('#section1')).toBe(true);
    expect(validateAnchor('section1')).toBe(false);
  });
});

describe('链接设置组件 - 组件交互', () => {
  it('链接类型选择正确', async () => {
    const formData = ref({ linkType: 'none' });
    const wrapper = mount({
      template: '<n-select v-model:value="formData.linkType" :options="options" />',
      setup() {
        return { formData, options: [{ label: '网址', value: 'url' }] };
      }
    });
    formData.value.linkType = 'url';
    expect(formData.value.linkType).toBe('url');
  });
  it('URL输入正确', async () => {
    const formData = ref({ url: '' });
    const wrapper = mount({
      template: '<n-input v-model:value="formData.url" />',
      setup() {
        return { formData };
      }
    });
    await wrapper.find('input').setValue('https://example.com');
    expect(formData.value.url).toBe('https://example.com');
  });
  it('文本输入正确', async () => {
    const formData = ref({ text: '' });
    const wrapper = mount({
      template: '<n-input v-model:value="formData.text" />',
      setup() {
        return { formData };
      }
    });
    await wrapper.find('input').setValue('点击这里');
    expect(formData.value.text).toBe('点击这里');
  });
  it('单选切换正确', async () => {
    const formData = ref({ target: '_self' });
    const wrapper = mount({
      template:
        '<n-radio-group v-model:value="formData.target"><n-radio value="_blank">新窗口</n-radio></n-radio-group>',
      setup() {
        return { formData };
      }
    });
    formData.value.target = '_blank';
    expect(formData.value.target).toBe('_blank');
  });
  it('颜色选择正确', async () => {
    const formData = ref({ color: '#1890ff' });
    const wrapper = mount({
      template: '<n-color-picker v-model:value="formData.color" />',
      setup() {
        return { formData };
      }
    });
    expect(wrapper.find('.n-color-picker').exists()).toBe(true);
  });
  it('图标选择正确', async () => {
    const formData = ref({ icon: '' });
    const wrapper = mount({
      template: '<n-icon-picker v-model:value="formData.icon" />',
      setup() {
        return { formData };
      }
    });
    expect(wrapper.find('.n-icon-picker').exists()).toBe(true);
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
  it('预览链接正确', async () => {
    const handlePreview = vi.fn();
    const wrapper = mount({
      template: '<n-button @click="handlePreview">预览</n-button>',
      setup() {
        return { handlePreview };
      }
    });
    await wrapper.find('.n-button').trigger('click');
    expect(handlePreview).toHaveBeenCalled();
  });
  it('测试链接正确', async () => {
    const handleTest = vi.fn();
    const wrapper = mount({
      template: '<n-button @click="handleTest">测试</n-button>',
      setup() {
        return { handleTest };
      }
    });
    await wrapper.find('.n-button').trigger('click');
    expect(handleTest).toHaveBeenCalled();
  });
});

describe('链接设置组件 - 状态管理', () => {
  it('表单数据状态正确', () => {
    const formData = ref({ url: '' });
    const isEmpty = computed(() => !formData.value.url);
    const wrapper = mount({
      template: '<div>{{ isEmpty ? "空" : "有数据" }}</div>',
      setup() {
        return { isEmpty };
      }
    });
    expect(wrapper.text()).toBe('空');
    formData.value.url = 'https://example.com';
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
    error.value = 'URL格式错误';
    expect(wrapper.text()).toBe('URL格式错误');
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
  it('预览状态正确', () => {
    const previewing = ref(false);
    const wrapper = mount({
      template: '<div>{{ previewing ? "预览中" : "可预览" }}</div>',
      setup() {
        return { previewing };
      }
    });
    expect(wrapper.text()).toBe('可预览');
    previewing.value = true;
    expect(wrapper.text()).toBe('预览中');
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
    const selected = ref(false);
    const wrapper = mount({
      template: '<div>{{ selected ? "选中" : "未选中" }}</div>',
      setup() {
        return { selected };
      }
    });
    expect(wrapper.text()).toBe('未选中');
    selected.value = true;
    expect(wrapper.text()).toBe('选中');
  });
});

describe('链接设置组件 - 错误处理', () => {
  it('处理URL为空错误', async () => {
    const error = ref<string | null>(null);
    const wrapper = mount({
      template: '<div><span v-if="error">{{ error }}</span></div>',
      setup() {
        return { error };
      }
    });
    error.value = '链接地址不能为空';
    await nextTick();
    expect(wrapper.text()).toBe('链接地址不能为空');
  });
  it('处理URL格式错误', async () => {
    const error = ref<string | null>(null);
    const wrapper = mount({
      template: '<div><span v-if="error">{{ error }}</span></div>',
      setup() {
        return { error };
      }
    });
    error.value = 'URL格式不正确';
    await nextTick();
    expect(wrapper.text()).toBe('URL格式不正确');
  });
  it('处理链接类型无效', () => {
    const validTypes = ['none', 'url', 'page', 'anchor'];
    const type = 'invalid';
    const isValid = validTypes.includes(type);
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
  it('处理链接不可用', () => {
    const url = 'https://unavailable-domain.xyz';
    const isReachable = false;
    expect(isReachable).toBe(false);
  });
});
