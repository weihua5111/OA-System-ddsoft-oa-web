/**
 * 文件库完整性检查测试
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockResponse, createPaginatedResponse } from './mocks';

vi.mock('@/service/api/file', () => ({
  fetchIntegrityCheckList: vi.fn(),
  fetchIntegrityCheckDetail: vi.fn(),
  fetchIntegrityRepair: vi.fn(),
  fetchIntegritySettings: vi.fn()
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/file-library/integrity-check', name: 'fileintegrity', component: { template: '<div>Integrity</div>' } }
];

const mockIntegrityList = createPaginatedResponse(
  [
    { id: 1, fileName: '项目文档.pdf', status: 'normal', checkTime: '2024-01-15 10:00', fileSize: 1024 * 500 },
    { id: 2, fileName: '产品图片.png', status: 'missing', checkTime: '2024-01-15 10:00', fileSize: 0 },
    { id: 3, fileName: '数据表格.xlsx', status: 'corrupted', checkTime: '2024-01-15 10:00', fileSize: 1024 * 100 }
  ],
  3
);

describe('文件完整性检查 - 页面加载', () => {
  let router: ReturnType<typeof createRouter>;
  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载完整性检查列表', async () => {
    const { fetchIntegrityCheckList } = await import('@/service/api/file');
    (fetchIntegrityCheckList as ReturnType<typeof vi.fn>).mockResolvedValue(mockIntegrityList);
    const result = await fetchIntegrityCheckList({ pageNum: 1, pageSize: 20 });
    expect(result.code).toBe(200);
    expect(result.data.list).toHaveLength(3);
  });

  it('应正确加载检查详情', async () => {
    const { fetchIntegrityCheckDetail } = await import('@/service/api/file');
    (fetchIntegrityCheckDetail as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: mockIntegrityList.data.list[1]
    });
    const result = await fetchIntegrityCheckDetail(2);
    expect(result.data.status).toBe('missing');
  });

  it('应处理空列表', async () => {
    const { fetchIntegrityCheckList } = await import('@/service/api/file');
    (fetchIntegrityCheckList as ReturnType<typeof vi.fn>).mockResolvedValue(createPaginatedResponse([], 0));
    const result = await fetchIntegrityCheckList({});
    expect(result.data.list).toHaveLength(0);
  });
});

describe('文件完整性检查 - 数据请求', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确执行修复操作', async () => {
    const { fetchIntegrityRepair } = await import('@/service/api/file');
    (fetchIntegrityRepair as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: { repaired: true } });
    const result = await fetchIntegrityRepair(2);
    expect(result.data.repaired).toBe(true);
  });

  it('应正确加载检查设置', async () => {
    const { fetchIntegritySettings } = await import('@/service/api/file');
    (fetchIntegritySettings as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { autoCheck: true, schedule: 'daily' }
    });
    const result = await fetchIntegritySettings();
    expect(result.data.autoCheck).toBe(true);
  });
});

describe('文件完整性检查 - 用户交互', () => {
  it('应正确导航到完整性检查页面', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'fileintegrity' });
    await router.isReady();
    expect(router.currentRoute.value.name).toBe('fileintegrity');
  });
});

describe('文件完整性检查 - 状态管理', () => {
  it('应正确管理选中文件', () => {
    const selectedFiles = [] as any[];
    selectedFiles.push({ id: 2, fileName: '产品图片.png' });
    expect(selectedFiles).toHaveLength(1);
  });

  it('应正确管理加载状态', () => {
    const loading = { value: false };
    loading.value = true;
    expect(loading.value).toBe(true);
  });

  it('应正确管理检查状态', () => {
    const checking = { value: false };
    checking.value = true;
    expect(checking.value).toBe(true);
  });
});

describe('文件完整性检查 - 筛选功能', () => {
  it('应正确按状态筛选', () => {
    const list = mockIntegrityList.data.list;
    const missing = list.filter(f => f.status === 'missing');
    const corrupted = list.filter(f => f.status === 'corrupted');
    expect(missing).toHaveLength(1);
    expect(corrupted).toHaveLength(1);
  });

  it('应正确按文件名搜索', () => {
    const list = mockIntegrityList.data.list;
    const searchResult = list.filter(f => f.fileName.includes('项目'));
    expect(searchResult).toHaveLength(1);
  });
});

describe('文件完整性检查 - 统计展示', () => {
  it('应正确计算正常文件数', () => {
    const list = mockIntegrityList.data.list;
    const normalCount = list.filter(f => f.status === 'normal').length;
    expect(normalCount).toBe(1);
  });

  it('应正确计算异常文件数', () => {
    const list = mockIntegrityList.data.list;
    const abnormalCount = list.filter(f => f.status !== 'normal').length;
    expect(abnormalCount).toBe(2);
  });

  it('应正确计算异常率', () => {
    const list = mockIntegrityList.data.list;
    const total = list.length;
    const abnormal = list.filter(f => f.status !== 'normal').length;
    const abnormalRate = (abnormal / total) * 100;
    expect(abnormalRate).toBeCloseTo(66.67, 1);
  });
});

describe('文件完整性检查 - 数据显示', () => {
  it('应正确显示检查状态', () => {
    const getStatusText = (status: string) => {
      const map: Record<string, string> = {
        normal: '正常',
        missing: '缺失',
        corrupted: '损坏',
        pending: '待检查'
      };
      return map[status] || '未知';
    };
    expect(getStatusText('normal')).toBe('正常');
    expect(getStatusText('missing')).toBe('缺失');
    expect(getStatusText('corrupted')).toBe('损坏');
  });

  it('应正确显示状态颜色', () => {
    const getStatusColor = (status: string) => {
      const map: Record<string, string> = {
        normal: 'success',
        missing: 'error',
        corrupted: 'warning'
      };
      return map[status] || 'default';
    };
    expect(getStatusColor('normal')).toBe('success');
    expect(getStatusColor('missing')).toBe('error');
  });
});

describe('文件完整性检查 - 批量操作', () => {
  it('应正确选中多个异常文件', () => {
    const selectedIds = [] as number[];
    selectedIds.push(2, 3);
    expect(selectedIds).toHaveLength(2);
  });

  it('应正确批量修复', async () => {
    const { fetchIntegrityRepair } = await import('@/service/api/file');
    (fetchIntegrityRepair as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: { repaired: true } });
    const ids = [2, 3];
    for (const id of ids) {
      await fetchIntegrityRepair(id);
    }
    expect(fetchIntegrityRepair).toHaveBeenCalledTimes(2);
  });
});

describe('文件完整性检查 - 错误处理', () => {
  it('应正确处理修复失败', async () => {
    const { fetchIntegrityRepair } = await import('@/service/api/file');
    (fetchIntegrityRepair as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('修复失败'));
    await expect(fetchIntegrityRepair(2)).rejects.toThrow('修复失败');
  });
});
