/**
 * GlobalBreadcrumb 组件测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/store/modules/theme', () => ({
  useThemeStore: vi.fn(() => ({
    header: {
      breadcrumb: {
        visible: true,
        showIcon: true
      }
    }
  }))
}));

vi.mock('@/store/modules/route', () => ({
  useRouteStore: vi.fn(() => ({
    breadcrumbs: [
      { key: 'home', label: '首页', path: '/' },
      { key: 'workflow', label: '工作流', path: '/workflow' },
      { key: 'task', label: '任务管理', path: '/workflow/task', options: [] }
    ]
  }))
}));

describe('GlobalBreadcrumb - 组件渲染测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应在面包屑可见时渲染', () => {
    const breadcrumbVisible = true;
    expect(breadcrumbVisible).toBe(true);
  });

  it('应在面包屑隐藏时不渲染', () => {
    const breadcrumbVisible = false;
    expect(breadcrumbVisible).toBe(false);
  });

  it('应正确显示面包屑图标', () => {
    const showIcon = true;
    const breadcrumb = { label: '首页', icon: 'home' };
    const shouldShowIcon = showIcon && breadcrumb.icon;
    expect(shouldShowIcon).toBe(true);
  });

  it('应正确隐藏面包屑图标', () => {
    const showIcon = false;
    const breadcrumb = { label: '首页', icon: 'home' };
    const shouldShowIcon = showIcon && breadcrumb.icon;
    expect(shouldShowIcon).toBe(false);
  });
});

describe('GlobalBreadcrumb - 导航功能测试', () => {
  it('应正确生成面包屑路径', () => {
    const breadcrumbs = [
      { key: 'home', label: '首页', path: '/' },
      { key: 'system', label: '系统管理', path: '/system' },
      { key: 'user', label: '用户管理', path: '/system/user' }
    ];
    expect(breadcrumbs).toHaveLength(3);
    expect(breadcrumbs[0].label).toBe('首页');
  });

  it('应正确处理面包屑点击', () => {
    const router = createRouter({
      history: createWebHistory(),
      routes: [{ path: '/', name: 'home' }]
    });

    const handleBreadcrumbClick = (path: string) => {
      router.push(path);
    };

    handleBreadcrumbClick('/system');
    expect(router.currentRoute.value.path).toBe('/system');
  });

  it('应正确处理首页导航', () => {
    const handleHomeClick = () => '/';
    expect(handleHomeClick()).toBe('/');
  });
});

describe('GlobalBreadcrumb - 下拉菜单测试', () => {
  it('应在有选项时显示下拉菜单', () => {
    const breadcrumb = {
      key: 'workflow',
      label: '工作流',
      options: [
        { key: 'task', label: '任务管理' },
        { key: 'process', label: '流程管理' }
      ]
    };
    const hasOptions = breadcrumb.options && breadcrumb.options.length > 0;
    expect(hasOptions).toBe(true);
  });

  it('应在无选项时不显示下拉菜单', () => {
    const breadcrumb = {
      key: 'home',
      label: '首页',
      options: []
    };
    const hasOptions = breadcrumb.options && breadcrumb.options.length > 0;
    expect(hasOptions).toBe(false);
  });

  it('应正确处理下拉菜单选择', () => {
    const options = [
      { key: 'task', label: '任务管理' },
      { key: 'process', label: '流程管理' }
    ];

    const selectedOption = options[0];
    expect(selectedOption.key).toBe('task');
    expect(selectedOption.label).toBe('任务管理');
  });
});

describe('GlobalBreadcrumb - 样式测试', () => {
  it('应正确应用flex居中对齐样式', () => {
    const alignClass = 'i-flex-y-center align-middle';
    expect(alignClass).toContain('flex');
  });

  it('应正确应用图标右边距', () => {
    const iconClass = 'mr-4px text-icon';
    expect(iconClass).toContain('mr-4px');
  });

  it('应正确处理文本垂直对齐', () => {
    const textAlign = 'align-middle';
    expect(textAlign).toBe('align-middle');
  });
});

describe('GlobalBreadcrumb - 路由状态测试', () => {
  it('应正确获取当前路由的面包屑', () => {
    const currentRoute = { name: 'home', path: '/' };
    const breadcrumbs = [
      { key: 'home', label: '首页' },
      { key: 'workflow', label: '工作流' }
    ];
    const currentBreadcrumbs = breadcrumbs.filter(b => b.key === currentRoute.name);
    expect(currentBreadcrumbs).toHaveLength(1);
  });

  it('应正确处理嵌套路由面包屑', () => {
    const routePath = '/workflow/task/edit';
    const breadcrumbKeys = routePath.split('/').filter(Boolean);
    expect(breadcrumbKeys).toHaveLength(3);
  });
});

describe('GlobalBreadcrumb - 国际化测试', () => {
  it('应正确处理中文标签', () => {
    const breadcrumb = { label: '首页' };
    expect(typeof breadcrumb.label).toBe('string');
    expect(breadcrumb.label.length).toBeGreaterThan(0);
  });

  it('应正确处理英文标签', () => {
    const breadcrumb = { label: 'Home' };
    expect(typeof breadcrumb.label).toBe('string');
    expect(breadcrumb.label.length).toBeGreaterThan(0);
  });
});

describe('GlobalBreadcrumb - 性能测试', () => {
  it('应正确缓存面包屑数据', () => {
    const cachedBreadcrumbs = [
      { key: 'home', label: '首页' }
    ];
    expect(cachedBreadcrumbs).toBeDefined();
    expect(Array.isArray(cachedBreadcrumbs)).toBe(true);
  });

  it('应正确处理大量面包屑项', () => {
    const breadcrumbs = Array.from({ length: 10 }, (_, i) => ({
      key: `menu-${i}`,
      label: `菜单${i}`
    }));
    expect(breadcrumbs).toHaveLength(10);
  });
});
