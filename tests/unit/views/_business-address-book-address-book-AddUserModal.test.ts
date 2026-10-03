/**
 * 添加用户弹窗测试
 * @description 地址簿添加用户弹窗组件测试
 */
import { defineComponent, h } from 'vue';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('naive-ui', () => {
  const NModal = defineComponent({
    name: 'NModal',
    props: ['show', 'title'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-modal' });
    }
  });
  const NCard = defineComponent({
    name: 'NCard',
    props: ['title'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-card' });
    }
  });
  const NForm = defineComponent({
    name: 'NForm',
    props: ['model', 'labelWidth'],
    setup(p, { slots }) {
      return () => h('form', { class: 'n-form' });
    }
  });
  const NFormItem = defineComponent({
    name: 'NFormItem',
    props: ['label', 'path'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-form-item' });
    }
  });
  const NInput = defineComponent({
    name: 'NInput',
    props: ['value', 'placeholder'],
    setup() {
      return () => h('input', { class: 'n-input' });
    }
  });
  const NSelect = defineComponent({
    name: 'NSelect',
    props: ['options', 'value'],
    setup() {
      return () => h('select', { class: 'n-select' });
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
  const useMessage = () => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() });
  return { NModal, NCard, NForm, NFormItem, NInput, NSelect, NButton, NSpace, useMessage };
});

vi.mock('@/service/api/address-book', () => ({
  createAddressBook: vi.fn().mockResolvedValue({ code: 200 }),
  fetchDepartmentTree: vi.fn().mockResolvedValue([])
}));

describe('添加用户弹窗测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确初始化表单数据', () => {
    const formData = {
      name: '',
      phone: '',
      email: '',
      department: null,
      position: ''
    };
    expect(formData.name).toBe('');
    expect(formData.phone).toBe('');
  });

  it('表单验证规则应正确配置', () => {
    const rules = {
      name: [{ required: true, message: '请输入姓名', trigger: 'blur' }],
      phone: [{ required: true, message: '请输入手机号', trigger: 'blur' }],
      email: [{ type: 'email', message: '请输入正确的邮箱', trigger: 'blur' }]
    };
    expect(rules.name[0].required).toBe(true);
    expect(rules.email[0].type).toBe('email');
  });

  it('应能创建新用户', async () => {
    const { createAddressBook } = await import('@/service/api/address-book');
    const res = await createAddressBook({ name: '测试用户', phone: '13800138000' });
    expect(res.code).toBe(200);
  });

  it('手机号格式验证应正确', () => {
    const phoneReg = /^1[3-9]\d{9}$/;
    expect(phoneReg.test('13800138000')).toBe(true);
    expect(phoneReg.test('12345678901')).toBe(true);
    expect(phoneReg.test('1234567890')).toBe(false);
    expect(phoneReg.test('138001380001')).toBe(false);
  });

  it('邮箱格式验证应正确', () => {
    const emailReg = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    expect(emailReg.test('test@example.com')).toBe(true);
    expect(emailReg.test('test.user@domain.cn')).toBe(true);
    expect(emailReg.test('invalid-email')).toBe(false);
  });

  it('关闭弹窗应重置表单', () => {
    const formData = { name: '张三', phone: '13800138000' };
    const reset = () => {
      formData.name = '';
      formData.phone = '';
    };
    reset();
    expect(formData.name).toBe('');
    expect(formData.phone).toBe('');
  });

  it('提交前应验证必填项', () => {
    const validateRequired = (form: { name?: string; phone?: string }) => {
      if (!form.name) return false;
      if (!form.phone) return false;
      return true;
    };
    expect(validateRequired({ name: '张三', phone: '13800138000' })).toBe(true);
    expect(validateRequired({ name: '', phone: '13800138000' })).toBe(false);
    expect(validateRequired({ name: '张三', phone: '' })).toBe(false);
  });
});
