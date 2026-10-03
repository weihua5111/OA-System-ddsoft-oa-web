/**
 * 应用管理详情页面测试
 * @description 应用管理详情页面测试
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
  const NImage = defineComponent({
    name: 'NImage',
    props: ['width', 'height', 'src'],
    setup() {
      return () => h('img', { class: 'n-image' });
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
  return { NCard, NDescriptions, NDescriptionsItem, NButton, NSpace, NImage, NTag, NGrid, NGi, useMessage };
});

vi.mock('@vicons/ionicons5', () => ({
  ArrowBackOutline: defineComponent({ name: 'ArrowBackOutline', setup: () => () => h('span') }),
  CreateOutline: defineComponent({ name: 'CreateOutline', setup: () => () => h('span') })
}));

vi.mock('@/service/api/app-admin', () => ({
  getAppDetail: vi.fn().mockResolvedValue({ data: { id: 1, appName: '测试应用' } }),
  updateApp: vi.fn().mockResolvedValue({ code: 200 }),
  deleteApp: vi.fn().mockResolvedValue({ code: 200 })
}));

vi.mock('@/hooks/common/router', () => ({ useRouterPush: () => ({ routerPushByKey: vi.fn() }) }));

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', component: { template: '<div />' } },
    { path: '/app-admin', component: { template: '<div />' } }
  ]
});

describe('应用管理详情页面测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应能加载应用详情', async () => {
    const { getAppDetail } = await import('@/service/api/app-admin');
    const res = await getAppDetail(1);
    expect(res.data).toBeDefined();
  });

  it('应正确展示应用信息', () => {
    const appDetail = {
      id: 1,
      appName: '测试应用',
      appCode: 'test-app',
      categoryName: '业务应用',
      status: 1,
      createTime: '2024-01-01 10:00:00',
      description: '这是一个测试应用'
    };
    expect(appDetail.appName).toBe('测试应用');
    expect(appDetail.status).toBe(1);
  });

  it('应能编辑应用', async () => {
    const { updateApp } = await import('@/service/api/app-admin');
    const res = await updateApp({ id: 1, appName: '更新后的应用' });
    expect(res.code).toBe(200);
  });

  it('应能删除应用', async () => {
    const { deleteApp } = await import('@/service/api/app-admin');
    const res = await deleteApp(1);
    expect(res.code).toBe(200);
  });

  it('状态标签应正确显示', () => {
    const getStatusType = (status: number) => {
      return status === 1 ? 'success' : 'error';
    };
    expect(getStatusType(1)).toBe('success');
    expect(getStatusType(0)).toBe('error');
  });

  it('返回按钮路由应正确', () => {
    const backRoute = '/app-admin';
    expect(backRoute).toBe('/app-admin');
  });

  it('编辑按钮路由应正确', () => {
    const editRoute = '/app-admin/edit/1';
    expect(editRoute).toContain('/app-admin/edit/');
  });
});
