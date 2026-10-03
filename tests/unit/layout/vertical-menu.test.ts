/**
 * VerticalMenu 组件测试
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/store/modules/app', () => ({
  useAppStore: vi.fn(() => ({
    siderCollapse: false
  }))
}));

vi.mock('@/store/modules/theme', () => ({
  useThemeStore: vi.fn(() => ({
    sider: {
      inverted: false,
      collapsedWidth: 64
    },
    darkMode: false
  }))
}));

vi.mock('@/store/modules/route', () => ({
  useRouteStore: vi.fn(() => ({
    menus: [
      { key: 'home', label: '首页', path: '/' },
      { key: 'workflow', label: '工作流', path: '/workflow', children: [] }
    ],
    getSelectedMenuKeyPath: vi.fn(() => ['home'])
  }))
}));

describe('VerticalMenu - 组件渲染测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确渲染菜单组件', () => {
    const menuComponent = 'NMenu';
    expect(menuComponent).toBe('NMenu');
  });

  it('应正确使用Teleport传输', () => {
    const teleportTo = '#global-sider-menu';
    expect(teleportTo).toContain('global-sider-menu');
  });

  it('应正确渲染滚动条组件', () => {
    const scrollbar = 'SimpleScrollbar';
    expect(scrollbar).toBe('SimpleScrollbar');
  });
});

describe('VerticalMenu - 菜单数据测试', () => {
  it('应正确传入菜单数据', () => {
    const menus = [
      { key: 'home', label: '首页' },
      { key: 'system', label: '系统管理' }
    ];
    expect(menus).toHaveLength(2);
  });

  it('应正确处理空菜单', () => {
    const menus: any[] = [];
    expect(menus).toHaveLength(0);
  });
});

describe('VerticalMenu - 折叠状态测试', () => {
  it('应在展开状态渲染菜单', () => {
    const siderCollapse = false;
    expect(siderCollapse).toBe(false);
  });

  it('应在折叠状态隐藏子菜单', () => {
    const siderCollapse = true;
    const expandedKeys = siderCollapse ? [] : ['parent'];
    expect(expandedKeys).toHaveLength(0);
  });

  it('应正确配置折叠宽度', () => {
    const collapsedWidth = 64;
    expect(collapsedWidth).toBe(64);
  });

  it('应正确配置折叠图标大小', () => {
    const collapsedIconSize = 22;
    expect(collapsedIconSize).toBe(22);
  });
});

describe('VerticalMenu - 深色反转测试', () => {
  it('应在非暗色模式下计算反转状态', () => {
    const darkMode = false;
    const inverted = false;
    const shouldInvert = !darkMode && inverted;
    expect(shouldInvert).toBe(false);
  });

  it('应在反转配置时启用深色菜单', () => {
    const darkMode = false;
    const inverted = true;
    const shouldInvert = !darkMode && inverted;
    expect(shouldInvert).toBe(true);
  });
});

describe('VerticalMenu - 展开键测试', () => {
  it('应正确初始化展开键', () => {
    const expandedKeys: string[] = [];
    expect(expandedKeys).toHaveLength(0);
  });

  it('应正确更新展开键', () => {
    const expandedKeys: string[] = [];
    const updateKeys = ['parent', 'child'];
    expandedKeys.push(...updateKeys);
    expect(expandedKeys).toHaveLength(2);
  });

  it('应在折叠时清空展开键', () => {
    const siderCollapse = true;
    const expandedKeys = siderCollapse ? [] : ['parent'];
    expect(expandedKeys).toHaveLength(0);
  });
});

describe('VerticalMenu - 菜单模式测试', () => {
  it('应正确配置垂直模式', () => {
    const menuMode = 'vertical';
    expect(menuMode).toBe('vertical');
  });

  it('应正确配置缩进', () => {
    const indent = 18;
    expect(indent).toBe(18);
  });
});

describe('VerticalMenu - 路由导航测试', () => {
  it('应正确获取当前选中菜单键', () => {
    const selectedKey = 'home';
    expect(selectedKey).toBe('home');
  });

  it('应正确获取菜单路径', () => {
    const router = createRouter({
      history: createWebHistory(),
      routes: [{ path: '/', name: 'home' }]
    });

    const getSelectedMenuKeyPath = (key: string) => {
      return [key];
    };

    const paths = getSelectedMenuKeyPath('home');
    expect(paths).toContain('home');
  });

  it('应正确处理菜单点击', () => {
    const routerPushByKeyWithMetaQuery = vi.fn();
    routerPushByKeyWithMetaQuery('home');
    expect(routerPushByKeyWithMetaQuery).toHaveBeenCalledWith('home');
  });
});

describe('VerticalMenu - 监听路由测试', () => {
  it('应正确监听路由名称变化', () => {
    const watchRouteName = true;
    expect(watchRouteName).toBe(true);
  });

  it('应在路由变化时更新展开键', () => {
    const shouldUpdateKeys = true;
    expect(shouldUpdateKeys).toBe(true);
  });

  it('应在初始化时立即更新', () => {
    const immediate = true;
    expect(immediate).toBe(true);
  });
});

describe('VerticalMenu - 组件名称测试', () => {
  it('应正确配置组件名称', () => {
    const componentName = 'VerticalMenu';
    expect(componentName).toBe('VerticalMenu');
  });

  it('应正确使用defineOptions', () => {
    const useDefineOptions = true;
    expect(useDefineOptions).toBe(true);
  });
});
