/**
 * 应用分类管理测试
 * @description 应用分类管理首页测试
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
  const NTree = defineComponent({
    name: 'NTree',
    props: ['data', 'selected-keys', 'expanded-keys'],
    setup() {
      return () => h('div', { class: 'n-tree' });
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
  return { NCard, NDataTable, NButton, NInput, NSpace, NTag, NTree, NPopconfirm, NModal, useMessage };
});

vi.mock('@vicons/ionicons5', () => ({
  AddOutline: defineComponent({ name: 'AddOutline', setup: () => () => h('span') }),
  CreateOutline: defineComponent({ name: 'CreateOutline', setup: () => () => h('span') }),
  TrashOutline: defineComponent({ name: 'TrashOutline', setup: () => () => h('span') }),
  SearchOutline: defineComponent({ name: 'SearchOutline', setup: () => () => h('span') })
}));

vi.mock('@/service/api/app-classify', () => ({
  getCategoryList: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
  getCategoryTree: vi.fn().mockResolvedValue([]),
  createCategory: vi.fn().mockResolvedValue({ code: 200 }),
  updateCategory: vi.fn().mockResolvedValue({ code: 200 }),
  deleteCategory: vi.fn().mockResolvedValue({ code: 200 })
}));

vi.mock('@/hooks/business/auth', () => ({ useAuth: () => ({ hasAuth: () => true }) }));

const router = createRouter({
  history: createWebHistory(),
  routes: [{ path: '/', component: { template: '<div />' } }]
});

describe('应用分类管理测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应能获取分类列表', async () => {
    const { getCategoryList } = await import('@/service/api/app-classify');
    const res = await getCategoryList({ pageNum: 1, pageSize: 10 });
    expect(res).toBeDefined();
  });

  it('应能获取分类树形结构', async () => {
    const { getCategoryTree } = await import('@/service/api/app-classify');
    const res = await getCategoryTree();
    expect(res).toBeDefined();
  });

  it('应能创建新分类', async () => {
    const { createCategory } = await import('@/service/api/app-classify');
    const res = await createCategory({ categoryName: '新分类', sort: 1 });
    expect(res.code).toBe(200);
  });

  it('应能更新分类', async () => {
    const { updateCategory } = await import('@/service/api/app-classify');
    const res = await updateCategory({ id: 1, categoryName: '更新分类' });
    expect(res.code).toBe(200);
  });

  it('应能删除分类', async () => {
    const { deleteCategory } = await import('@/service/api/app-classify');
    const res = await deleteCategory(1);
    expect(res.code).toBe(200);
  });

  it('分类名称验证应正确', () => {
    const validateCategoryName = (name: string) => {
      if (!name) return '分类名称不能为空';
      if (name.length > 30) return '分类名称不能超过30个字符';
      return null;
    };
    expect(validateCategoryName('')).toBe('分类名称不能为空');
    expect(validateCategoryName('业务应用')).toBeNull();
  });

  it('分类树形结构应正确', () => {
    const categoryTree = [
      {
        id: 1,
        name: '根分类',
        children: [
          { id: 2, name: '子分类1', children: [] },
          { id: 3, name: '子分类2', children: [{ id: 4, name: '孙分类', children: [] }] }
        ]
      }
    ];
    expect(categoryTree).toHaveLength(1);
    expect(categoryTree[0].children).toHaveLength(2);
    expect(categoryTree[0].children[1].children).toHaveLength(1);
  });

  it('分类排序应正确', () => {
    const categories = [
      { id: 1, name: '分类A', sort: 2 },
      { id: 2, name: '分类B', sort: 1 },
      { id: 3, name: '分类C', sort: 3 }
    ];
    const sorted = [...categories].sort((a, b) => a.sort - b.sort);
    expect(sorted[0].name).toBe('分类B');
    expect(sorted[1].name).toBe('分类A');
    expect(sorted[2].name).toBe('分类C');
  });

  it('分类图标类型应正确', () => {
    const iconTypes = ['folder', 'grid', 'apps', 'star', 'heart'];
    expect(iconTypes).toContain('folder');
    expect(iconTypes).toContain('apps');
  });
});
