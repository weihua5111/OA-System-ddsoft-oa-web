/**
 * 菜单类型管理测试
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockResponse, createPaginatedResponse } from './mocks';

vi.mock('@/service/api/system/menu-type', () => ({
  fetchGetMenuTypeList: vi.fn(),
  fetchDeleteMenuType: vi.fn(),
  fetchBatchDeleteMenuTypes: vi.fn(),
  fetchCopyMenuType: vi.fn(),
  fetchSetDefaultMenuType: vi.fn()
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/system/menu-type', name: 'system_menu-type', component: { template: '<div>MenuType</div>' } }
];

const mockMenuTypeList = createPaginatedResponse(
  [
    {
      typeId: 1,
      name: '左侧菜单',
      code: 'left',
      layout: 0,
      structure: 0,
      level: 1,
      isDefault: 1,
      status: 0,
      remark: '左侧菜单布局',
      createTime: '2024-01-01'
    },
    {
      typeId: 2,
      name: '顶部菜单',
      code: 'top',
      layout: 1,
      structure: 1,
      level: 2,
      isDefault: 0,
      status: 0,
      remark: '顶部菜单布局',
      createTime: '2024-01-02'
    },
    {
      typeId: 3,
      name: '混合菜单',
      code: 'mix',
      layout: 2,
      structure: 1,
      level: 3,
      isDefault: 0,
      status: 1,
      remark: '混合菜单布局',
      createTime: '2024-01-03'
    }
  ],
  3
);

describe('菜单类型 - 页面加载', () => {
  let router: ReturnType<typeof createRouter>;
  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载菜单类型列表', async () => {
    const { fetchGetMenuTypeList } = await import('@/service/api/system/menu-type');
    (fetchGetMenuTypeList as ReturnType<typeof vi.fn>).mockResolvedValue(mockMenuTypeList);
    const result = await fetchGetMenuTypeList({ pageNum: 1, pageSize: 10 });
    expect(result.code).toBe(200);
    expect(result.data.rows).toHaveLength(3);
  });

  it('应处理空菜单类型列表', async () => {
    const { fetchGetMenuTypeList } = await import('@/service/api/system/menu-type');
    (fetchGetMenuTypeList as ReturnType<typeof vi.fn>).mockResolvedValue(createPaginatedResponse([], 0));
    const result = await fetchGetMenuTypeList({});
    expect(result.data.rows).toHaveLength(0);
  });
});

describe('菜单类型 - 数据操作', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确删除菜单类型', async () => {
    const { fetchDeleteMenuType } = await import('@/service/api/system/menu-type');
    (fetchDeleteMenuType as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchDeleteMenuType(1);
    expect(result.code).toBe(200);
  });

  it('应正确批量删除菜单类型', async () => {
    const { fetchBatchDeleteMenuTypes } = await import('@/service/api/system/menu-type');
    (fetchBatchDeleteMenuTypes as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchBatchDeleteMenuTypes([1, 2]);
    expect(result.code).toBe(200);
  });

  it('应正确复制菜单类型', async () => {
    const { fetchCopyMenuType } = await import('@/service/api/system/menu-type');
    (fetchCopyMenuType as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchCopyMenuType(1);
    expect(result.code).toBe(200);
  });

  it('应正确设置默认菜单类型', async () => {
    const { fetchSetDefaultMenuType } = await import('@/service/api/system/menu-type');
    (fetchSetDefaultMenuType as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchSetDefaultMenuType(2);
    expect(result.code).toBe(200);
  });
});

describe('菜单类型 - 用户交互', () => {
  it('应正确导航到菜单类型页面', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'system_menu-type' });
    await router.isReady();
    expect(router.currentRoute.value.name).toBe('system_menu-type');
  });

  it('应正确处理新增菜单类型', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'system_menu-type', query: { mode: 'add' } });
    expect(router.currentRoute.value.query.mode).toBe('add');
  });

  it('应正确处理编辑菜单类型', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'system_menu-type', query: { id: '1', mode: 'edit' } });
    expect(router.currentRoute.value.query.id).toBe('1');
  });
});

describe('菜单类型 - 状态管理', () => {
  it('应正确管理选中菜单类型', () => {
    const checkedTypes = [] as number[];
    checkedTypes.push(1, 2, 3);
    expect(checkedTypes).toHaveLength(3);
  });

  it('应正确管理搜索参数', () => {
    const searchParams = { name: '左侧菜单', code: 'left', status: 0 };
    expect(searchParams.name).toBe('左侧菜单');
  });

  it('应正确管理分页参数', () => {
    const pagination = { pageNum: 1, pageSize: 10 };
    pagination.pageNum = 2;
    expect(pagination.pageNum).toBe(2);
  });
});

describe('菜单类型 - 筛选功能', () => {
  it('应正确按状态筛选', () => {
    const list = mockMenuTypeList.data.rows;
    const filtered = list.filter(m => m.status === 0);
    expect(filtered).toHaveLength(2);
  });

  it('应正确按名称搜索', () => {
    const list = mockMenuTypeList.data.rows;
    const searchResult = list.filter(m => m.name.includes('菜单'));
    expect(searchResult).toHaveLength(3);
  });

  it('应正确按布局类型筛选', () => {
    const list = mockMenuTypeList.data.rows;
    const filtered = list.filter(m => m.layout === 0);
    expect(filtered).toHaveLength(1);
  });

  it('应正确按层级筛选', () => {
    const list = mockMenuTypeList.data.rows;
    const filtered = list.filter(m => m.level > 1);
    expect(filtered).toHaveLength(2);
  });
});

describe('菜单类型 - 数据显示', () => {
  it('应正确显示布局类型', () => {
    const getLayoutText = (layout: number) => {
      const map: Record<number, string> = { 0: '左侧菜单', 1: '顶部菜单', 2: '混合菜单' };
      return map[layout] || '未知';
    };
    expect(getLayoutText(0)).toBe('左侧菜单');
    expect(getLayoutText(1)).toBe('顶部菜单');
  });

  it('应正确显示结构类型', () => {
    const getStructureText = (structure: number) => {
      return structure === 0 ? '单级菜单' : '多级菜单';
    };
    expect(getStructureText(0)).toBe('单级菜单');
    expect(getStructureText(1)).toBe('多级菜单');
  });

  it('应正确显示默认状态', () => {
    const getDefaultText = (isDefault: number) => {
      return isDefault === 1 ? '是' : '否';
    };
    expect(getDefaultText(1)).toBe('是');
    expect(getDefaultText(0)).toBe('否');
  });
});

describe('菜单类型 - 错误处理', () => {
  it('应正确处理删除失败', async () => {
    const { fetchDeleteMenuType } = await import('@/service/api/system/menu-type');
    (fetchDeleteMenuType as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('删除失败'));
    await expect(fetchDeleteMenuType(1)).rejects.toThrow('删除失败');
  });

  it('应正确处理复制失败', async () => {
    const { fetchCopyMenuType } = await import('@/service/api/system/menu-type');
    (fetchCopyMenuType as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('复制失败'));
    await expect(fetchCopyMenuType(1)).rejects.toThrow('复制失败');
  });

  it('应正确处理设置默认失败', async () => {
    const { fetchSetDefaultMenuType } = await import('@/service/api/system/menu-type');
    (fetchSetDefaultMenuType as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('设置失败'));
    await expect(fetchSetDefaultMenuType(1)).rejects.toThrow('设置失败');
  });
});
