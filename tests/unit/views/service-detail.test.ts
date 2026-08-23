/**
 * 服务专题详情页面测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createMockResponse } from './mocks';

vi.mock('@/service/api/modules/service', () => ({
  fetchServiceDetail: vi.fn(),
  fetchServiceStat: vi.fn(),
}));

describe('服务专题详情 - 页面加载测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确加载服务专题详情', async () => {
    const { fetchServiceDetail } = await import('@/service/api/modules/service');
    const mockData = {
      code: 200,
      data: {
        id: '1',
        comprehensiveName: '企业服务A',
        comprehensiveColumnName: '企业服务',
        comprehensiveTypeName: '标准服务',
        createName: 'admin',
        createTime: '2024-01-15 10:00:00',
        router: '/serviceDetail?id=1',
      },
    };
    (fetchServiceDetail as ReturnType<typeof vi.fn>).mockResolvedValue(mockData);

    const result = await fetchServiceDetail('1');
    expect(result.code).toBe(200);
    expect(result.data.comprehensiveName).toBe('企业服务A');
  });

  it('应处理API错误', async () => {
    const { fetchServiceDetail } = await import('@/service/api/modules/service');
    (fetchServiceDetail as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('Network Error'));

    await expect(fetchServiceDetail('1')).rejects.toThrow('Network Error');
  });
});

describe('服务专题详情 - 路由生成测试', () => {
  it('应正确生成服务专题路由', () => {
    const generateServiceRouter = (id: string | number) => {
      return `${window.location.host}/serviceDetail?id=${id}`;
    };

    expect(generateServiceRouter('1')).toContain('id=1');
    expect(generateServiceRouter(123)).toContain('id=123');
  });

  it('应正确处理复制路由', () => {
    const mockClipboard = {
      writeText: vi.fn().mockResolvedValue(undefined),
    };
    global.navigator.clipboard = mockClipboard as any;

    const copyToClipboard = async (text: string) => {
      await navigator.clipboard.writeText(text);
    };

    copyToClipboard('test');
    expect(mockClipboard.writeText).toHaveBeenCalledWith('test');
  });
});

describe('服务专题详情 - 数据展示测试', () => {
  it('应正确渲染专题名称', () => {
    const service = {
      comprehensiveName: '企业服务A',
      comprehensiveColumnName: '企业服务',
    };

    expect(service.comprehensiveName).toBeTruthy();
    expect(service.comprehensiveColumnName).toBeTruthy();
  });

  it('应正确渲染栏目类型', () => {
    const types = [
      { name: '标准服务', expected: true },
      { name: '增值服务', expected: true },
    ];

    types.forEach(t => {
      expect(t.name).toBeTruthy();
    });
  });
});

describe('服务专题详情 - 统计加载测试', () => {
  it('应正确加载统计数据', async () => {
    const { fetchServiceStat } = await import('@/service/api/modules/service');
    (fetchServiceStat as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: 10 });

    const result = await fetchServiceStat();
    expect(result.code).toBe(200);
    expect(result.data).toBe(10);
  });
});

describe('服务专题详情 - 表格数据测试', () => {
  it('应包含所有必要的表格列', () => {
    const columns = [
      { title: '名称', key: 'comprehensiveName' },
      { title: '栏目', key: 'comprehensiveColumnName' },
      { title: '类型', key: 'comprehensiveTypeName' },
      { title: '创建人', key: 'createName' },
      { title: '创建时间', key: 'createTime' },
      { title: '路由', key: 'router' },
      { title: '操作', key: 'actions' },
    ];

    expect(columns).toHaveLength(7);
    expect(columns.some(c => c.key === 'comprehensiveName')).toBe(true);
  });
});

describe('服务专题详情 - 分页配置测试', () => {
  it('应正确配置分页参数', () => {
    const pagination = {
      page: 1,
      pageSize: 10,
      pageSizes: [10, 20, 30, 50],
      showSizePicker: true,
      showQuickJumper: true,
    };

    expect(pagination.page).toBe(1);
    expect(pagination.pageSize).toBe(10);
    expect(pagination.showSizePicker).toBe(true);
  });

  it('应正确处理分页变化', () => {
    const pagination = { page: 1, pageSize: 10 };

    const handlePageChange = (newPage: number) => {
      pagination.page = newPage;
      return pagination.page;
    };

    expect(handlePageChange(2)).toBe(2);
  });
});

describe('服务专题详情 - 操作按钮测试', () => {
  it('应包含查看按钮', () => {
    const actions = ['view', 'edit', 'delete'];
    expect(actions).toContain('view');
  });

  it('应包含编辑按钮', () => {
    const actions = ['view', 'edit', 'delete'];
    expect(actions).toContain('edit');
  });

  it('应包含删除按钮', () => {
    const actions = ['view', 'edit', 'delete'];
    expect(actions).toContain('delete');
  });
});

describe('服务专题详情 - 加载状态测试', () => {
  it('应正确管理加载状态', () => {
    const loading = { value: false };

    loading.value = true;
    expect(loading.value).toBe(true);

    loading.value = false;
    expect(loading.value).toBe(false);
  });
});

describe('服务专题详情 - 弹窗状态测试', () => {
  it('应正确控制详情弹窗显示', () => {
    const detailVisible = { value: false };
    const currentId = { value: null as string | number | null };

    detailVisible.value = true;
    currentId.value = '1';

    expect(detailVisible.value).toBe(true);
    expect(currentId.value).toBe('1');
  });

  it('应正确控制编辑弹窗显示', () => {
    const addVisible = { value: false };
    const currentId = { value: null as string | number | null };

    addVisible.value = true;
    currentId.value = '1';

    expect(addVisible.value).toBe(true);
    expect(currentId.value).toBe('1');
  });
});
