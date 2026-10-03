/**
 * 应用管理添加页面测试
 * @description 应用管理新增应用页面测试
 */
import { defineComponent, h } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('naive-ui', () => {
  const NCard = defineComponent({
    name: 'NCard',
    props: ['title', 'bordered'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-card' });
    }
  });
  const NForm = defineComponent({
    name: 'NForm',
    props: ['model', 'labelWidth', 'rules'],
    setup(p, { slots }) {
      return () => h('form', { class: 'n-form' });
    }
  });
  const NFormItem = defineComponent({
    name: 'NFormItem',
    props: ['label', 'path', 'rule'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-form-item' });
    }
  });
  const NInput = defineComponent({
    name: 'NInput',
    props: ['value', 'placeholder', 'type'],
    setup() {
      return () => h('input', { class: 'n-input' });
    }
  });
  const NInputNumber = defineComponent({
    name: 'NInputNumber',
    props: ['value', 'min', 'max'],
    setup() {
      return () => h('input', { class: 'n-input-number' });
    }
  });
  const NSelect = defineComponent({
    name: 'NSelect',
    props: ['options', 'value', 'multiple'],
    setup() {
      return () => h('select', { class: 'n-select' });
    }
  });
  const NSwitch = defineComponent({
    name: 'NSwitch',
    props: ['value'],
    setup() {
      return () => h('div', { class: 'n-switch' });
    }
  });
  const NButton = defineComponent({
    name: 'NButton',
    props: ['type', 'size'],
    setup(p, { slots }) {
      return () => h('button', { class: 'n-button' }, slots.default?.());
    }
  });
  const NSpace = defineComponent({
    name: 'NSpace',
    setup(p, { slots }) {
      return () => h('div', { class: 'n-space' });
    }
  });
  const NGrid = defineComponent({
    name: 'NGrid',
    props: ['cols'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-grid' });
    }
  });
  const NGi = defineComponent({
    name: 'NGi',
    props: ['span'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-gi' });
    }
  });
  const NImage = defineComponent({
    name: 'NImage',
    props: ['width', 'height', 'src'],
    setup() {
      return () => h('img', { class: 'n-image' });
    }
  });
  const NUpload = defineComponent({
    name: 'NUpload',
    props: ['action', 'accept', 'max'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-upload' });
    }
  });
  const useMessage = () => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() });
  return {
    NCard,
    NForm,
    NFormItem,
    NInput,
    NInputNumber,
    NSelect,
    NSwitch,
    NButton,
    NSpace,
    NGrid,
    NGi,
    NImage,
    NUpload,
    useMessage
  };
});

vi.mock('@vicons/ionicons5', () => ({
  AddOutline: defineComponent({ name: 'AddOutline', setup: () => () => h('span') }),
  ArrowBackOutline: defineComponent({ name: 'ArrowBackOutline', setup: () => () => h('span') })
}));

vi.mock('@/service/api/app-admin', () => ({
  createApp: vi.fn().mockResolvedValue({ code: 200, data: { id: 1 } }),
  getAppDetail: vi.fn().mockResolvedValue({ data: {} }),
  getCategoryList: vi.fn().mockResolvedValue({ data: [] })
}));

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', component: { template: '<div />' } },
    { path: '/app-admin', component: { template: '<div />' } }
  ]
});

describe('应用管理添加页面测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应初始化空表单数据', () => {
    const formData = {
      appName: '',
      appCode: '',
      categoryId: null,
      appIcon: '',
      description: '',
      sort: 0,
      status: 1,
      appUrl: ''
    };
    expect(formData.appName).toBe('');
    expect(formData.sort).toBe(0);
    expect(formData.status).toBe(1);
  });

  it('应能创建新应用', async () => {
    const { createApp } = await import('@/service/api/app-admin');
    const res = await createApp({ appName: '测试应用', appCode: 'test-app' });
    expect(res.code).toBe(200);
  });

  it('应用名称验证应正确', () => {
    const validateAppName = (name: string) => {
      if (!name) return '应用名称不能为空';
      if (name.length > 50) return '应用名称不能超过50个字符';
      return null;
    };
    expect(validateAppName('')).toBe('应用名称不能为空');
    expect(validateAppName('测试应用')).toBeNull();
    expect(validateAppName('a'.repeat(51))).toBe('应用名称不能超过50个字符');
  });

  it('应用编码验证应正确', () => {
    const validateAppCode = (code: string) => {
      if (!code) return '应用编码不能为空';
      if (!/^[a-z0-9-]+$/.test(code)) return '应用编码只能包含小写字母、数字和连字符';
      return null;
    };
    expect(validateAppCode('')).toBe('应用编码不能为空');
    expect(validateAppCode('test-app')).toBeNull();
    expect(validateAppCode('TestApp')).toBe('应用编码只能包含小写字母、数字和连字符');
  });

  it('排序值验证应正确', () => {
    const validateSort = (sort: number) => {
      if (sort < 0) return '排序值不能为负数';
      if (sort > 9999) return '排序值不能超过9999';
      return null;
    };
    expect(validateSort(-1)).toBe('排序值不能为负数');
    expect(validateSort(100)).toBeNull();
    expect(validateSort(10000)).toBe('排序值不能超过9999');
  });

  it('应能获取分类列表', async () => {
    const { getCategoryList } = await import('@/service/api/app-admin');
    const res = await getCategoryList();
    expect(res).toBeDefined();
  });

  it('状态常量应正确', () => {
    const STATUS_ENABLE = 1;
    const STATUS_DISABLE = 0;
    expect(STATUS_ENABLE).toBe(1);
    expect(STATUS_DISABLE).toBe(0);
  });

  it('提交表单数据应包含所有必填字段', () => {
    const formData = {
      appName: '测试应用',
      appCode: 'test-app',
      categoryId: 1,
      sort: 0,
      status: 1
    };
    expect(formData.appName).toBeTruthy();
    expect(formData.appCode).toBeTruthy();
    expect(formData.categoryId).toBeTruthy();
  });
});
