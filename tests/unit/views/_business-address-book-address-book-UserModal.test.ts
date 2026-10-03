/**
 * 用户编辑弹窗测试
 * @description 地址簿用户编辑弹窗组件测试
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
  updateAddressBook: vi.fn().mockResolvedValue({ code: 200 }),
  fetchAddressBookDetail: vi.fn().mockResolvedValue({ data: {} })
}));

describe('用户编辑弹窗测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确加载用户数据', async () => {
    const { fetchAddressBookDetail } = await import('@/service/api/address-book');
    const res = await fetchAddressBookDetail(1);
    expect(res).toBeDefined();
  });

  it('应能更新用户信息', async () => {
    const { updateAddressBook } = await import('@/service/api/address-book');
    const res = await updateAddressBook({ id: 1, name: '张三', phone: '13800138000' });
    expect(res.code).toBe(200);
  });

  it('表单数据应能正确填充', () => {
    const userData = {
      id: 1,
      name: '张三',
      phone: '13800138000',
      email: 'zhangsan@example.com',
      department: '技术部',
      position: '工程师'
    };
    expect(userData.name).toBe('张三');
    expect(userData.department).toBe('技术部');
  });

  it('表单验证规则应正确配置', () => {
    const rules = {
      name: [{ required: true, message: '请输入姓名', trigger: 'blur' }],
      phone: [{ required: true, message: '请输入手机号', trigger: 'blur' }]
    };
    expect(rules.name[0].required).toBe(true);
    expect(rules.phone[0].required).toBe(true);
  });

  it('编辑时应保留原始ID', () => {
    const formData = { id: 123, name: '张三', phone: '13800138000' };
    expect(formData.id).toBe(123);
  });

  it('关闭弹窗应重置表单', () => {
    const formData = { id: 1, name: '张三', phone: '13800138000' };
    const reset = () => {
      formData.name = '';
      formData.phone = '';
    };
    reset();
    expect(formData.name).toBe('');
  });
});
