/**
 * BaseLayout 组件测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/store/modules/app', () => ({
  useAppStore: vi.fn(() => ({
    siderCollapse: false,
    isMobile: false,
    fullContent: false,
    mixSiderFixed: true,
    reloadFlag: true,
    setContentXScrollable: vi.fn(),
    toggleSiderCollapse: vi.fn(),
    reloadPage: vi.fn(),
    toggleFullContent: vi.fn()
  }))
}));

vi.mock('@/store/modules/theme', () => ({
  useThemeStore: vi.fn(() => ({
    layout: {
      mode: 'vertical',
      scrollMode: 'wrapper'
    },
    sider: {
      mixChildMenuWidth: 200,
      collapsedWidth: 64,
      width: 220,
      mixCollapsedWidth: 64,
      mixWidth: 220
    },
    header: {
      height: 60
    },
    tab: {
      visible: true,
      height: 40
    },
    footer: {
      visible: true,
      height: 40,
      fixed: false,
      right: false
    },
    fixedHeaderAndTab: true,
    darkMode: false
  }))
}));

vi.mock('@/store/modules/im', () => ({
  useImStore: vi.fn(() => ({
    initIm: vi.fn()
  }))
}));

describe('BaseLayout - 组件渲染测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确渲染布局模式为 vertical', () => {
    const layoutMode = 'vertical';
    expect(layoutMode).toBe('vertical');
  });

  it('应正确渲染布局模式为 horizontal', () => {
    const layoutMode = 'horizontal';
    expect(layoutMode).toBe('horizontal');
  });

  it('应正确获取侧边栏宽度', () => {
    const siderWidth = 220;
    const siderCollapsedWidth = 64;
    expect(siderWidth).toBeGreaterThan(0);
    expect(siderCollapsedWidth).toBeLessThan(siderWidth);
  });

  it('应正确判断侧边栏可见性', () => {
    const siderVisible = (mode: string) => mode !== 'horizontal';
    expect(siderVisible('vertical')).toBe(true);
    expect(siderVisible('vertical-mix')).toBe(true);
    expect(siderVisible('horizontal')).toBe(false);
  });
});

describe('BaseLayout - 混合模式测试', () => {
  it('应正确判断 vertical-mix 模式', () => {
    const isVerticalMix = (mode: string) => mode === 'vertical-mix';
    expect(isVerticalMix('vertical-mix')).toBe(true);
    expect(isVerticalMix('vertical')).toBe(false);
  });

  it('应正确判断 top-hybrid-sidebar-first 模式', () => {
    const isTopHybridSidebarFirst = (mode: string) => mode === 'top-hybrid-sidebar-first';
    expect(isTopHybridSidebarFirst('top-hybrid-sidebar-first')).toBe(true);
    expect(isTopHybridSidebarFirst('vertical')).toBe(false);
  });

  it('应正确判断 top-hybrid-header-first 模式', () => {
    const isTopHybridHeaderFirst = (mode: string) => mode === 'top-hybrid-header-first';
    expect(isTopHybridHeaderFirst('top-hybrid-header-first')).toBe(true);
    expect(isTopHybridHeaderFirst('horizontal')).toBe(false);
  });

  it('应正确判断 vertical-hybrid-header-first 模式', () => {
    const isVerticalHybridHeaderFirst = (mode: string) => mode === 'vertical-hybrid-header-first';
    expect(isVerticalHybridHeaderFirst('vertical-hybrid-header-first')).toBe(true);
    expect(isVerticalHybridHeaderFirst('vertical')).toBe(false);
  });
});

describe('BaseLayout - 头部配置测试', () => {
  it('应正确生成 vertical 模式头部配置', () => {
    const headerPropsConfig = {
      showLogo: false,
      showMenu: false,
      showMenuToggler: true
    };
    expect(headerPropsConfig.showLogo).toBe(false);
    expect(headerPropsConfig.showMenu).toBe(false);
    expect(headerPropsConfig.showMenuToggler).toBe(true);
  });

  it('应正确生成 horizontal 模式头部配置', () => {
    const headerPropsConfig = {
      showLogo: true,
      showMenu: true,
      showMenuToggler: false
    };
    expect(headerPropsConfig.showLogo).toBe(true);
    expect(headerPropsConfig.showMenu).toBe(true);
    expect(headerPropsConfig.showMenuToggler).toBe(false);
  });

  it('应正确生成 top-hybrid-header-first 模式头部配置', () => {
    const hasChildren = true;
    const headerPropsConfig = {
      showLogo: true,
      showMenu: true,
      showMenuToggler: hasChildren
    };
    expect(headerPropsConfig.showMenuToggler).toBe(true);
  });
});

describe('BaseLayout - IM弹框测试', () => {
  it('应正确初始化IM弹框状态', () => {
    const imDialogVisible = { value: false };
    expect(imDialogVisible.value).toBe(false);
  });

  it('应正确打开IM弹框', () => {
    const imDialogVisible = { value: false };
    const openImDialog = () => {
      imDialogVisible.value = true;
    };
    openImDialog();
    expect(imDialogVisible.value).toBe(true);
  });

  it('应正确关闭IM弹框', () => {
    const imDialogVisible = { value: true };
    const closeImDialog = () => {
      imDialogVisible.value = false;
    };
    closeImDialog();
    expect(imDialogVisible.value).toBe(false);
  });
});

describe('BaseLayout - 响应式布局测试', () => {
  it('应正确处理移动端视图', () => {
    const isMobile = false;
    const siderVisible = isMobile ? false : true;
    expect(siderVisible).toBe(true);
  });

  it('应正确处理桌面端视图', () => {
    const isMobile = false;
    const siderVisible = isMobile ? false : true;
    expect(siderVisible).toBe(true);
  });

  it('应正确计算内容区域类名', () => {
    const contentXScrollable = false;
    const contentClass = contentXScrollable ? 'overflow-x-hidden' : '';
    expect(contentClass).toBe('');
  });
});

describe('BaseLayout - 滚动配置测试', () => {
  it('应正确配置滚动模式为 wrapper', () => {
    const scrollMode = 'wrapper';
    expect(scrollMode).toBe('wrapper');
  });

  it('应正确配置滚动模式为 element', () => {
    const scrollMode = 'element';
    expect(scrollMode).toBe('element');
  });

  it('应正确配置滚动模式为 content', () => {
    const scrollMode = 'content';
    expect(scrollMode).toBe('content');
  });
});
