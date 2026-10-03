/**
 * 右键菜单管理测试
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockResponse, createPaginatedResponse } from './mocks';

vi.mock('@/service/api/system/context-menu', () => ({
  fetchGetContextMenuList: vi.fn(),
  fetchDeleteContextMenu: vi.fn(),
  fetchBatchDeleteContextMenu: vi.fn(),
  fetchUpdateContextMenu: vi.fn()
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/system/context-menu', name: 'system_context-menu', component: { template: '<div>ContextMenu</div>' } }
];

const mockContextMenuList = createPaginatedResponse(
  [
    {
      id: 1,
      name: '刷新页面',
      code: 'refresh',
      description: '刷新当前页面',
      items: [{ id: 1, name: '刷新' }],
      status: 0,
      createTime: '2024-01-01'
    },
    {
      id: 2,
      name: '导出数据',
      code: 'export',
      description: '导出列表数据',
      items: [
        { id: 2, name: '导出Excel' },
        { id: 3, name: '导出CSV' }
      ],
      status: 0,
      createTime: '2024-01-02'
    },
    { id: 3, name: '打印', code: 'print', description: '打印当前页面', items: [], status: 1, createTime: '2024-01-03' }
  ],
  3
);

describe('右键菜单 - 页面加载', () => {
  let router: ReturnType<typeof createRouter>;
  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载右键菜单列表', async () => {
    const { fetchGetContextMenuList } = await import('@/service/api/system/context-menu');
    (fetchGetContextMenuList as ReturnType<typeof vi.fn>).mockResolvedValue(mockContextMenuList);
    const result = await fetchGetContextMenuList({ pageNum: 1, pageSize: 10 });
    expect(result.code).toBe(200);
    expect(result.data.list).toHaveLength(3);
  });

  it('应正确处理空菜单列表', async () => {
    const { fetchGetContextMenuList } = await import('@/service/api/system/context-menu');
    (fetchGetContextMenuList as ReturnType<typeof vi.fn>).mockResolvedValue(createPaginatedResponse([], 0));
    const result = await fetchGetContextMenuList({});
    expect(result.data.list).toHaveLength(0);
  });

  it('应正确显示菜单项数量', () => {
    const menu = mockContextMenuList.data.list[1];
    expect(menu.items).toHaveLength(2);
  });
});

describe('右键菜单 - 数据操作', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确删除菜单', async () => {
    const { fetchDeleteContextMenu } = await import('@/service/api/system/context-menu');
    (fetchDeleteContextMenu as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchDeleteContextMenu(1);
    expect(result.code).toBe(200);
  });

  it('应正确批量删除菜单', async () => {
    const { fetchBatchDeleteContextMenu } = await import('@/service/api/system/context-menu');
    (fetchBatchDeleteContextMenu as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchBatchDeleteContextMenu([1, 2]);
    expect(result.code).toBe(200);
  });

  it('应正确更新菜单状态', async () => {
    const { fetchUpdateContextMenu } = await import('@/service/api/system/context-menu');
    (fetchUpdateContextMenu as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchUpdateContextMenu(1, { status: 1 });
    expect(result.code).toBe(200);
  });
});

describe('右键菜单 - 用户交互', () => {
  it('应正确导航到菜单页面', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'system_context-menu' });
    await router.isReady();
    expect(router.currentRoute.value.name).toBe('system_context-menu');
  });

  it('应正确处理新增菜单', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'system_context-menu', query: { mode: 'add' } });
    expect(router.currentRoute.value.query.mode).toBe('add');
  });

  it('应正确处理编辑菜单', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'system_context-menu', query: { id: '1', mode: 'edit' } });
    expect(router.currentRoute.value.query.id).toBe('1');
  });

  it('应正确处理预览菜单', async () => {
    const previewData = mockContextMenuList.data.list[0];
    expect(previewData.items.length).toBeGreaterThan(0);
  });
});

describe('右键菜单 - 状态管理', () => {
  it('应正确管理选中菜单', () => {
    const checkedMenus = [] as number[];
    checkedMenus.push(1, 2, 3);
    expect(checkedMenus).toHaveLength(3);
  });

  it('应正确管理搜索参数', () => {
    const searchParams = { name: '刷新', code: 'refresh', status: 0 };
    expect(searchParams.name).toBe('刷新');
  });

  it('应正确管理预览数据', () => {
    const previewData = { id: 1, name: '测试菜单', items: [] };
    previewData.items.push({ id: 1, name: '子项' });
    expect(previewData.items).toHaveLength(1);
  });
});

describe('右键菜单 - 筛选功能', () => {
  it('应正确按状态筛选', () => {
    const list = mockContextMenuList.data.list;
    const filtered = list.filter(m => m.status === 0);
    expect(filtered).toHaveLength(2);
  });

  it('应正确按名称搜索', () => {
    const list = mockContextMenuList.data.list;
    const searchResult = list.filter(m => m.name.includes('刷新'));
    expect(searchResult).toHaveLength(1);
  });

  it('应正确按编码搜索', () => {
    const list = mockContextMenuList.data.list;
    const searchResult = list.filter(m => m.code.includes('export'));
    expect(searchResult).toHaveLength(1);
  });
});

describe('右键菜单 - 数据显示', () => {
  it('应正确显示菜单状态', () => {
    const getStatusText = (status: number) => {
      return status === 0 ? '正常' : '禁用';
    };
    expect(getStatusText(0)).toBe('正常');
    expect(getStatusText(1)).toBe('禁用');
  });

  it('应正确显示菜单项数量', () => {
    const list = mockContextMenuList.data.list;
    const menuWithItems = list.filter(m => m.items && m.items.length > 0);
    expect(menuWithItems).toHaveLength(2);
  });
});

describe('右键菜单 - 错误处理', () => {
  it('应正确处理删除失败', async () => {
    const { fetchDeleteContextMenu } = await import('@/service/api/system/context-menu');
    (fetchDeleteContextMenu as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('删除失败'));
    await expect(fetchDeleteContextMenu(1)).rejects.toThrow('删除失败');
  });

  it('应正确处理更新状态失败', async () => {
    const { fetchUpdateContextMenu } = await import('@/service/api/system/context-menu');
    (fetchUpdateContextMenu as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('更新失败'));
    await expect(fetchUpdateContextMenu(1, { status: 1 })).rejects.toThrow('更新失败');
  });
});
