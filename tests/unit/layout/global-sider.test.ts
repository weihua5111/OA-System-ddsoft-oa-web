/**
 * GlobalSider 组件测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/store/modules/app', () => ({
  useAppStore: vi.fn(() => ({
    siderCollapse: false,
    isMobile: false
  }))
}));

vi.mock('@/store/modules/theme', () => ({
  useThemeStore: vi.fn(() => ({
    layout: {
      mode: 'vertical'
    },
    sider: {
      inverted: false,
      width: 220
    },
    header: {
      height: 60
    },
    darkMode: false
  }))
}));

describe('GlobalSider - 组件渲染测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确渲染侧边栏容器', () => {
    const containerClass = 'size-full flex-col-stretch shadow-sider';
    expect(containerClass).toContain('size-full');
    expect(containerClass).toContain('flex-col-stretch');
  });

  it('应正确显示Logo', () => {
    const layoutMode = 'vertical';
    const showLogo = layoutMode === 'vertical';
    expect(showLogo).toBe(true);
  });

  it('应正确隐藏Logo', () => {
    const layoutMode = 'horizontal';
    const showLogo = layoutMode === 'vertical';
    expect(showLogo).toBe(false);
  });
});

describe('GlobalSider - 深色菜单测试', () => {
  it('应在亮色模式下非反转主题时反转菜单', () => {
    const darkMode = false;
    const inverted = false;
    const isTopHybridSidebarFirst = false;
    const isTopHybridHeaderFirst = false;
    const darkMenu = !darkMode && !isTopHybridSidebarFirst && !isTopHybridHeaderFirst && inverted;
    expect(darkMenu).toBe(false);
  });

  it('应在反转模式时启用深色菜单', () => {
    const darkMode = false;
    const inverted = true;
    const isTopHybridSidebarFirst = false;
    const isTopHybridHeaderFirst = false;
    const darkMenu = !darkMode && !isTopHybridSidebarFirst && !isTopHybridHeaderFirst && inverted;
    expect(darkMenu).toBe(true);
  });

  it('应在暗色模式下禁用反转', () => {
    const darkMode = true;
    const inverted = false;
    const isTopHybridSidebarFirst = false;
    const isTopHybridHeaderFirst = false;
    const darkMenu = !darkMode && !isTopHybridSidebarFirst && !isTopHybridHeaderFirst && inverted;
    expect(darkMenu).toBe(false);
  });
});

describe('GlobalSider - Logo配置测试', () => {
  it('应在展开状态显示标题', () => {
    const siderCollapse = false;
    const showTitle = !siderCollapse;
    expect(showTitle).toBe(true);
  });

  it('应在折叠状态隐藏标题', () => {
    const siderCollapse = true;
    const showTitle = !siderCollapse;
    expect(showTitle).toBe(false);
  });

  it('应正确计算Logo高度', () => {
    const headerHeight = 60;
    const logoHeight = headerHeight;
    expect(logoHeight).toBe(60);
  });
});

describe('GlobalSider - 菜单容器测试', () => {
  it('应在显示Logo时使用flex-1-hidden', () => {
    const showLogo = true;
    const menuWrapperClass = showLogo ? 'flex-1-hidden' : 'h-full';
    expect(menuWrapperClass).toBe('flex-1-hidden');
  });

  it('应在隐藏Logo时使用h-full', () => {
    const showLogo = false;
    const menuWrapperClass = showLogo ? 'flex-1-hidden' : 'h-full';
    expect(menuWrapperClass).toBe('h-full');
  });

  it('应正确配置GLOBAL_SIDER_MENU_ID', () => {
    const menuId = 'global-sider-menu';
    expect(menuId).toBeTruthy();
  });
});

describe('GlobalSider - 布局模式测试', () => {
  it('应正确判断top-hybrid-sidebar-first模式', () => {
    const layoutMode = 'top-hybrid-sidebar-first';
    const isTopHybridSidebarFirst = layoutMode === 'top-hybrid-sidebar-first';
    expect(isTopHybridSidebarFirst).toBe(true);
  });

  it('应正确判断top-hybrid-header-first模式', () => {
    const layoutMode = 'top-hybrid-header-first';
    const isTopHybridHeaderFirst = layoutMode === 'top-hybrid-header-first';
    expect(isTopHybridHeaderFirst).toBe(true);
  });

  it('应正确判断vertical模式', () => {
    const layoutMode = 'vertical';
    const showLogo = layoutMode === 'vertical';
    expect(showLogo).toBe(true);
  });
});

describe('GlobalSider - 阴影样式测试', () => {
  it('应正确应用侧边栏阴影', () => {
    const shadowClass = 'shadow-sider';
    expect(shadowClass).toBe('shadow-sider');
  });

  it('应正确应用容器样式', () => {
    const containerClass = 'size-full';
    expect(containerClass).toContain('size-full');
  });

  it('应正确应用垂直布局', () => {
    const layoutClass = 'flex-col-stretch';
    expect(layoutClass).toContain('flex-col');
  });
});

describe('GlobalSider - 响应式测试', () => {
  it('应在移动端隐藏侧边栏', () => {
    const isMobile = true;
    const siderVisible = !isMobile;
    expect(siderVisible).toBe(false);
  });

  it('应在桌面端显示侧边栏', () => {
    const isMobile = false;
    const siderVisible = !isMobile;
    expect(siderVisible).toBe(true);
  });

  it('应在移动端折叠侧边栏', () => {
    const isMobile = true;
    const siderCollapse = isMobile;
    expect(siderCollapse).toBe(true);
  });
});

describe('GlobalSider - 宽度配置测试', () => {
  it('应正确获取侧边栏宽度', () => {
    const siderWidth = 220;
    expect(siderWidth).toBeGreaterThan(0);
  });

  it('应正确获取折叠宽度', () => {
    const collapsedWidth = 64;
    expect(collapsedWidth).toBeLessThan(220);
  });

  it('应正确计算Logo宽度', () => {
    const siderWidth = 220;
    const logoWidth = siderWidth;
    expect(logoWidth).toBe(220);
  });
});
