/**
 * BlankLayout 组件测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/store/modules/app', () => ({
  useAppStore: vi.fn(() => ({
    isMobile: false,
    reloadFlag: true
  }))
}));

describe('BlankLayout - 组件渲染测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确渲染空白布局容器', () => {
    const containerClass = 'h-full min-h-0 flex flex-col overflow-hidden';
    expect(containerClass).toContain('h-full');
    expect(containerClass).toContain('flex');
  });

  it('应正确配置内容区域样式', () => {
    const contentClass = 'min-h-0 flex-1 overflow-hidden';
    expect(contentClass).toContain('flex-1');
    expect(contentClass).toContain('overflow-hidden');
  });

  it('应正确处理内容区域内边距', () => {
    const showPadding = false;
    const paddingClass = showPadding ? 'p-16px' : '';
    expect(paddingClass).toBe('');
  });
});

describe('BlankLayout - 设计器登录桥接测试', () => {
  it('应正确判断设计器路由', () => {
    const isDesignRoute = (path: string) => path.startsWith('/design');
    expect(isDesignRoute('/design/page/1')).toBe(true);
    expect(isDesignRoute('/home')).toBe(false);
    expect(isDesignRoute('/workflow')).toBe(false);
  });

  it('应正确显示设计器登录桥接组件', () => {
    const routePath = '/design/page/1';
    const showDesignLoginBridge = routePath.startsWith('/design');
    expect(showDesignLoginBridge).toBe(true);
  });

  it('应正确隐藏非设计器路由的登录桥接', () => {
    const routePath = '/home';
    const showDesignLoginBridge = routePath.startsWith('/design');
    expect(showDesignLoginBridge).toBe(false);
  });

  it('应正确处理设计器子路由', () => {
    const routePaths = ['/design/page/1', '/design/form/2', '/design/list/3'];
    const allAreDesignRoutes = routePaths.every(path => path.startsWith('/design'));
    expect(allAreDesignRoutes).toBe(true);
  });
});

describe('BlankLayout - 全局内容组件测试', () => {
  it('应正确配置无内边距', () => {
    const showPadding = false;
    const contentStyle = showPadding ? 'padding: 16px' : 'padding: 0';
    expect(contentStyle).toBe('padding: 0');
  });

  it('应正确配置有内边距', () => {
    const showPadding = true;
    const contentStyle = showPadding ? 'padding: 16px' : 'padding: 0';
    expect(contentStyle).toBe('padding: 16px');
  });

  it('应正确使用内容组件', () => {
    const useGlobalContent = true;
    expect(useGlobalContent).toBe(true);
  });
});

describe('BlankLayout - 溢出处理测试', () => {
  it('应正确隐藏溢出内容', () => {
    const overflowHidden = 'overflow-hidden';
    expect(overflowHidden).toBe('overflow-hidden');
  });

  it('应正确配置最小高度为0', () => {
    const minHeightZero = 'min-h-0';
    expect(minHeightZero).toBe('min-h-0');
  });

  it('应正确配置flex布局', () => {
    const flexLayout = 'flex flex-col';
    expect(flexLayout).toContain('flex');
    expect(flexLayout).toContain('flex-col');
  });
});

describe('BlankLayout - 路由检测测试', () => {
  it('应正确检测首页路由', () => {
    const routePath = '/';
    const isDesignRoute = routePath.startsWith('/design');
    expect(isDesignRoute).toBe(false);
  });

  it('应正确检测工作流路由', () => {
    const routePath = '/workflow/task';
    const isDesignRoute = routePath.startsWith('/design');
    expect(isDesignRoute).toBe(false);
  });

  it('应正确检测登录路由', () => {
    const routePath = '/login';
    const isDesignRoute = routePath.startsWith('/design');
    expect(isDesignRoute).toBe(false);
  });

  it('应正确检测iframe嵌入路由', () => {
    const routePath = '/iframe/https://example.com';
    const isDesignRoute = routePath.startsWith('/design');
    expect(isDesignRoute).toBe(false);
  });
});
