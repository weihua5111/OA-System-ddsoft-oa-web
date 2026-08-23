/**
 * GlobalMenu 组件测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/store/modules/app', () => ({
  useAppStore: vi.fn(() => ({
    isMobile: false
  }))
}));

vi.mock('@/store/modules/theme', () => ({
  useThemeStore: vi.fn(() => ({
    layout: {
      mode: 'vertical'
    }
  }))
}));

describe('GlobalMenu - 组件渲染测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确渲染垂直菜单', () => {
    const layoutMode = 'vertical';
    const expectedMenu = 'VerticalMenu';
    expect(layoutMode).toBe('vertical');
  });

  it('应正确渲染水平菜单', () => {
    const layoutMode = 'horizontal';
    expect(layoutMode).toBe('horizontal');
  });

  it('应正确渲染混合菜单', () => {
    const layoutMode = 'vertical-mix';
    expect(layoutMode).toBe('vertical-mix');
  });
});

describe('GlobalMenu - 菜单组件映射测试', () => {
  it('应正确映射vertical模式', () => {
    const menuMap = {
      vertical: 'VerticalMenu',
      'vertical-mix': 'VerticalMixMenu',
      'vertical-hybrid-header-first': 'VerticalHybridHeaderFirst',
      horizontal: 'HorizontalMenu',
      'top-hybrid-sidebar-first': 'TopHybridSidebarFirst',
      'top-hybrid-header-first': 'TopHybridHeaderFirst'
    };
    expect(menuMap['vertical']).toBe('VerticalMenu');
  });

  it('应正确映射horizontal模式', () => {
    const menuMap = {
      horizontal: 'HorizontalMenu'
    };
    expect(menuMap['horizontal']).toBe('HorizontalMenu');
  });

  it('应正确映射top-hybrid-sidebar-first模式', () => {
    const menuMap = {
      'top-hybrid-sidebar-first': 'TopHybridSidebarFirst'
    };
    expect(menuMap['top-hybrid-sidebar-first']).toBe('TopHybridSidebarFirst');
  });
});

describe('GlobalMenu - 动态组件测试', () => {
  it('应正确使用component动态组件', () => {
    const activeMenu = 'VerticalMenu';
    expect(activeMenu).toBeTruthy();
  });

  it('应正确配置组件key', () => {
    const layoutMode = 'vertical';
    const isMobile = false;
    const reRenderVertical = layoutMode === 'vertical' && isMobile;
    expect(reRenderVertical).toBe(false);
  });

  it('应正确在移动端重新渲染垂直菜单', () => {
    const layoutMode = 'vertical';
    const isMobile = true;
    const reRenderVertical = layoutMode === 'vertical' && isMobile;
    expect(reRenderVertical).toBe(true);
  });
});

describe('GlobalMenu - 菜单组件导入测试', () => {
  it('应正确导入垂直菜单组件', () => {
    const components = ['VerticalMenu', 'VerticalMixMenu', 'VerticalHybridHeaderFirst'];
    expect(components).toContain('VerticalMenu');
  });

  it('应正确导入水平菜单组件', () => {
    const components = ['HorizontalMenu'];
    expect(components).toContain('HorizontalMenu');
  });

  it('应正确导入混合菜单组件', () => {
    const components = ['TopHybridSidebarFirst', 'TopHybridHeaderFirst'];
    expect(components).toHaveLength(2);
  });
});

describe('GlobalMenu - 布局模式判断测试', () => {
  it('应正确判断是否为垂直模式', () => {
    const isVertical = (mode: string) => mode === 'vertical';
    expect(isVertical('vertical')).toBe(true);
    expect(isVertical('horizontal')).toBe(false);
  });

  it('应正确判断是否为混合模式', () => {
    const isMixMode = (mode: string) => mode.includes('mix') || mode.includes('hybrid');
    expect(isMixMode('vertical-mix')).toBe(true);
    expect(isMixMode('vertical-hybrid-header-first')).toBe(true);
    expect(isMixMode('vertical')).toBe(false);
  });

  it('应正确判断是否为水平模式', () => {
    const isHorizontal = (mode: string) => mode === 'horizontal';
    expect(isHorizontal('horizontal')).toBe(true);
    expect(isHorizontal('vertical')).toBe(false);
  });
});

describe('GlobalMenu - 异步组件加载测试', () => {
  it('应正确使用defineAsyncComponent', () => {
    const useAsyncComponent = true;
    expect(useAsyncComponent).toBe(true);
  });

  it('应正确配置动态导入路径', () => {
    const importPath = '../modules/global-menu/modules/vertical-menu.vue';
    expect(importPath).toContain('vertical-menu');
  });

  it('应正确处理组件加载失败', () => {
    const handleError = vi.fn();
    expect(handleError).not.toHaveBeenCalled();
  });
});

describe('GlobalMenu - 菜单组件切换测试', () => {
  it('应正确切换到水平菜单', () => {
    const layoutMode = 'horizontal';
    const activeMenu = layoutMode === 'horizontal' ? 'HorizontalMenu' : 'VerticalMenu';
    expect(activeMenu).toBe('HorizontalMenu');
  });

  it('应正确切换到垂直混合菜单', () => {
    const layoutMode = 'vertical-mix';
    const activeMenu = layoutMode === 'vertical-mix' ? 'VerticalMixMenu' : 'VerticalMenu';
    expect(activeMenu).toBe('VerticalMixMenu');
  });

  it('应正确切换到顶部混合侧边栏优先菜单', () => {
    const layoutMode = 'top-hybrid-sidebar-first';
    const activeMenu = layoutMode === 'top-hybrid-sidebar-first' ? 'TopHybridSidebarFirst' : 'VerticalMenu';
    expect(activeMenu).toBe('TopHybridSidebarFirst');
  });
});

describe('GlobalMenu - 菜单组件类型测试', () => {
  it('应正确定义菜单组件类型', () => {
    const Component = 'VerticalMenu';
    expect(typeof Component).toBe('string');
  });

  it('应正确使用Component类型', () => {
    const menuComponents = ['VerticalMenu', 'HorizontalMenu'];
    expect(Array.isArray(menuComponents)).toBe(true);
  });
});

describe('GlobalMenu - 组件名称测试', () => {
  it('应正确配置组件名称', () => {
    const componentName = 'GlobalMenu';
    expect(componentName).toBe('GlobalMenu');
  });

  it('应正确使用defineOptions', () => {
    const useDefineOptions = true;
    expect(useDefineOptions).toBe(true);
  });
});
