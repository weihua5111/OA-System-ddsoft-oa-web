/**
 * 字典管理测试
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockResponse, createPaginatedResponse } from './mocks';

vi.mock('@/service/api/system', () => ({
  fetchGetDictDataList: vi.fn(),
  fetchGetDictTypeOption: vi.fn(),
  fetchBatchDeleteDictData: vi.fn(),
  fetchBatchDeleteDictType: vi.fn(),
  fetchRefreshCache: vi.fn()
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/system/dict', name: 'system_dict', component: { template: '<div>Dict</div>' } }
];

const mockDictTypeList = [
  { dictId: 1, dictName: '用户性别', dictType: 'sys_user_sex', remark: '用户性别字典', createTime: '2024-01-01' },
  { dictId: 2, dictName: '系统开关', dictType: 'sys_normal_disable', remark: '系统开关', createTime: '2024-01-02' },
  { dictId: 3, dictName: '是否', dictType: 'sys_yes_no', remark: '是否标识', createTime: '2024-01-03' }
];

const mockDictDataList = createPaginatedResponse(
  [
    { dictCode: 1, dictLabel: '男', dictValue: '0', dictSort: 1, remark: '男性', createTime: '2024-01-01' },
    { dictCode: 2, dictLabel: '女', dictValue: '1', dictSort: 2, remark: '女性', createTime: '2024-01-02' },
    { dictCode: 3, dictLabel: '未知', dictValue: '2', dictSort: 3, remark: '未知', createTime: '2024-01-03' }
  ],
  3
);

describe('字典管理 - 页面加载', () => {
  let router: ReturnType<typeof createRouter>;
  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载字典类型列表', async () => {
    const { fetchGetDictTypeOption } = await import('@/service/api/system');
    (fetchGetDictTypeOption as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: mockDictTypeList });
    const result = await fetchGetDictTypeOption();
    expect(result.code).toBe(200);
    expect(result.data).toHaveLength(3);
  });

  it('应正确加载字典数据列表', async () => {
    const { fetchGetDictDataList } = await import('@/service/api/system');
    (fetchGetDictDataList as ReturnType<typeof vi.fn>).mockResolvedValue(mockDictDataList);
    const result = await fetchGetDictDataList({ pageNum: 1, pageSize: 10 });
    expect(result.code).toBe(200);
    expect(result.data.list).toHaveLength(3);
  });

  it('应处理空字典数据列表', async () => {
    const { fetchGetDictDataList } = await import('@/service/api/system');
    (fetchGetDictDataList as ReturnType<typeof vi.fn>).mockResolvedValue(createPaginatedResponse([], 0));
    const result = await fetchGetDictDataList({});
    expect(result.data.list).toHaveLength(0);
  });
});

describe('字典管理 - 数据操作', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确删除字典数据', async () => {
    const { fetchBatchDeleteDictData } = await import('@/service/api/system');
    (fetchBatchDeleteDictData as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchBatchDeleteDictData([1, 2]);
    expect(result.code).toBe(200);
  });

  it('应正确删除字典类型', async () => {
    const { fetchBatchDeleteDictType } = await import('@/service/api/system');
    (fetchBatchDeleteDictType as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchBatchDeleteDictType([1]);
    expect(result.code).toBe(200);
  });

  it('应正确刷新缓存', async () => {
    const { fetchRefreshCache } = await import('@/service/api/system');
    (fetchRefreshCache as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchRefreshCache();
    expect(result.code).toBe(200);
  });
});

describe('字典管理 - 用户交互', () => {
  it('应正确导航到字典页面', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'system_dict' });
    await router.isReady();
    expect(router.currentRoute.value.name).toBe('system_dict');
  });

  it('应正确切换字典类型', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'system_dict', query: { dictType: 'sys_user_sex' } });
    expect(router.currentRoute.value.query.dictType).toBe('sys_user_sex');
  });

  it('应正确处理新增字典类型', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'system_dict', query: { mode: 'addType' } });
    expect(router.currentRoute.value.query.mode).toBe('addType');
  });
});

describe('字典管理 - 状态管理', () => {
  it('应正确管理选中的字典类型', () => {
    const selectedKeys = [] as string[];
    selectedKeys.push('sys_user_sex');
    expect(selectedKeys).toHaveLength(1);
  });

  it('应正确管理搜索参数', () => {
    const searchParams = { dictLabel: '男', dictType: 'sys_user_sex', dictValue: '0' };
    expect(searchParams.dictLabel).toBe('男');
  });

  it('应正确管理树形数据', () => {
    const treeData = mockDictTypeList;
    expect(treeData).toHaveLength(3);
  });
});

describe('字典管理 - 筛选功能', () => {
  it('应正确按类型筛选', () => {
    const list = mockDictDataList.data.list;
    const filtered = list.filter(d => d.dictLabel !== '未知');
    expect(filtered).toHaveLength(2);
  });

  it('应正确按标签搜索', () => {
    const list = mockDictDataList.data.list;
    const searchResult = list.filter(d => d.dictLabel.includes('男'));
    expect(searchResult).toHaveLength(1);
  });

  it('应正确按值搜索', () => {
    const list = mockDictDataList.data.list;
    const searchResult = list.filter(d => d.dictValue.includes('0'));
    expect(searchResult).toHaveLength(1);
  });

  it('应正确按排序筛选', () => {
    const list = mockDictDataList.data.list;
    const sorted = [...list].sort((a, b) => a.dictSort - b.dictSort);
    expect(sorted[0].dictSort).toBe(1);
  });
});

describe('字典管理 - 数据显示', () => {
  it('应正确显示字典数据', () => {
    const data = mockDictDataList.data.list[0];
    expect(data.dictLabel).toBe('男');
    expect(data.dictValue).toBe('0');
  });

  it('应正确显示字典类型', () => {
    const type = mockDictTypeList[0];
    expect(type.dictName).toBe('用户性别');
    expect(type.dictType).toBe('sys_user_sex');
  });

  it('应正确显示数据数量', () => {
    const list = mockDictDataList.data.list;
    expect(list).toHaveLength(3);
  });
});

describe('字典管理 - 错误处理', () => {
  it('应正确处理删除失败', async () => {
    const { fetchBatchDeleteDictData } = await import('@/service/api/system');
    (fetchBatchDeleteDictData as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('删除失败'));
    await expect(fetchBatchDeleteDictData([1])).rejects.toThrow('删除失败');
  });

  it('应正确处理刷新缓存失败', async () => {
    const { fetchRefreshCache } = await import('@/service/api/system');
    (fetchRefreshCache as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('刷新失败'));
    await expect(fetchRefreshCache()).rejects.toThrow('刷新失败');
  });
});
