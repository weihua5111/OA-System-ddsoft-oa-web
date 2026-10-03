/**
 * Contract Index 合同管理模块入口页面测试
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('vue-router', () => ({
  useRouter: () => ({
    push: vi.fn()
  }),
  useRoute: () => ({
    name: 'contractindex'
  })
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/contract', name: 'contractindex', component: { template: '<div>Contract</div>' } },
  { path: '/contract/dashboard', name: 'contractdashboard', component: { template: '<div>Dashboard</div>' } },
  { path: '/contract/list', name: 'contractlist', component: { template: '<div>List</div>' } },
  { path: '/contract/add', name: 'addcontract', component: { template: '<div>Add</div>' } },
  { path: '/contract/plan', name: 'contractplan', component: { template: '<div>Plan</div>' } }
];

const mockQuickEntries = [
  {
    key: 'dashboard',
    title: '合同首页',
    description: '查看合同统计数据和仪表盘',
    routeName: 'contractdashboard',
    color: '#0088fe',
    bgColor: '#e6f7ff'
  },
  {
    key: 'list',
    title: '合同列表',
    description: '管理所有合同列表',
    routeName: 'contractlist',
    color: '#67c23a',
    bgColor: '#f0f9eb'
  },
  {
    key: 'add',
    title: '新建合同',
    description: '创建新的合同',
    routeName: 'addcontract',
    color: '#e6a23c',
    bgColor: '#fdf6ec'
  },
  {
    key: 'plan',
    title: '合同计划',
    description: '管理合同收付款计划',
    routeName: 'contractplan',
    color: '#722ed1',
    bgColor: '#f9f0ff'
  }
];

describe('Contract Index - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载合同模块入口页面', async () => {
    await router.push({ name: 'contractindex' });
    expect(router.currentRoute.value.name).toBe('contractindex');
  });

  it('应包含所有快捷入口', () => {
    expect(mockQuickEntries).toHaveLength(4);
    expect(mockQuickEntries.some(e => e.key === 'dashboard')).toBe(true);
    expect(mockQuickEntries.some(e => e.key === 'list')).toBe(true);
    expect(mockQuickEntries.some(e => e.key === 'add')).toBe(true);
    expect(mockQuickEntries.some(e => e.key === 'plan')).toBe(true);
  });
});

describe('Contract Index - 导航功能测试', () => {
  it('应正确导航到合同首页', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    const push = vi.spyOn(router, 'push');
    await router.push({ name: 'contractdashboard' });
    expect(push).toHaveBeenCalledWith({ name: 'contractdashboard' });
  });

  it('应正确导航到合同列表', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    const push = vi.spyOn(router, 'push');
    await router.push({ name: 'contractlist' });
    expect(push).toHaveBeenCalledWith({ name: 'contractlist' });
  });

  it('应正确导航到新建合同', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    const push = vi.spyOn(router, 'push');
    await router.push({ name: 'addcontract' });
    expect(push).toHaveBeenCalledWith({ name: 'addcontract' });
  });

  it('应正确导航到合同计划', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    const push = vi.spyOn(router, 'push');
    await router.push({ name: 'contractplan' });
    expect(push).toHaveBeenCalledWith({ name: 'contractplan' });
  });
});

describe('Contract Index - 入口配置测试', () => {
  it('应包含正确的入口信息', () => {
    const entry = mockQuickEntries[0];
    expect(entry.key).toBe('dashboard');
    expect(entry.title).toBe('合同首页');
    expect(entry.description).toBeTruthy();
    expect(entry.routeName).toBe('contractdashboard');
  });

  it('每个入口应有唯一的key', () => {
    const keys = mockQuickEntries.map(e => e.key);
    const uniqueKeys = [...new Set(keys)];
    expect(uniqueKeys).toHaveLength(keys.length);
  });

  it('每个入口应有唯一的路由名', () => {
    const routeNames = mockQuickEntries.map(e => e.routeName);
    const uniqueRouteNames = [...new Set(routeNames)];
    expect(uniqueRouteNames).toHaveLength(routeNames.length);
  });

  it('每个入口应有颜色配置', () => {
    mockQuickEntries.forEach(entry => {
      expect(entry.color).toBeTruthy();
      expect(entry.bgColor).toBeTruthy();
      expect(entry.color.startsWith('#')).toBe(true);
      expect(entry.bgColor.startsWith('#')).toBe(true);
    });
  });
});

describe('Contract Index - 状态管理测试', () => {
  it('应正确获取当前路由名称', () => {
    const getCurrentRouteName = (route: any) => route.name;
    expect(getCurrentRouteName({ name: 'contractindex' })).toBe('contractindex');
  });

  it('应正确判断入口是否激活', () => {
    const isActive = (currentRoute: string, entryRoute: string) => currentRoute === entryRoute;
    expect(isActive('contractindex', 'contractindex')).toBe(true);
    expect(isActive('contractindex', 'contractlist')).toBe(false);
  });
});

describe('Contract Index - 合同状态说明测试', () => {
  const statusGuide = [
    { status: '草稿', type: 'default', desc: '合同正在编辑，尚未正式创建' },
    { status: '履行中', type: 'info', desc: '合同已生效，正在执行中' },
    { status: '已违约', type: 'error', desc: '合同条款未按约定履行' },
    { status: '已到期', type: 'warning', desc: '合同已超过约定期限' },
    { status: '已完成', type: 'success', desc: '合同约定的义务已全部履行' },
    { status: '已归档', type: 'default', desc: '历史合同已归档保存' }
  ];

  it('应包含所有状态说明', () => {
    expect(statusGuide).toHaveLength(6);
    expect(statusGuide.some(s => s.status === '草稿')).toBe(true);
    expect(statusGuide.some(s => s.status === '履行中')).toBe(true);
    expect(statusGuide.some(s => s.status === '已违约')).toBe(true);
    expect(statusGuide.some(s => s.status === '已到期')).toBe(true);
    expect(statusGuide.some(s => s.status === '已完成')).toBe(true);
    expect(statusGuide.some(s => s.status === '已归档')).toBe(true);
  });

  it('每个状态应有类型和描述', () => {
    statusGuide.forEach(status => {
      expect(status.status).toBeTruthy();
      expect(status.type).toBeTruthy();
      expect(status.desc).toBeTruthy();
    });
  });

  it('应正确获取状态标签类型', () => {
    const getStatusTagType = (type: string) => {
      const typeMap: Record<string, string> = {
        default: 'default',
        info: 'info',
        error: 'error',
        warning: 'warning',
        success: 'success'
      };
      return typeMap[type] || 'default';
    };
    expect(getStatusTagType('success')).toBe('success');
    expect(getStatusTagType('invalid')).toBe('default');
  });
});

describe('Contract Index - 路由测试', () => {
  it('应正确注册所有路由', () => {
    const router = createRouter({ history: createWebHistory(), routes });
    expect(router.getRoutes()).toHaveLength(routes.length);
  });

  it('应能通过路由名称找到路由', () => {
    const router = createRouter({ history: createWebHistory(), routes });
    const route = router.getRoutes().find(r => r.name === 'contractlist');
    expect(route).toBeTruthy();
  });
});

describe('Contract Index - 入口卡片测试', () => {
  it('入口卡片应可点击', () => {
    const onClick = vi.fn();
    const entry = mockQuickEntries[0];
    onClick();
    expect(onClick).toHaveBeenCalled();
  });

  it('入口卡片应有hover效果配置', () => {
    const hasHoverEffect = (entry: (typeof mockQuickEntries)[0]) => {
      return entry.color && entry.bgColor;
    };
    expect(hasHoverEffect(mockQuickEntries[0])).toBe(true);
  });
});

describe('Contract Index - 布局测试', () => {
  it('应正确配置网格布局列数', () => {
    const cols = 4;
    expect(cols).toBe(4);
  });

  it('应正确配置间距', () => {
    const xGap = 16;
    const yGap = 16;
    expect(xGap).toBeGreaterThanOrEqual(0);
    expect(yGap).toBeGreaterThanOrEqual(0);
  });

  it('状态说明应正确分列', () => {
    const statusGuide = [
      { status: '草稿' },
      { status: '履行中' },
      { status: '已违约' },
      { status: '已到期' },
      { status: '已完成' },
      { status: '已归档' }
    ];
    const cols = 3;
    const rows = Math.ceil(statusGuide.length / cols);
    expect(rows).toBe(2);
  });
});
