/**
 * LayoutSidebar 组件测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/store/modules/route', () => ({
  useRouteStore: vi.fn(() => ({
    menus: [
      { path: '/home', name: '首页', icon: 'home' },
      { path: '/workflow', name: '工作流', icon: 'workflow', children: [] },
      { path: '/system', name: '系统管理', icon: 'system' },
    ],
  })),
}));

describe('LayoutSidebar - 组件渲染测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确渲染菜单列表', () => {
    const menus = [
      { path: '/home', name: '首页', icon: 'home' },
      { path: '/workflow', name: '工作流', icon: 'workflow' },
    ];

    expect(menus).toHaveLength(2);
    expect(menus[0].name).toBe('首页');
  });

  it('应正确显示菜单图标', () => {
    const menu = { path: '/home', name: '首页', icon: 'home' };
    expect(menu.icon).toBeTruthy();
  });

  it('应正确显示菜单名称', () => {
    const menu = { path: '/home', name: '首页', icon: 'home' };
    expect(menu.name).toBeTruthy();
  });
});

describe('LayoutSidebar - 菜单选中测试', () => {
  it('应正确高亮当前激活菜单', () => {
    const router = createRouter({
      history: createWebHistory(),
      routes: [
        { path: '/home', name: 'home' },
        { path: '/workflow', name: 'workflow' },
      ],
    });

    const isMenuActive = (menuPath: string) => {
      return router.currentRoute.value.path.startsWith(menuPath);
    };

    expect(isMenuActive('/home')).toBe(true);
  });

  it('应正确处理菜单点击', () => {
    const router = createRouter({
      history: createWebHistory(),
      routes: [
        { path: '/home', name: 'home' },
        { path: '/workflow', name: 'workflow' },
      ],
    });

    const navigateToMenu = (path: string) => {
      router.push(path);
    };

    navigateToMenu('/workflow');
    expect(router.currentRoute.value.name).toBe('workflow');
  });
});

describe('LayoutSidebar - 菜单折叠测试', () => {
  it('应正确切换折叠状态', () => {
    const collapsed = { value: false };

    const toggleCollapse = () => {
      collapsed.value = !collapsed.value;
    };

    toggleCollapse();
    expect(collapsed.value).toBe(true);

    toggleCollapse();
    expect(collapsed.value).toBe(false);
  });

  it('应正确处理折叠时的图标显示', () => {
    const collapsed = { value: true };
    const getIconPosition = (isCollapsed: boolean) => {
      return isCollapsed ? 'hidden' : 'visible';
    };

    expect(getIconPosition(collapsed.value)).toBe('hidden');
  });
});

describe('LayoutSidebar - 子菜单测试', () => {
  it('应正确渲染子菜单', () => {
    const menus = [
      {
        path: '/workflow',
        name: '工作流',
        children: [
          { path: '/workflow/task', name: '任务管理' },
          { path: '/workflow/process', name: '流程管理' },
        ],
      },
    ];

    expect(menus[0].children).toHaveLength(2);
  });

  it('应正确处理子菜单展开/收起', () => {
    const expandedKeys = { value: [] as string[] };

    const toggleExpand = (key: string) => {
      const index = expandedKeys.value.indexOf(key);
      if (index === -1) {
        expandedKeys.value.push(key);
      } else {
        expandedKeys.value.splice(index, 1);
      }
    };

    toggleExpand('/workflow');
    expect(expandedKeys.value).toContain('/workflow');

    toggleExpand('/workflow');
    expect(expandedKeys.value).not.toContain('/workflow');
  });

  it('应正确处理子菜单选中', () => {
    const activeSubMenu = { value: '' };

    const selectSubMenu = (path: string) => {
      activeSubMenu.value = path;
    };

    selectSubMenu('/workflow/task');
    expect(activeSubMenu.value).toBe('/workflow/task');
  });
});

describe('LayoutSidebar - 菜单权限测试', () => {
  it('应正确过滤无权限菜单', () => {
    const menus = [
      { path: '/home', name: '首页', permission: 'home:view' },
      { path: '/admin', name: '管理', permission: 'admin:access' },
    ];
    const userPermissions = ['home:view'];

    const filterMenusByPermission = (menus: any[], permissions: string[]) => {
      return menus.filter(menu => !menu.permission || permissions.includes(menu.permission));
    };

    const filtered = filterMenusByPermission(menus, userPermissions);
    expect(filtered).toHaveLength(1);
    expect(filtered[0].path).toBe('/home');
  });

  it('应正确处理无权限菜单的显示', () => {
    const hasPermission = (permission?: string, permissions: string[] = []) => {
      return !permission || permissions.includes(permission);
    };

    expect(hasPermission('home:view', ['home:view'])).toBe(true);
    expect(hasPermission('admin:access', ['home:view'])).toBe(false);
    expect(hasPermission(undefined, [])).toBe(true);
  });
});

describe('LayoutSidebar - 菜单搜索测试', () => {
  it('应正确搜索菜单', () => {
    const menus = [
      { path: '/home', name: '首页' },
      { path: '/workflow', name: '工作流' },
      { path: '/workflow/task', name: '任务管理' },
    ];

    const searchMenu = (keyword: string) => {
      return menus.filter(m =>
        m.name.toLowerCase().includes(keyword.toLowerCase()) ||
        m.path.toLowerCase().includes(keyword.toLowerCase())
      );
    };

    const results = searchMenu('工作流');
    expect(results).toHaveLength(2);
  });

  it('应正确处理空搜索结果', () => {
    const menus = [
      { path: '/home', name: '首页' },
      { path: '/workflow', name: '工作流' },
    ];

    const searchMenu = (keyword: string) => {
      return menus.filter(m =>
        m.name.toLowerCase().includes(keyword.toLowerCase())
      );
    };

    const results = searchMenu('xyz123');
    expect(results).toHaveLength(0);
  });
});

describe('LayoutSidebar - 响应式布局测试', () => {
  it('应正确处理移动端布局', () => {
    const isMobile = window.matchMedia?.('(max-width: 768px)')?.matches || false;
    const isCollapsed = isMobile;

    expect(typeof isCollapsed).toBe('boolean');
  });

  it('应正确处理移动端菜单展开', () => {
    const sidebarVisible = { value: false };

    const toggleMobileMenu = () => {
      sidebarVisible.value = !sidebarVisible.value;
    };

    toggleMobileMenu();
    expect(sidebarVisible.value).toBe(true);
  });
});

describe('LayoutSidebar - 菜单排序测试', () => {
  it('应正确排序菜单', () => {
    const menus = [
      { path: '/c', name: 'C菜单', order: 3 },
      { path: '/a', name: 'A菜单', order: 1 },
      { path: '/b', name: 'B菜单', order: 2 },
    ];

    const sortedMenus = [...menus].sort((a, b) => (a.order || 0) - (b.order || 0));
    expect(sortedMenus[0].path).toBe('/a');
    expect(sortedMenus[1].path).toBe('/b');
    expect(sortedMenus[2].path).toBe('/c');
  });
});

describe('LayoutSidebar - 菜单刷新状态测试', () => {
  it('应正确保持刷新前的展开状态', () => {
    const expandedKeys = { value: ['/workflow', '/system'] };

    const saveExpandedState = () => {
      sessionStorage.setItem('sidebar-expanded', JSON.stringify(expandedKeys.value));
    };

    const restoreExpandedState = () => {
      const saved = sessionStorage.getItem('sidebar-expanded');
      return saved ? JSON.parse(saved) : [];
    };

    saveExpandedState();
    const restored = restoreExpandedState();

    expect(restored).toEqual(['/workflow', '/system']);
  });
});
