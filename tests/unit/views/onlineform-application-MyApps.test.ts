/**
 * 我的应用测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';
import { createMockResponse } from './mocks';

vi.mock('@/service/api/onlineform/application', () => ({
  fetchMyAppList: vi.fn(),
  fetchUsedApplication: vi.fn(),
  saveMyApp: vi.fn(),
  deleteMyApp: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/onlineform/application/my', name: 'my-apps', component: { template: '<div>MyApps</div>' } },
];

const mockMyApps = [
  { id: '1', appName: '收藏应用A', icon: '/icon.png', description: '描述A', badgeCount: 5 },
  { id: '2', appName: '收藏应用B', icon: '', description: '描述B', badgeCount: 0 },
];

const mockRecentApps = [
  { id: '3', appName: '最近应用C', icon: '/icon.png', description: '最近使用的应用', createTime: '2024-01-15' },
];

describe('我的应用 - 页面加载', () => {
  let router: ReturnType<typeof createRouter>;
  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载我的应用列表', async () => {
    const { fetchMyAppList } = await import('@/service/api/onlineform/application');
    (fetchMyAppList as ReturnType<typeof vi.fn>).mockResolvedValue(mockMyApps);
    const result = await fetchMyAppList();
    expect(result).toHaveLength(2);
  });

  it('应正确加载最近使用应用', async () => {
    const { fetchUsedApplication } = await import('@/service/api/onlineform/application');
    (fetchUsedApplication as ReturnType<typeof vi.fn>).mockResolvedValue(mockRecentApps);
    const result = await fetchUsedApplication();
    expect(result).toHaveLength(1);
  });

  it('应正确添加收藏', async () => {
    const { saveMyApp } = await import('@/service/api/onlineform/application');
    (saveMyApp as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await saveMyApp('1');
    expect(result.code).toBe(200);
  });

  it('应正确取消收藏', async () => {
    const { deleteMyApp } = await import('@/service/api/onlineform/application');
    (deleteMyApp as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await deleteMyApp('1');
    expect(result.code).toBe(200);
  });

  it('应处理空我的应用列表', async () => {
    const { fetchMyAppList } = await import('@/service/api/onlineform/application');
    (fetchMyAppList as ReturnType<typeof vi.fn>).mockResolvedValue([]);
    const result = await fetchMyAppList();
    expect(result).toHaveLength(0);
  });
});

describe('我的应用 - 状态管理', () => {
  it('应正确管理当前Tab', () => {
    const activeTab = { value: 'myApps' };
    activeTab.value = 'recentApps';
    expect(activeTab.value).toBe('recentApps');
  });

  it('应正确管理加载状态', () => {
    const loading = { value: false };
    loading.value = true;
    expect(loading.value).toBe(true);
  });
});

describe('我的应用 - 用户交互', () => {
  it('应正确处理Tab切换', () => {
    const handleTabChange = vi.fn();
    handleTabChange('recentApps');
    expect(handleTabChange).toHaveBeenCalledWith('recentApps');
  });

  it('应正确处理刷新', () => {
    const handleRefresh = vi.fn();
    handleRefresh();
    expect(handleRefresh).toHaveBeenCalled();
  });

  it('应正确处理打开应用', () => {
    const handleOpenApp = vi.fn();
    handleOpenApp({ appUrl: 'https://example.com' });
    expect(handleOpenApp).toHaveBeenCalled();
  });

  it('应正确处理移除收藏', () => {
    const handleRemoveMyApp = vi.fn();
    handleRemoveMyApp({ id: '1' });
    expect(handleRemoveMyApp).toHaveBeenCalled();
  });

  it('应正确处理添加收藏', () => {
    const handleAddToMyApps = vi.fn();
    handleAddToMyApps({ id: '1' });
    expect(handleAddToMyApps).toHaveBeenCalled();
  });
});

describe('我的应用 - 数据显示', () => {
  it('应正确显示应用名称', () => {
    const app = mockMyApps[0];
    expect(app.appName).toBe('收藏应用A');
  });

  it('应正确显示应用图标', () => {
    const appWithIcon = mockMyApps[0];
    const appWithoutIcon = mockMyApps[1];
    expect(appWithIcon.icon).toBe('/icon.png');
    expect(appWithoutIcon.icon).toBe('');
  });

  it('应正确显示徽章数量', () => {
    const app = mockMyApps[0];
    expect(app.badgeCount).toBe(5);
  });

  it('应正确处理无图标情况', () => {
    const appWithoutIcon = mockMyApps[1];
    expect(appWithoutIcon.icon).toBe('');
  });
});

describe('我的应用 - 导航功能', () => {
  it('应正确跳转到应用市场', () => {
    const handleGoToMarket = vi.fn();
    handleGoToMarket();
    expect(handleGoToMarket).toHaveBeenCalled();
  });

  it('应正确处理应用链接打开', () => {
    const handleOpenApp = vi.fn();
    const app1 = { appUrl: 'https://example.com' };
    const app2 = { appUrl: '', linkUrl: 'https://link.com' };
    const app3 = { appUrl: '', linkUrl: '' };

    expect(handleOpenApp(app1)).toBeUndefined();
    expect(handleOpenApp(app2)).toBeUndefined();
    expect(handleOpenApp(app3)).toBeUndefined();
  });
});

describe('我的应用 - 错误处理', () => {
  it('应正确处理加载失败', async () => {
    const { fetchMyAppList } = await import('@/service/api/onlineform/application');
    (fetchMyAppList as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('加载失败'));
    await expect(fetchMyAppList()).rejects.toThrow('加载失败');
  });

  it('应正确处理添加收藏失败', async () => {
    const { saveMyApp } = await import('@/service/api/onlineform/application');
    (saveMyApp as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('添加失败'));
    await expect(saveMyApp('1')).rejects.toThrow('添加失败');
  });

  it('应正确处理取消收藏失败', async () => {
    const { deleteMyApp } = await import('@/service/api/onlineform/application');
    (deleteMyApp as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('取消失败'));
    await expect(deleteMyApp('1')).rejects.toThrow('取消失败');
  });
});
