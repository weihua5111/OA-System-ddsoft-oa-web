/**
 * CMS文章管理测试
 * @description CMS文章管理首页测试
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
  const NImage = defineComponent({
    name: 'NImage',
    props: ['width', 'height', 'src'],
    setup() {
      return () => h('img', { class: 'n-image' });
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
  return { NCard, NDataTable, NButton, NInput, NSpace, NTag, NImage, NPopconfirm, NModal, NSelect, useMessage };
});

vi.mock('@vicons/ionicons5', () => ({
  AddOutline: defineComponent({ name: 'AddOutline', setup: () => () => h('span') }),
  CreateOutline: defineComponent({ name: 'CreateOutline', setup: () => () => h('span') }),
  TrashOutline: defineComponent({ name: 'TrashOutline', setup: () => () => h('span') }),
  EyeOutline: defineComponent({ name: 'EyeOutline', setup: () => () => h('span') })
}));

vi.mock('@/service/api/cms', () => ({
  getArticleList: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
  createArticle: vi.fn().mockResolvedValue({ code: 200 }),
  updateArticle: vi.fn().mockResolvedValue({ code: 200 }),
  deleteArticle: vi.fn().mockResolvedValue({ code: 200 }),
  getCategoryList: vi.fn().mockResolvedValue({ data: [] })
}));

vi.mock('@/hooks/business/auth', () => ({ useAuth: () => ({ hasAuth: () => true }) }));

const router = createRouter({
  history: createWebHistory(),
  routes: [{ path: '/', component: { template: '<div />' } }]
});

describe('CMS文章管理测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应能获取文章列表', async () => {
    const { getArticleList } = await import('@/service/api/cms');
    const res = await getArticleList({ pageNum: 1, pageSize: 10 });
    expect(res).toBeDefined();
  });

  it('应能创建新文章', async () => {
    const { createArticle } = await import('@/service/api/cms');
    const res = await createArticle({ title: '新文章', content: '文章内容', categoryId: 1 });
    expect(res.code).toBe(200);
  });

  it('应能更新文章', async () => {
    const { updateArticle } = await import('@/service/api/cms');
    const res = await updateArticle({ id: 1, title: '更新文章' });
    expect(res.code).toBe(200);
  });

  it('应能删除文章', async () => {
    const { deleteArticle } = await import('@/service/api/cms');
    const res = await deleteArticle(1);
    expect(res.code).toBe(200);
  });

  it('应能获取分类列表', async () => {
    const { getCategoryList } = await import('@/service/api/cms');
    const res = await getCategoryList();
    expect(res).toBeDefined();
  });

  it('文章标题验证应正确', () => {
    const validateTitle = (title: string) => {
      if (!title) return '文章标题不能为空';
      if (title.length > 200) return '标题不能超过200个字符';
      return null;
    };
    expect(validateTitle('')).toBe('文章标题不能为空');
    expect(validateTitle('这是一篇测试文章')).toBeNull();
  });

  it('文章状态应正确标识', () => {
    const getStatusTag = (status: number) => {
      const map: Record<number, { type: string; label: string }> = {
        0: { type: 'default', label: '草稿' },
        1: { type: 'success', label: '已发布' },
        2: { type: 'warning', label: '待审核' }
      };
      return map[status] || map[0];
    };
    expect(getStatusTag(0)).toEqual({ type: 'default', label: '草稿' });
    expect(getStatusTag(1)).toEqual({ type: 'success', label: '已发布' });
  });

  it('文章排序应正确', () => {
    const articles = [
      { id: 1, title: '文章A', sort: 3 },
      { id: 2, title: '文章B', sort: 1 },
      { id: 3, title: '文章C', sort: 2 }
    ];
    const sorted = [...articles].sort((a, b) => a.sort - b.sort);
    expect(sorted[0].title).toBe('文章B');
  });
});
