/**
 * 路由配置集成测试
 * @description 测试 src/router/routes/index.ts 的 createStaticRoutes、createDynamicRoutes、getAuthVueRoutes 完整集成
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const mockLayouts: Record<string, any> = {
  base: vi.fn(),
  blank: vi.fn()
};

const mockViews: Record<string, any> = {
  home: vi.fn(),
  '403': vi.fn(),
  '404': vi.fn(),
  '500': vi.fn(),
  login: vi.fn(),
  'user-center': vi.fn(),
  'social-callback': vi.fn(),
  'iframe-page': vi.fn(),
  about: vi.fn(),
  'design-entry': vi.fn(),
  'design-entry_Editor': vi.fn(),
  'design-entry_Preview': vi.fn(),
  'design-entry_Home': vi.fn(),
  'design-entry_TemplateDetail': vi.fn(),
  'design-entry_UserTemplateDetail': vi.fn(),
  'design-entry_GlobalSearch': vi.fn(),
  'design-entry_MyFavorites': vi.fn(),
  'design-entry_Github': vi.fn(),
  'design-entry_Error401': vi.fn(),
  'design-entry_Error404': vi.fn(),
  workflow: vi.fn(),
  workflow_task: vi.fn(),
  workflow_definition: vi.fn(),
  workflow_start: vi.fn(),
  workflow_freeflow: vi.fn(),
  workflow_form_designer: vi.fn(),
  workflow_approval: vi.fn(),
  workflow_category: vi.fn(),
  'workflow_bpmn-editor': vi.fn(),
  'workflow_freeflow_appPage': vi.fn(),
  onlineform: vi.fn(),
  'onlineform_onlineform': vi.fn(),
  'onlineform_onlineform_edit': vi.fn(),
  'onlineform_onlineform_form-demo': vi.fn(),
  'onlineform_onlineform_page-config': vi.fn(),
  'commerce-menu_commerce-menu': vi.fn(),
  library: vi.fn(),
  wiki: vi.fn(),
  oa_task: vi.fn(),
  oa_contract: vi.fn(),
  project: vi.fn(),
  project_kanban: vi.fn(),
  project_gantt: vi.fn(),
  project_list: vi.fn(),
  project_detail: vi.fn(),
  project_bi: vi.fn(),
  monitor: vi.fn(),
  monitor_dashboard: vi.fn(),
  monitor_online: vi.fn(),
  monitor_operlog: vi.fn(),
  monitor_logininfor: vi.fn(),
  monitor_cache: vi.fn(),
  tools_dictionary: vi.fn(),
  workrecord: vi.fn(),
  workrecord_index: vi.fn(),
  service: vi.fn(),
  service_service_detail: vi.fn(),
  'service_platform_platform_detail': vi.fn(),
  community: vi.fn(),
  system_user: vi.fn(),
  system_role: vi.fn(),
  system_dept: vi.fn(),
  system_menu: vi.fn(),
  system_oss: vi.fn(),
  'system_oss-config': vi.fn(),
  system_oss_config: vi.fn(),
  'system_role_auth_user': vi.fn(),
  'system_role_auth-user': vi.fn(),
  'system_user_auth_role': vi.fn(),
  'system_user_auth-role': vi.fn(),
  'address-book': vi.fn(),
  'personal-setting': vi.fn(),
  personal_setting: vi.fn(),
  recruit: vi.fn()
};

vi.mock('@/router/elegant/imports', () => ({
  layouts: mockLayouts,
  views: mockViews
}));

vi.mock('@/router/elegant/transform', () => ({
  transformElegantRoutesToVueRoutes: vi.fn((routes) =>
    routes.map((r: any) => ({ ...r, component: vi.fn() }))
  ),
  getRouteName: vi.fn((path: string) => {
    const map: Record<string, string> = {
      '/login': 'login',
      '/home': 'home',
      '/about': 'about',
      '/403': '403',
      '/404': '404',
      '/500': '500',
      '/personal-setting': 'personal-setting',
      '/menu-admin': 'menu-admin',
      '/workflow': 'workflow',
      '/design': 'design',
      '/design/editor': 'design_editor',
      '/design/preview': 'design_preview',
      '/menu-commerce': 'menu-commerce',
      '/commerce-menu': 'commerce-menu',
      '/app-admin': 'app-admin'
    };
    return map[path] || null;
  }),
  getRoutePath: vi.fn((name: string) => {
    const map: Record<string, string> = {
      home: '/home',
      login: '/login',
      root: '/',
      'not-found': '/:pathMatch(.*)*'
    };
    return map[name] || `/${name}`;
  })
}));

vi.mock('@/router/elegant/routes', () => ({
  generatedRoutes: [
    {
      name: 'home',
      path: '/home',
      component: 'layout.base$view.home',
      meta: { title: 'home', i18nKey: 'route.home', icon: 'mdi:monitor-dashboard', order: 1 }
    },
    {
      name: '403',
      path: '/403',
      component: 'layout.blank$view.403',
      meta: { title: '403', i18nKey: 'route.403', constant: true, hideInMenu: true }
    },
    {
      name: '404',
      path: '/404',
      component: 'layout.blank$view.404',
      meta: { title: '404', i18nKey: 'route.404', constant: true, hideInMenu: true }
    },
    {
      name: '500',
      path: '/500',
      component: 'layout.blank$view.500',
      meta: { title: '500', i18nKey: 'route.500', constant: true, hideInMenu: true }
    },
    {
      name: 'login',
      path: '/login/:module(pwd-login|code-login|register|reset-pwd|bind-wechat)?',
      component: 'layout.blank$view.login',
      props: true,
      meta: { title: 'login', i18nKey: 'route.login', constant: true, hideInMenu: true }
    },
    {
      name: 'iframe-page',
      path: '/iframe-page/:url',
      component: 'layout.base$view.iframe-page',
      props: true,
      meta: { title: 'iframe-page', i18nKey: 'route.iframe-page', constant: true, hideInMenu: true, keepAlive: true }
    },
    {
      name: 'social-callback',
      path: '/social-callback',
      component: 'layout.blank$view.social-callback',
      meta: { title: 'social-callback', i18nKey: 'route.social-callback', constant: true, hideInMenu: true }
    },
    {
      name: 'user-center',
      path: '/user-center',
      component: 'layout.base$view.user-center',
      meta: { title: 'user-center', i18nKey: 'route.user-center', hideInMenu: true }
    },
    {
      name: 'about',
      path: '/about',
      component: 'layout.base$view.about',
      meta: { title: 'about', i18nKey: 'route.about' }
    },
    {
      name: 'system_user',
      path: '/system/user',
      component: 'layout.base',
      meta: { title: 'system_user', i18nKey: 'route.system_user' }
    },
    {
      name: 'workflow',
      path: '/workflow',
      component: 'layout.base',
      meta: { title: 'workflow', i18nKey: 'route.workflow', constant: true, icon: 'material-symbols:account-tree-outline-rounded' },
      children: [
        {
          name: 'workflow_task',
          path: '/workflow/task',
          component: 'view.workflow_task_index',
          meta: { title: 'workflow_task', i18nKey: 'route.workflow_task' }
        }
      ]
    },
    {
      name: 'design-entry',
      path: '/design-entry',
      component: 'layout.blank$view.design-entry',
      meta: { title: 'design-entry', i18nKey: 'route.design-entry', constant: true }
    }
  ]
}));

describe('routes/index - 完整集成测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('createStaticRoutes 集成', () => {
    it('应该返回 constantRoutes 和 authRoutes', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const result = createStaticRoutes();
      expect(result).toHaveProperty('constantRoutes');
      expect(result).toHaveProperty('authRoutes');
      expect(Array.isArray(result.constantRoutes)).toBe(true);
      expect(Array.isArray(result.authRoutes)).toBe(true);
    });

    it('constantRoutes 应该包含 login', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const { constantRoutes } = createStaticRoutes();
      const loginRoute = constantRoutes.find((r: any) => r.name === 'login');
      expect(loginRoute).toBeDefined();
      expect(loginRoute.meta.constant).toBe(true);
    });

    it('constantRoutes 应该包含 403/404/500', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const { constantRoutes } = createStaticRoutes();
      ['403', '404', '500'].forEach(name => {
        const route = constantRoutes.find((r: any) => r.name === name);
        expect(route).toBeDefined();
        expect(route.meta.constant).toBe(true);
      });
    });

    it('constantRoutes 应该包含 social-callback', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const { constantRoutes } = createStaticRoutes();
      const route = constantRoutes.find((r: any) => r.name === 'social-callback');
      expect(route).toBeDefined();
    });

    it('constantRoutes 应该包含 iframe-page', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const { constantRoutes } = createStaticRoutes();
      const route = constantRoutes.find((r: any) => r.name === 'iframe-page');
      expect(route).toBeDefined();
    });

    it('authRoutes 不应该包含 design* 路由（除 design-entry*）', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const { authRoutes } = createStaticRoutes();
      authRoutes.forEach((route: any) => {
        const name = String(route.name);
        if (name.startsWith('design') && !name.startsWith('design-entry')) {
          throw new Error(`Unexpected design route: ${name}`);
        }
      });
    });

    it('所有 constantRoutes 都应该是 constant', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const { constantRoutes } = createStaticRoutes();
      constantRoutes.forEach((route: any) => {
        expect(route.meta?.constant).toBe(true);
      });
    });

    it('所有 authRoutes 都不应该是 constant', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const { authRoutes } = createStaticRoutes();
      authRoutes.forEach((route: any) => {
        expect(route.meta?.constant).toBeFalsy();
      });
    });

    it('workflow 父路由应该在 createDynamicRoutes 的 constantRoutes 中', async () => {
      const { createDynamicRoutes } = await import('@/router/routes/index');
      const { constantRoutes } = createDynamicRoutes();
      const route = constantRoutes.find((r: any) => r.name === 'workflow');
      expect(route).toBeDefined();
      expect(route.meta.constant).toBe(true);
    });

    it('所有带 children 的路由应该有 component', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const { constantRoutes, authRoutes } = createStaticRoutes();
      const allRoutes = [...constantRoutes, ...authRoutes];
      allRoutes.filter((r: any) => r.children?.length).forEach((route: any) => {
        expect(route.component).toBeDefined();
      });
    });

    it('所有路由应该有 name、path、component', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const { constantRoutes, authRoutes } = createStaticRoutes();
      const allRoutes = [...constantRoutes, ...authRoutes];
      allRoutes.forEach((route: any) => {
        expect(typeof route.name).toBe('string');
        expect(typeof route.path).toBe('string');
        expect(route.component).toBeDefined();
      });
    });
  });

  describe('createDynamicRoutes 集成', () => {
    it('应该返回 constantRoutes 和 authRoutes', async () => {
      const { createDynamicRoutes } = await import('@/router/routes/index');
      const result = createDynamicRoutes();
      expect(result).toHaveProperty('constantRoutes');
      expect(result).toHaveProperty('authRoutes');
    });

    it('应该过滤掉与 customRoutes 同名的 authRoutes', async () => {
      const { createDynamicRoutes } = await import('@/router/routes/index');
      const { authRoutes } = createDynamicRoutes();
      const duplicateNames = [
        'design',
        'personal-setting',
        'menu-admin',
        'menu-commerce',
        'commerce-menu',
        'app-admin'
      ];
      duplicateNames.forEach(name => {
        const found = authRoutes.find((r: any) => r.name === name);
        expect(found).toBeUndefined();
      });
    });

    it('workflow 模块应该在 constantRoutes 中', async () => {
      const { createDynamicRoutes } = await import('@/router/routes/index');
      const { constantRoutes } = createDynamicRoutes();
      const workflowRoute = constantRoutes.find((r: any) => r.name === 'workflow');
      expect(workflowRoute).toBeDefined();
      expect(workflowRoute.meta.constant).toBe(true);
    });

    it('所有 constantRoutes 都应该是 constant', async () => {
      const { createDynamicRoutes } = await import('@/router/routes/index');
      const { constantRoutes } = createDynamicRoutes();
      constantRoutes.forEach((route: any) => {
        expect(route.meta?.constant).toBe(true);
      });
    });
  });

  describe('createStaticRoutes vs createDynamicRoutes 差异', () => {
    it('两个函数返回的路由数量应该不同', async () => {
      const { createStaticRoutes, createDynamicRoutes } = await import('@/router/routes/index');
      const staticResult = createStaticRoutes();
      const dynamicResult = createDynamicRoutes();
      const staticTotal =
        staticResult.constantRoutes.length + staticResult.authRoutes.length;
      const dynamicTotal =
        dynamicResult.constantRoutes.length + dynamicResult.authRoutes.length;
      expect(staticTotal).not.toBe(dynamicTotal);
    });

    it('createStaticRoutes 应该包含更多 generatedRoutes 的 auth 路由', async () => {
      const { createStaticRoutes, createDynamicRoutes } = await import('@/router/routes/index');
      const staticResult = createStaticRoutes();
      const dynamicResult = createDynamicRoutes();
      expect(staticResult.authRoutes.length).toBeGreaterThan(
        dynamicResult.authRoutes.length
      );
    });
  });

  describe('getAuthVueRoutes 集成', () => {
    it('应该接受路由数组并调用 transformElegantRoutesToVueRoutes', async () => {
      const { getAuthVueRoutes } = await import('@/router/routes/index');
      const { transformElegantRoutesToVueRoutes } = await import('@/router/elegant/transform');
      getAuthVueRoutes([] as any);
      expect(transformElegantRoutesToVueRoutes).toHaveBeenCalled();
    });

    it('应该传入 layouts 和 views', async () => {
      const { getAuthVueRoutes } = await import('@/router/routes/index');
      const { transformElegantRoutesToVueRoutes } = await import('@/router/elegant/transform');
      getAuthVueRoutes([] as any);
      expect(transformElegantRoutesToVueRoutes).toHaveBeenCalledWith(
        expect.any(Array),
        mockLayouts,
        mockViews
      );
    });

    it('应该返回转换结果', async () => {
      const { getAuthVueRoutes } = await import('@/router/routes/index');
      const result = getAuthVueRoutes([
        { name: 'home', path: '/home' }
      ] as any);
      expect(result).toBeDefined();
    });
  });

  describe('路由元信息完整性', () => {
    it('所有 constantRoutes 中的路由应该有 meta.title', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const { constantRoutes } = createStaticRoutes();
      constantRoutes.forEach((route: any) => {
        expect(route.meta?.title).toBeDefined();
      });
    });

    it('所有 authRoutes 中的路由应该有 meta.title', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const { authRoutes } = createStaticRoutes();
      authRoutes.forEach((route: any) => {
        expect(route.meta?.title).toBeDefined();
      });
    });

    it('login 路由应该有 hideInMenu: true', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const { constantRoutes } = createStaticRoutes();
      const loginRoute = constantRoutes.find((r: any) => r.name === 'login');
      expect(loginRoute.meta.hideInMenu).toBe(true);
    });

    it('iframe-page 路由应该有 keepAlive: true', async () => {
      const { createDynamicRoutes } = await import('@/router/routes/index');
      const { constantRoutes } = createDynamicRoutes();
      const route = constantRoutes.find((r: any) => r.name === 'iframe-page');
      expect(route).toBeDefined();
      expect(route.meta.keepAlive).toBe(true);
    });

    it('social-callback 路由应该有 hideInMenu: true', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const { constantRoutes } = createStaticRoutes();
      const route = constantRoutes.find((r: any) => r.name === 'social-callback');
      expect(route).toBeDefined();
      expect(route.meta.hideInMenu).toBe(true);
    });
  });

  describe('路由嵌套结构', () => {
    it('有 children 的嵌套路由应该正确处理', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const { constantRoutes, authRoutes } = createStaticRoutes();
      const allRoutes = [...constantRoutes, ...authRoutes];
      const nestedRoutes = allRoutes.filter((r: any) => r.children?.length > 0);
      expect(nestedRoutes.length).toBeGreaterThan(0);
    });

    it('嵌套路由的 children 应该有正确的 path', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const { constantRoutes, authRoutes } = createStaticRoutes();
      const allRoutes = [...constantRoutes, ...authRoutes];
      allRoutes
        .filter((r: any) => r.children?.length > 0)
        .forEach((route: any) => {
          route.children.forEach((child: any) => {
            expect(child.path).toBeDefined();
            expect(child.name).toBeDefined();
          });
        });
    });

    it('多层嵌套路由（三级及以上）应该正确处理', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const { constantRoutes, authRoutes } = createStaticRoutes();
      const allRoutes = [...constantRoutes, ...authRoutes];
      const deepNested = allRoutes.filter((r: any) =>
        r.children?.some((c: any) => c.children?.length > 0)
      );
      expect(deepNested.length).toBeGreaterThan(0);
    });
  });

  describe('模块覆盖完整性', () => {
    it('应该覆盖 workflow 模块', async () => {
      const { createStaticRoutes, createDynamicRoutes } = await import('@/router/routes/index');
      const { constantRoutes: c1, authRoutes: a1 } = createStaticRoutes();
      const { constantRoutes: c2, authRoutes: a2 } = createDynamicRoutes();
      const allRoutes = [...c1, ...a1, ...c2, ...a2];
      const workflowRoutes = allRoutes.filter((r: any) =>
        String(r.name).startsWith('workflow')
      );
      expect(workflowRoutes.length).toBeGreaterThan(0);
    });

    it('应该覆盖 system 模块', async () => {
      const { createStaticRoutes, createDynamicRoutes } = await import('@/router/routes/index');
      const { constantRoutes: c1, authRoutes: a1 } = createStaticRoutes();
      const { constantRoutes: c2, authRoutes: a2 } = createDynamicRoutes();
      const allRoutes = [...c1, ...a1, ...c2, ...a2];
      const systemRoutes = allRoutes.filter((r: any) =>
        String(r.name).startsWith('system')
      );
      expect(systemRoutes.length).toBeGreaterThan(0);
    });

    it('应该覆盖 project 模块', async () => {
      const { createStaticRoutes, createDynamicRoutes } = await import('@/router/routes/index');
      const { constantRoutes: c1, authRoutes: a1 } = createStaticRoutes();
      const { constantRoutes: c2, authRoutes: a2 } = createDynamicRoutes();
      const allRoutes = [...c1, ...a1, ...c2, ...a2];
      const projectRoutes = allRoutes.filter((r: any) =>
        String(r.name).startsWith('project')
      );
      expect(projectRoutes.length).toBeGreaterThan(0);
    });

    it('应该覆盖 monitor 模块', async () => {
      const { createStaticRoutes, createDynamicRoutes } = await import('@/router/routes/index');
      const { constantRoutes: c1, authRoutes: a1 } = createStaticRoutes();
      const { constantRoutes: c2, authRoutes: a2 } = createDynamicRoutes();
      const allRoutes = [...c1, ...a1, ...c2, ...a2];
      const monitorRoutes = allRoutes.filter((r: any) =>
        String(r.name).startsWith('monitor')
      );
      expect(monitorRoutes.length).toBeGreaterThan(0);
    });

    it('应该覆盖 oa 模块', async () => {
      const { createStaticRoutes, createDynamicRoutes } = await import('@/router/routes/index');
      const { constantRoutes: c1, authRoutes: a1 } = createStaticRoutes();
      const { constantRoutes: c2, authRoutes: a2 } = createDynamicRoutes();
      const allRoutes = [...c1, ...a1, ...c2, ...a2];
      const oaRoutes = allRoutes.filter((r: any) =>
        String(r.name).startsWith('oa_')
      );
      expect(oaRoutes.length).toBeGreaterThan(0);
    });
  });

  describe('路由 name 唯一性', () => {
    it('createStaticRoutes 中所有路由 name 应该唯一', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const { constantRoutes, authRoutes } = createStaticRoutes();
      const allRoutes = [...constantRoutes, ...authRoutes];
      const names = allRoutes.map((r: any) => r.name);
      const uniqueNames = new Set(names);
      expect(uniqueNames.size).toBe(names.length);
    });

    it('createDynamicRoutes 中所有路由 name 应该唯一', async () => {
      const { createDynamicRoutes } = await import('@/router/routes/index');
      const { constantRoutes, authRoutes } = createDynamicRoutes();
      const allRoutes = [...constantRoutes, ...authRoutes];
      const names = allRoutes.map((r: any) => r.name);
      const uniqueNames = new Set(names);
      expect(uniqueNames.size).toBe(names.length);
    });
  });

  describe('路由 path 唯一性', () => {
    it('createStaticRoutes 中所有路由 path 应该唯一', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const { constantRoutes, authRoutes } = createStaticRoutes();
      const allRoutes = [...constantRoutes, ...authRoutes];
      const paths = allRoutes.map((r: any) => r.path);
      const uniquePaths = new Set(paths);
      expect(uniquePaths.size).toBe(paths.length);
    });
  });

  describe('order 属性', () => {
    it('有 order 属性的路由应该返回数字', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const { constantRoutes, authRoutes } = createStaticRoutes();
      const allRoutes = [...constantRoutes, ...authRoutes];
      allRoutes
        .filter((r: any) => r.meta?.order !== undefined)
        .forEach((route: any) => {
          expect(typeof route.meta.order).toBe('number');
        });
    });

    it('home 路由应该有正确的 order（使用 dynamicConstantRoutes 中的 home）', async () => {
      const { createDynamicRoutes } = await import('@/router/routes/index');
      const { constantRoutes } = createDynamicRoutes();
      const homeRoute = constantRoutes.find((r: any) => r.name === 'home');
      expect(homeRoute).toBeDefined();
      expect(homeRoute.meta.order).toBeDefined();
    });
  });

  describe('login 路由参数验证', () => {
    it('login 路由应该支持可选模块参数', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const { constantRoutes } = createStaticRoutes();
      const loginRoute = constantRoutes.find((r: any) => r.name === 'login');
      expect(loginRoute).toBeDefined();
      expect(loginRoute.path).toContain(':module');
      expect(loginRoute.path).toContain('pwd-login');
      expect(loginRoute.path).toContain('code-login');
      expect(loginRoute.path).toContain('register');
      expect(loginRoute.path).toContain('reset-pwd');
    });

    it('login 路由应该启用 props', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const { constantRoutes } = createStaticRoutes();
      const loginRoute = constantRoutes.find((r: any) => r.name === 'login');
      expect(loginRoute.props).toBe(true);
    });
  });

  describe('iframe-page 路由验证', () => {
    it('iframe-page 路由应该支持 URL 参数', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const { constantRoutes } = createStaticRoutes();
      const route = constantRoutes.find((r: any) => r.name === 'iframe-page');
      expect(route).toBeDefined();
      expect(route.path).toContain(':url');
    });

    it('iframe-page 路由应该启用 props', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const { constantRoutes } = createStaticRoutes();
      const route = constantRoutes.find((r: any) => r.name === 'iframe-page');
      expect(route.props).toBe(true);
    });
  });

  describe('路由 i18nKey 完整性', () => {
    it('所有路由应该有 i18nKey', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const { constantRoutes, authRoutes } = createStaticRoutes();
      const allRoutes = [...constantRoutes, ...authRoutes];
      allRoutes.forEach((route: any) => {
        expect(route.meta?.i18nKey).toBeDefined();
        expect(typeof route.meta.i18nKey).toBe('string');
      });
    });

    it('i18nKey 应该以 route. 开头', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const { constantRoutes, authRoutes } = createStaticRoutes();
      const allRoutes = [...constantRoutes, ...authRoutes];
      allRoutes.forEach((route: any) => {
        expect(route.meta.i18nKey.startsWith('route.')).toBe(true);
      });
    });
  });

  describe('redirect 自动处理', () => {
    it('有 children 的路由如果没有 redirect 应该自动添加', async () => {
      const { createStaticRoutes } = await import('@/router/routes/index');
      const { constantRoutes } = createStaticRoutes();
      constantRoutes
        .filter((r: any) => r.children?.length > 0 && !r.redirect)
        .forEach((route: any) => {
          expect(route.redirect).toBeDefined();
        });
    });
  });
});
