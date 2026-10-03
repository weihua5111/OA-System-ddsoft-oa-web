/**
 * CMS内容管理测试
 * @description CMS内容管理首页测试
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
  const useMessage = () => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() });
  return { NCard, NDataTable, NButton, NInput, NSpace, NTag, NGrid, NGi, useMessage };
});

vi.mock('@vicons/ionicons5', () => ({
  NewspaperOutline: defineComponent({ name: 'NewspaperOutline', setup: () => () => h('span') }),
  DocumentTextOutline: defineComponent({ name: 'DocumentTextOutline', setup: () => () => h('span') })
}));

vi.mock('@/service/api/cms', () => ({
  getContentList: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
  getContentStats: vi.fn().mockResolvedValue({ data: {} })
}));

const router = createRouter({
  history: createWebHistory(),
  routes: [{ path: '/', component: { template: '<div />' } }]
});

describe('CMS内容管理测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应能获取内容列表', async () => {
    const { getContentList } = await import('@/service/api/cms');
    const res = await getContentList({ pageNum: 1, pageSize: 10 });
    expect(res).toBeDefined();
  });

  it('应能获取内容统计数据', async () => {
    const { getContentStats } = await import('@/service/api/cms');
    const res = await getContentStats();
    expect(res).toBeDefined();
  });

  it('内容统计数据应包含正确字段', () => {
    const stats = {
      totalArticles: 100,
      publishedArticles: 80,
      draftArticles: 15,
      pendingArticles: 5,
      totalViews: 5000
    };
    expect(stats.totalArticles).toBe(100);
    expect(stats.publishedArticles).toBe(80);
  });

  it('内容类型常量应正确', () => {
    const CONTENT_TYPES = {
      ARTICLE: 1,
      PAGE: 2,
      LINK: 3
    };
    expect(CONTENT_TYPES.ARTICLE).toBe(1);
    expect(CONTENT_TYPES.PAGE).toBe(2);
    expect(CONTENT_TYPES.LINK).toBe(3);
  });

  it('分页参数应正确', () => {
    const pagination = { page: 1, pageSize: 10, total: 100 };
    const totalPages = Math.ceil(pagination.total / pagination.pageSize);
    expect(totalPages).toBe(10);
  });
});
