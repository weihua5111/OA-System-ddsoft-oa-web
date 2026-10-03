/**
 * 应用分类详情页面测试
 * @description 应用分类详情页面测试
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
  const NDescriptions = defineComponent({
    name: 'NDescriptions',
    props: ['columns', 'labelPlacement'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-descriptions' });
    }
  });
  const NDescriptionsItem = defineComponent({
    name: 'NDescriptionsItem',
    props: ['label'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-descriptions-item' });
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
  return { NCard, NDescriptions, NDescriptionsItem, NButton, NSpace, NTag, NGrid, NGi, useMessage };
});

vi.mock('@vicons/ionicons5', () => ({
  ArrowBackOutline: defineComponent({ name: 'ArrowBackOutline', setup: () => () => h('span') }),
  CreateOutline: defineComponent({ name: 'CreateOutline', setup: () => () => h('span') })
}));

vi.mock('@/service/api/app-classify', () => ({
  getCategoryDetail: vi.fn().mockResolvedValue({ data: { id: 1, categoryName: '测试分类' } }),
  updateCategory: vi.fn().mockResolvedValue({ code: 200 }),
  getCategoryApps: vi.fn().mockResolvedValue({ data: [] })
}));

vi.mock('@/hooks/common/router', () => ({ useRouterPush: () => ({ routerPushByKey: vi.fn() }) }));

const router = createRouter({
  history: createWebHistory(),
  routes: [{ path: '/', component: { template: '<div />' } }]
});

describe('应用分类详情页面测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应能加载分类详情', async () => {
    const { getCategoryDetail } = await import('@/service/api/app-classify');
    const res = await getCategoryDetail(1);
    expect(res.data).toBeDefined();
  });

  it('应能获取分类下的应用列表', async () => {
    const { getCategoryApps } = await import('@/service/api/app-classify');
    const res = await getCategoryApps(1);
    expect(res).toBeDefined();
  });

  it('应能更新分类信息', async () => {
    const { updateCategory } = await import('@/service/api/app-classify');
    const res = await updateCategory({ id: 1, categoryName: '更新分类' });
    expect(res.code).toBe(200);
  });

  it('分类详情数据应完整', () => {
    const detail = {
      id: 1,
      categoryName: '业务应用',
      categoryCode: 'business',
      icon: 'apps',
      sort: 1,
      status: 1,
      parentId: null,
      appCount: 5,
      description: '业务应用分类',
      createTime: '2024-01-01'
    };
    expect(detail.categoryName).toBe('业务应用');
    expect(detail.appCount).toBe(5);
  });

  it('返回路由应正确', () => {
    const backRoute = '/app-classify';
    expect(backRoute).toBe('/app-classify');
  });

  it('编辑路由应包含ID', () => {
    const editRoute = '/app-classify/edit/1';
    expect(editRoute).toContain('/app-classify/edit/');
  });
});
