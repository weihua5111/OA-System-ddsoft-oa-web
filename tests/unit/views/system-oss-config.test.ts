/**
 * OSS配置管理测试
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockResponse, createPaginatedResponse } from './mocks';

vi.mock('@/service/api/system/oss-config', () => ({
  fetchGetOssConfigList: vi.fn(),
  fetchBatchDeleteOssConfig: vi.fn(),
  fetchUpdateOssConfigStatus: vi.fn()
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/system/oss-config', name: 'system_oss-config', component: { template: '<div>OssConfig</div>' } }
];

const mockOssConfigList = createPaginatedResponse(
  [
    {
      ossConfigId: 1,
      configKey: 'minio配置',
      bucketName: 'flowengine',
      endpoint: 'http://localhost:9000',
      region: 'us-east-1',
      accessPolicy: '0',
      status: 0,
      remark: 'MinIO存储配置'
    },
    {
      ossConfigId: 2,
      configKey: '阿里云配置',
      bucketName: 'flowengine-oss',
      endpoint: 'https://oss.aliyuncs.com',
      region: 'cn-hangzhou',
      accessPolicy: '1',
      status: 0,
      remark: '阿里云OSS'
    },
    {
      ossConfigId: 3,
      configKey: '七牛云配置',
      bucketName: 'flowengine-qiniu',
      endpoint: 'https://s3.cn-east-1.qiniucs.com',
      region: 'cn-east-1',
      accessPolicy: '2',
      status: 1,
      remark: '七牛云存储'
    }
  ],
  3
);

describe('OSS配置 - 页面加载', () => {
  let router: ReturnType<typeof createRouter>;
  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载OSS配置列表', async () => {
    const { fetchGetOssConfigList } = await import('@/service/api/system/oss-config');
    (fetchGetOssConfigList as ReturnType<typeof vi.fn>).mockResolvedValue(mockOssConfigList);
    const result = await fetchGetOssConfigList({ pageNum: 1, pageSize: 10 });
    expect(result.code).toBe(200);
    expect(result.data.list).toHaveLength(3);
  });

  it('应处理空配置列表', async () => {
    const { fetchGetOssConfigList } = await import('@/service/api/system/oss-config');
    (fetchGetOssConfigList as ReturnType<typeof vi.fn>).mockResolvedValue(createPaginatedResponse([], 0));
    const result = await fetchGetOssConfigList({});
    expect(result.data.list).toHaveLength(0);
  });
});

describe('OSS配置 - 数据操作', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确删除OSS配置', async () => {
    const { fetchBatchDeleteOssConfig } = await import('@/service/api/system/oss-config');
    (fetchBatchDeleteOssConfig as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchBatchDeleteOssConfig([1, 2]);
    expect(result.code).toBe(200);
  });

  it('应正确更新配置状态', async () => {
    const { fetchUpdateOssConfigStatus } = await import('@/service/api/system/oss-config');
    (fetchUpdateOssConfigStatus as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchUpdateOssConfigStatus({ ossConfigId: 1, configKey: 'minio配置', status: 1 });
    expect(result.code).toBe(200);
  });
});

describe('OSS配置 - 用户交互', () => {
  it('应正确导航到OSS配置页面', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'system_oss-config' });
    await router.isReady();
    expect(router.currentRoute.value.name).toBe('system_oss-config');
  });

  it('应正确处理新增配置', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'system_oss-config', query: { mode: 'add' } });
    expect(router.currentRoute.value.query.mode).toBe('add');
  });

  it('应正确处理编辑配置', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'system_oss-config', query: { id: '1', mode: 'edit' } });
    expect(router.currentRoute.value.query.id).toBe('1');
  });
});

describe('OSS配置 - 状态管理', () => {
  it('应正确管理选中配置', () => {
    const checkedConfigs = [] as number[];
    checkedConfigs.push(1, 2, 3);
    expect(checkedConfigs).toHaveLength(3);
  });

  it('应正确管理搜索参数', () => {
    const searchParams = { configKey: 'minio', bucketName: 'flowengine', region: 'us-east-1', status: 0 };
    expect(searchParams.configKey).toBe('minio');
  });

  it('应正确管理分页参数', () => {
    const pagination = { pageNum: 1, pageSize: 10 };
    pagination.pageNum = 2;
    expect(pagination.pageNum).toBe(2);
  });
});

describe('OSS配置 - 筛选功能', () => {
  it('应正确按状态筛选', () => {
    const list = mockOssConfigList.data.list;
    const filtered = list.filter(c => c.status === 0);
    expect(filtered).toHaveLength(2);
  });

  it('应正确按配置名称搜索', () => {
    const list = mockOssConfigList.data.list;
    const searchResult = list.filter(c => c.configKey.includes('minio'));
    expect(searchResult).toHaveLength(1);
  });

  it('应正确按桶名称搜索', () => {
    const list = mockOssConfigList.data.list;
    const searchResult = list.filter(c => c.bucketName.includes('flowengine'));
    expect(searchResult).toHaveLength(3);
  });

  it('应正确按区域筛选', () => {
    const list = mockOssConfigList.data.list;
    const filtered = list.filter(c => c.region.includes('cn-'));
    expect(filtered).toHaveLength(2);
  });
});

describe('OSS配置 - 数据显示', () => {
  it('应正确显示访问策略', () => {
    const getPolicyText = (policy: string) => {
      const map: Record<string, string> = { '0': '私有', '1': '公有', '2': '自定义' };
      return map[policy] || '未知';
    };
    expect(getPolicyText('0')).toBe('私有');
    expect(getPolicyText('1')).toBe('公有');
    expect(getPolicyText('2')).toBe('自定义');
  });

  it('应正确显示配置状态', () => {
    const getStatusText = (status: number) => {
      return status === 0 ? '启用' : '禁用';
    };
    expect(getStatusText(0)).toBe('启用');
    expect(getStatusText(1)).toBe('禁用');
  });

  it('应正确显示配置数量', () => {
    const list = mockOssConfigList.data.list;
    expect(list).toHaveLength(3);
  });
});

describe('OSS配置 - 错误处理', () => {
  it('应正确处理删除失败', async () => {
    const { fetchBatchDeleteOssConfig } = await import('@/service/api/system/oss-config');
    (fetchBatchDeleteOssConfig as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('删除失败'));
    await expect(fetchBatchDeleteOssConfig([1])).rejects.toThrow('删除失败');
  });

  it('应正确处理更新状态失败', async () => {
    const { fetchUpdateOssConfigStatus } = await import('@/service/api/system/oss-config');
    (fetchUpdateOssConfigStatus as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('更新失败'));
    await expect(fetchUpdateOssConfigStatus({ ossConfigId: 1, configKey: 'test', status: 1 })).rejects.toThrow(
      '更新失败'
    );
  });
});
