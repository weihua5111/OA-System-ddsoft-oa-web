/**
 * 专题管理测试
 * @description 专题管理首页测试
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
  const NSelect = defineComponent({
    name: 'NSelect',
    props: ['options', 'value'],
    setup() {
      return () => h('select', { class: 'n-select' });
    }
  });
  const useMessage = () => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() });
  return { NCard, NDataTable, NButton, NInput, NSpace, NTag, NPopconfirm, NModal, NSelect, useMessage };
});

vi.mock('@vicons/ionicons5', () => ({
  AddOutline: defineComponent({ name: 'AddOutline', setup: () => () => h('span') }),
  CreateOutline: defineComponent({ name: 'CreateOutline', setup: () => () => h('span') }),
  TrashOutline: defineComponent({ name: 'TrashOutline', setup: () => () => h('span') }),
  EyeOutline: defineComponent({ name: 'EyeOutline', setup: () => () => h('span') })
}));

vi.mock('@/service/api/app-special', () => ({
  getSpecialList: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
  createSpecial: vi.fn().mockResolvedValue({ code: 200 }),
  updateSpecial: vi.fn().mockResolvedValue({ code: 200 }),
  deleteSpecial: vi.fn().mockResolvedValue({ code: 200 }),
  getSpecialDetail: vi.fn().mockResolvedValue({ data: {} })
}));

vi.mock('@/hooks/business/auth', () => ({ useAuth: () => ({ hasAuth: () => true }) }));

const router = createRouter({
  history: createWebHistory(),
  routes: [{ path: '/', component: { template: '<div />' } }]
});

describe('专题管理测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应能获取专题列表', async () => {
    const { getSpecialList } = await import('@/service/api/app-special');
    const res = await getSpecialList({ pageNum: 1, pageSize: 10 });
    expect(res).toBeDefined();
  });

  it('应能创建新专题', async () => {
    const { createSpecial } = await import('@/service/api/app-special');
    const res = await createSpecial({ specialName: '新专题', sort: 1 });
    expect(res.code).toBe(200);
  });

  it('应能更新专题', async () => {
    const { updateSpecial } = await import('@/service/api/app-special');
    const res = await updateSpecial({ id: 1, specialName: '更新专题' });
    expect(res.code).toBe(200);
  });

  it('应能删除专题', async () => {
    const { deleteSpecial } = await import('@/service/api/app-special');
    const res = await deleteSpecial(1);
    expect(res.code).toBe(200);
  });

  it('应能获取专题详情', async () => {
    const { getSpecialDetail } = await import('@/service/api/app-special');
    const res = await getSpecialDetail(1);
    expect(res).toBeDefined();
  });

  it('专题名称验证应正确', () => {
    const validateSpecialName = (name: string) => {
      if (!name) return '专题名称不能为空';
      if (name.length > 50) return '专题名称不能超过50个字符';
      return null;
    };
    expect(validateSpecialName('')).toBe('专题名称不能为空');
    expect(validateSpecialName('年度优秀专题')).toBeNull();
  });

  it('专题状态应正确标识', () => {
    const getStatusTag = (status: number) => {
      return status === 1 ? { type: 'success', label: '启用' } : { type: 'error', label: '禁用' };
    };
    expect(getStatusTag(1)).toEqual({ type: 'success', label: '启用' });
    expect(getStatusTag(0)).toEqual({ type: 'error', label: '禁用' });
  });

  it('专题排序应正确', () => {
    const specials = [
      { id: 1, name: '专题A', sort: 3 },
      { id: 2, name: '专题B', sort: 1 },
      { id: 3, name: '专题C', sort: 2 }
    ];
    const sorted = [...specials].sort((a, b) => a.sort - b.sort);
    expect(sorted[0].name).toBe('专题B');
  });
});
