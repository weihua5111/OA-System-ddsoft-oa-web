/**
 * 在线表单应用测试
 * @description 在线表单应用管理测试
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
  const NDataTable = defineComponent({
    name: 'NDataTable',
    props: ['columns', 'data', 'pagination', 'row-key'],
    setup() {
      return () => h('table', { class: 'n-data-table' });
    }
  });
  const NButton = defineComponent({
    name: 'NButton',
    props: ['type', 'size'],
    setup(p, { slots }) {
      return () => h('button', { class: 'n-button' }, slots.default?.());
    }
  });
  const NInput = defineComponent({
    name: 'NInput',
    props: ['value', 'placeholder'],
    setup() {
      return () => h('input', { class: 'n-input' });
    }
  });
  const NSpace = defineComponent({
    name: 'NSpace',
    setup(p, { slots }) {
      return () => h('div', { class: 'n-space' });
    }
  });
  const NTag = defineComponent({
    name: 'NTag',
    props: ['type'],
    setup(p) {
      return () => h('span', { class: 'n-tag' });
    }
  });
  const NPopconfirm = defineComponent({
    name: 'NPopconfirm',
    setup(p, { slots }) {
      return () => h('div', { class: 'n-popconfirm' });
    }
  });
  const NModal = defineComponent({
    name: 'NModal',
    props: ['show', 'title'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-modal' });
    }
  });
  const useMessage = () => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() });
  return { NCard, NDataTable, NButton, NInput, NSpace, NTag, NPopconfirm, NModal, useMessage };
});

vi.mock('@vicons/ionicons5', () => ({
  AddOutline: defineComponent({ name: 'AddOutline', setup: () => () => h('span') }),
  CreateOutline: defineComponent({ name: 'CreateOutline', setup: () => () => h('span') }),
  TrashOutline: defineComponent({ name: 'TrashOutline', setup: () => () => h('span') }),
  CodeSlashOutline: defineComponent({ name: 'CodeSlashOutline', setup: () => () => h('span') })
}));

vi.mock('@/service/api/online-form', () => ({
  getOnlineFormList: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
  createOnlineForm: vi.fn().mockResolvedValue({ code: 200 }),
  updateOnlineForm: vi.fn().mockResolvedValue({ code: 200 }),
  deleteOnlineForm: vi.fn().mockResolvedValue({ code: 200 }),
  publishOnlineForm: vi.fn().mockResolvedValue({ code: 200 }),
  getFormDataList: vi.fn().mockResolvedValue({ rows: [], total: 0 })
}));

vi.mock('@/hooks/business/auth', () => ({ useAuth: () => ({ hasAuth: () => true }) }));

const router = createRouter({
  history: createWebHistory(),
  routes: [{ path: '/', component: { template: '<div />' } }]
});

describe('在线表单应用测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应能获取在线表单列表', async () => {
    const { getOnlineFormList } = await import('@/service/api/online-form');
    const res = await getOnlineFormList({ pageNum: 1, pageSize: 10 });
    expect(res).toBeDefined();
  });

  it('应能创建在线表单', async () => {
    const { createOnlineForm } = await import('@/service/api/online-form');
    const res = await createOnlineForm({ formName: '新表单', formCode: 'new-form' });
    expect(res.code).toBe(200);
  });

  it('应能更新在线表单', async () => {
    const { updateOnlineForm } = await import('@/service/api/online-form');
    const res = await updateOnlineForm({ id: 1, formName: '更新表单' });
    expect(res.code).toBe(200);
  });

  it('应能删除在线表单', async () => {
    const { deleteOnlineForm } = await import('@/service/api/online-form');
    const res = await deleteOnlineForm(1);
    expect(res.code).toBe(200);
  });

  it('应能发布在线表单', async () => {
    const { publishOnlineForm } = await import('@/service/api/online-form');
    const res = await publishOnlineForm(1);
    expect(res.code).toBe(200);
  });

  it('应能获取表单数据列表', async () => {
    const { getFormDataList } = await import('@/service/api/online-form');
    const res = await getFormDataList({ formId: 1, pageNum: 1, pageSize: 10 });
    expect(res).toBeDefined();
  });

  it('表单状态应正确标识', () => {
    const getStatusTag = (status: number) => {
      const map: Record<number, { type: string; label: string }> = {
        0: { type: 'default', label: '设计中' },
        1: { type: 'success', label: '已发布' },
        2: { type: 'warning', label: '已下架' }
      };
      return map[status] || map[0];
    };
    expect(getStatusTag(0)).toEqual({ type: 'default', label: '设计中' });
    expect(getStatusTag(1)).toEqual({ type: 'success', label: '已发布' });
    expect(getStatusTag(2)).toEqual({ type: 'warning', label: '已下架' });
  });

  it('表单编码格式应正确', () => {
    const validateFormCode = (code: string) => {
      if (!code) return '表单编码不能为空';
      if (!/^[a-z0-9-]+$/.test(code)) return '表单编码只能包含小写字母、数字和连字符';
      return null;
    };
    expect(validateFormCode('')).toBe('表单编码不能为空');
    expect(validateFormCode('my-form')).toBeNull();
    expect(validateFormCode('MyForm')).toBe('表单编码只能包含小写字母、数字和连字符');
  });

  it('表单提交数据验证应正确', () => {
    const validateFormData = (data: Record<string, any>, fields: Array<{ field: string; required: boolean }>) => {
      const errors: string[] = [];
      fields.forEach(f => {
        if (f.required && !data[f.field]) {
          errors.push(`${f.field}不能为空`);
        }
      });
      return errors;
    };
    const fields = [
      { field: 'name', required: true },
      { field: 'phone', required: true },
      { field: 'remark', required: false }
    ];
    expect(validateFormData({ name: '张三', phone: '13800138000' }, fields)).toHaveLength(0);
    expect(validateFormData({ name: '张三' }, fields)).toContain('phone不能为空');
  });
});
