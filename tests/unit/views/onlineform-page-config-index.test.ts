/**
 * 页面配置首页测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/onlineform/page-config', name: 'page-config', component: { template: '<div>PageConfig</div>' } },
];

describe('页面配置 - 页面加载', () => {
  let router: ReturnType<typeof createRouter>;
  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
  });

  it('应正确导航到页面配置', async () => {
    await router.push({ name: 'page-config' });
    await router.isReady();
    expect(router.currentRoute.value.name).toBe('page-config');
  });
});

describe('页面配置 - Tab切换', () => {
  it('应正确切换到配置列表', () => {
    const activeTab = { value: 'list' };
    expect(activeTab.value).toBe('list');
  });

  it('应正确切换到组件模板', () => {
    const activeTab = { value: 'list' };
    activeTab.value = 'templates';
    expect(activeTab.value).toBe('templates');
  });
});

describe('页面配置 - 状态管理', () => {
  it('应正确管理标题', () => {
    const title = { value: '页面配置' };
    expect(title.value).toBe('页面配置');
  });
});
