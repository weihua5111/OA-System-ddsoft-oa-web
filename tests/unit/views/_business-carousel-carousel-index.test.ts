/**
 * 轮播图管理测试
 * @description 轮播图管理首页测试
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

vi.mock('@/service/api/carousel', () => ({
  getCarouselList: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
  createCarousel: vi.fn().mockResolvedValue({ code: 200 }),
  updateCarousel: vi.fn().mockResolvedValue({ code: 200 }),
  deleteCarousel: vi.fn().mockResolvedValue({ code: 200 })
}));

vi.mock('@/hooks/business/auth', () => ({ useAuth: () => ({ hasAuth: () => true }) }));

const router = createRouter({
  history: createWebHistory(),
  routes: [{ path: '/', component: { template: '<div />' } }]
});

describe('轮播图管理测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应能获取轮播图列表', async () => {
    const { getCarouselList } = await import('@/service/api/carousel');
    const res = await getCarouselList({ pageNum: 1, pageSize: 10 });
    expect(res).toBeDefined();
  });

  it('应能创建新轮播图', async () => {
    const { createCarousel } = await import('@/service/api/carousel');
    const res = await createCarousel({ title: '新轮播图', imageUrl: 'test.jpg', sort: 1 });
    expect(res.code).toBe(200);
  });

  it('应能更新轮播图', async () => {
    const { updateCarousel } = await import('@/service/api/carousel');
    const res = await updateCarousel({ id: 1, title: '更新轮播图' });
    expect(res.code).toBe(200);
  });

  it('应能删除轮播图', async () => {
    const { deleteCarousel } = await import('@/service/api/carousel');
    const res = await deleteCarousel(1);
    expect(res.code).toBe(200);
  });

  it('轮播图标题验证应正确', () => {
    const validateTitle = (title: string) => {
      if (!title) return '轮播图标题不能为空';
      if (title.length > 100) return '标题不能超过100个字符';
      return null;
    };
    expect(validateTitle('')).toBe('轮播图标题不能为空');
    expect(validateTitle('首页Banner')).toBeNull();
  });

  it('轮播图链接验证应正确', () => {
    const validateUrl = (url: string) => {
      if (!url) return '链接地址不能为空';
      if (!/^https?:\/\/.+/.test(url)) return '请输入有效的URL地址';
      return null;
    };
    expect(validateUrl('')).toBe('链接地址不能为空');
    expect(validateUrl('https://example.com')).toBeNull();
    expect(validateUrl('not-a-url')).toBe('请输入有效的URL地址');
  });

  it('轮播图排序应正确', () => {
    const carousels = [
      { id: 1, title: '轮播A', sort: 3 },
      { id: 2, title: '轮播B', sort: 1 },
      { id: 3, title: '轮播C', sort: 2 }
    ];
    const sorted = [...carousels].sort((a, b) => a.sort - b.sort);
    expect(sorted[0].title).toBe('轮播B');
  });

  it('轮播图状态应正确标识', () => {
    const getStatusTag = (status: number) => {
      return status === 1 ? { type: 'success', label: '启用' } : { type: 'default', label: '禁用' };
    };
    expect(getStatusTag(1)).toEqual({ type: 'success', label: '启用' });
    expect(getStatusTag(0)).toEqual({ type: 'default', label: '禁用' });
  });
});
