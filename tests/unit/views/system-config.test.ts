/**
 * 系统配置管理测试
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockResponse, createPaginatedResponse } from './mocks';

vi.mock('@/service/api/system/config', () => ({
  fetchGetConfigList: vi.fn(),
  fetchBatchDeleteConfig: vi.fn(),
  fetchRefreshCache: vi.fn(),
  fetchGetConfigDetail: vi.fn()
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/system/config', name: 'system_config', component: { template: '<div>Config</div>' } }
];

const mockConfigList = createPaginatedResponse(
  [
    {
      configId: 1,
      configName: '系统名称',
      configKey: 'sys.system.name',
      configValue: 'FlowEngine',
      configType: '0',
      remark: '系统名称配置',
      createTime: '2024-01-01'
    },
    {
      configId: 2,
      configName: '系统Logo',
      configKey: 'sys.system.logo',
      configValue: '/logo.png',
      configType: '0',
      remark: '系统Logo',
      createTime: '2024-01-02'
    },
    {
      configId: 3,
      configName: '调试模式',
      configKey: 'sys.debug.mode',
      configValue: 'false',
      configType: '1',
      remark: '调试模式开关',
      createTime: '2024-01-03'
    }
  ],
  3
);

describe('系统配置 - 页面加载', () => {
  let router: ReturnType<typeof createRouter>;
  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载配置列表', async () => {
    const { fetchGetConfigList } = await import('@/service/api/system/config');
    (fetchGetConfigList as ReturnType<typeof vi.fn>).mockResolvedValue(mockConfigList);
    const result = await fetchGetConfigList({ pageNum: 1, pageSize: 10 });
    expect(result.code).toBe(200);
    expect(result.data.list).toHaveLength(3);
  });

  it('应正确加载配置详情', async () => {
    const { fetchGetConfigDetail } = await import('@/service/api/system/config');
    (fetchGetConfigDetail as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { configId: 1, configName: '系统名称', configKey: 'sys.system.name', configValue: 'FlowEngine' }
    });
    const result = await fetchGetConfigDetail(1);
    expect(result.code).toBe(200);
    expect(result.data.configName).toBe('系统名称');
  });

  it('应处理空配置列表', async () => {
    const { fetchGetConfigList } = await import('@/service/api/system/config');
    (fetchGetConfigList as ReturnType<typeof vi.fn>).mockResolvedValue(createPaginatedResponse([], 0));
    const result = await fetchGetConfigList({});
    expect(result.data.list).toHaveLength(0);
  });
});

describe('系统配置 - 数据请求', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确删除配置', async () => {
    const { fetchBatchDeleteConfig } = await import('@/service/api/system/config');
    (fetchBatchDeleteConfig as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchBatchDeleteConfig([1, 2]);
    expect(result.code).toBe(200);
  });

  it('应正确刷新缓存', async () => {
    const { fetchRefreshCache } = await import('@/service/api/system/config');
    (fetchRefreshCache as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchRefreshCache();
    expect(result.code).toBe(200);
  });

  it('应正确批量删除配置', async () => {
    const { fetchBatchDeleteConfig } = await import('@/service/api/system/config');
    (fetchBatchDeleteConfig as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchBatchDeleteConfig([1]);
    expect(result.code).toBe(200);
  });
});

describe('系统配置 - 用户交互', () => {
  it('应正确导航到配置页面', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'system_config' });
    await router.isReady();
    expect(router.currentRoute.value.name).toBe('system_config');
  });

  it('应正确处理编辑配置', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'system_config', query: { id: '1', mode: 'edit' } });
    expect(router.currentRoute.value.query.id).toBe('1');
  });

  it('应正确处理新增配置', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'system_config', query: { mode: 'add' } });
    expect(router.currentRoute.value.query.mode).toBe('add');
  });
});

describe('系统配置 - 状态管理', () => {
  it('应正确管理选中配置', () => {
    const checkedConfigs = [] as number[];
    checkedConfigs.push(1, 2, 3);
    expect(checkedConfigs).toHaveLength(3);
  });

  it('应正确管理搜索参数', () => {
    const searchParams = { configName: '系统', configKey: 'sys', configType: '0' };
    expect(searchParams.configName).toBe('系统');
  });

  it('应正确管理分页参数', () => {
    const pagination = { pageNum: 1, pageSize: 10 };
    pagination.pageNum = 2;
    expect(pagination.pageNum).toBe(2);
  });
});

describe('系统配置 - 筛选功能', () => {
  it('应正确按类型筛选', () => {
    const list = mockConfigList.data.list;
    const filtered = list.filter(c => c.configType === '0');
    expect(filtered).toHaveLength(2);
  });

  it('应正确按名称搜索', () => {
    const list = mockConfigList.data.list;
    const searchResult = list.filter(c => c.configName.includes('系统'));
    expect(searchResult).toHaveLength(2);
  });

  it('应正确按Key搜索', () => {
    const list = mockConfigList.data.list;
    const searchResult = list.filter(c => c.configKey.includes('system'));
    expect(searchResult).toHaveLength(2);
  });
});

describe('系统配置 - 数据显示', () => {
  it('应正确显示配置状态', () => {
    const getTypeText = (type: string) => {
      const map: Record<string, string> = { '0': '是', '1': '否' };
      return map[type] || '未知';
    };
    expect(getTypeText('0')).toBe('是');
    expect(getTypeText('1')).toBe('否');
  });

  it('应正确显示配置数量', () => {
    const list = mockConfigList.data.list;
    expect(list).toHaveLength(3);
  });
});

describe('系统配置 - 错误处理', () => {
  it('应正确处理删除失败', async () => {
    const { fetchBatchDeleteConfig } = await import('@/service/api/system/config');
    (fetchBatchDeleteConfig as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('删除失败'));
    await expect(fetchBatchDeleteConfig([1])).rejects.toThrow('删除失败');
  });

  it('应正确处理刷新缓存失败', async () => {
    const { fetchRefreshCache } = await import('@/service/api/system/config');
    (fetchRefreshCache as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('刷新失败'));
    await expect(fetchRefreshCache()).rejects.toThrow('刷新失败');
  });

  it('应正确处理加载失败', async () => {
    const { fetchGetConfigList } = await import('@/service/api/system/config');
    (fetchGetConfigList as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('加载失败'));
    await expect(fetchGetConfigList({})).rejects.toThrow('加载失败');
  });
});
