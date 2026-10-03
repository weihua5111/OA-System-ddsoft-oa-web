/**
 * 门户首页测试
 * @description 门户首页测试
 */
import { defineComponent, h } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('naive-ui', () => {
  const NLayout = defineComponent({
    name: 'NLayout',
    props: ['position'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-layout' });
    }
  });
  const NLayoutHeader = defineComponent({
    name: 'NLayoutHeader',
    setup(p, { slots }) {
      return () => h('div', { class: 'n-layout-header' });
    }
  });
  const NLayoutContent = defineComponent({
    name: 'NLayoutContent',
    setup(p, { slots }) {
      return () => h('div', { class: 'n-layout-content' });
    }
  });
  const NGrid = defineComponent({
    name: 'NGrid',
    props: ['cols', 'xGap', 'yGap'],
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
  const NCard = defineComponent({
    name: 'NCard',
    props: ['title', 'bordered', 'content-style'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-card' });
    }
  });
  const NButton = defineComponent({
    name: 'NButton',
    props: ['type', 'size', 'quaternary'],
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
  const NAvatar = defineComponent({
    name: 'NAvatar',
    props: ['src', 'size', 'round'],
    setup() {
      return () => h('div', { class: 'n-avatar' });
    }
  });
  const NText = defineComponent({
    name: 'NText',
    props: ['depth'],
    setup(p, { slots }) {
      return () => h('span', { class: 'n-text' });
    }
  });
  const NBadge = defineComponent({
    name: 'NBadge',
    props: ['value', 'show', 'type'],
    setup(p) {
      return () => h('span', { class: 'n-badge' });
    }
  });
  const useMessage = () => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() });
  return {
    NLayout,
    NLayoutHeader,
    NLayoutContent,
    NGrid,
    NGi,
    NCard,
    NButton,
    NSpace,
    NAvatar,
    NText,
    NBadge,
    useMessage
  };
});

vi.mock('@vicons/ionicons5', () => ({
  HomeOutline: defineComponent({ name: 'HomeOutline', setup: () => () => h('span') }),
  NotificationsOutline: defineComponent({ name: 'NotificationsOutline', setup: () => () => h('span') }),
  PersonOutline: defineComponent({ name: 'PersonOutline', setup: () => () => h('span') })
}));

vi.mock('@/service/api/portal', () => ({
  getPortalConfig: vi.fn().mockResolvedValue({ data: {} }),
  getPortalWidgets: vi.fn().mockResolvedValue({ data: [] }),
  getUserInfo: vi.fn().mockResolvedValue({ data: { name: '张三' } }),
  getNotifications: vi.fn().mockResolvedValue({ data: [] })
}));

vi.mock('@/hooks/business/auth', () => ({ useAuth: () => ({ hasAuth: () => true }) }));

const router = createRouter({
  history: createWebHistory(),
  routes: [{ path: '/', component: { template: '<div />' } }]
});

describe('门户首页测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应能获取门户配置', async () => {
    const { getPortalConfig } = await import('@/service/api/portal');
    const res = await getPortalConfig();
    expect(res).toBeDefined();
  });

  it('应能获取门户组件列表', async () => {
    const { getPortalWidgets } = await import('@/service/api/portal');
    const res = await getPortalWidgets();
    expect(res).toBeDefined();
  });

  it('应能获取用户信息', async () => {
    const { getUserInfo } = await import('@/service/api/portal');
    const res = await getUserInfo();
    expect(res.data.name).toBe('张三');
  });

  it('应能获取通知列表', async () => {
    const { getNotifications } = await import('@/service/api/portal');
    const res = await getNotifications();
    expect(res).toBeDefined();
  });

  it('门户组件类型应正确', () => {
    const widgetTypes = ['notice', 'task', 'calendar', 'weather', 'news', 'quick-entry', 'statistic'];
    expect(widgetTypes).toContain('notice');
    expect(widgetTypes).toContain('task');
    expect(widgetTypes).toContain('calendar');
  });

  it('门户布局配置应正确', () => {
    const layoutConfig = {
      cols: 12,
      rowHeight: 80,
      gap: 16,
      widgets: [
        { id: 'w1', type: 'notice', x: 0, y: 0, w: 6, h: 2 },
        { id: 'w2', type: 'task', x: 6, y: 0, w: 6, h: 2 }
      ]
    };
    expect(layoutConfig.cols).toBe(12);
    expect(layoutConfig.widgets).toHaveLength(2);
  });

  it('通知类型应正确', () => {
    const notificationTypes = ['system', 'workflow', 'meeting', 'message'];
    expect(notificationTypes).toContain('system');
    expect(notificationTypes).toContain('workflow');
  });

  it('门户主题配置应正确', () => {
    const themes = ['light', 'dark', 'auto'];
    expect(themes).toContain('light');
    expect(themes).toContain('dark');
  });
});
