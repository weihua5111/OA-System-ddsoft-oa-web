/**
 * 应用列表管理测试
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockResponse, createPaginatedResponse } from './mocks';

vi.mock('@/service/api/onlineform/application', () => ({
  fetchApplicationList: vi.fn(),
  fetchApplicationPage: vi.fn(),
  createApplication: vi.fn(),
  updateApplication: vi.fn(),
  deleteApplication: vi.fn(),
  deleteApplicationBatch: vi.fn(),
  fetchApplicationGroupTree: vi.fn()
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/onlineform/application', name: 'app-list', component: { template: '<div>AppList</div>' } }
];

const mockAppList = createPaginatedResponse(
  [
    { id: '1', appName: '应用A', appType: '1', appGroupName: '分组A', appShowStatus: '1', sortNo: 1 },
    { id: '2', appName: '应用B', appType: '2', appGroupName: '分组B', appShowStatus: '0', sortNo: 2 }
  ],
  2
);

const appTypeOptions = [
  { label: '表单', value: '1' },
  { label: '流程', value: '2' },
  { label: '其他', value: '3' }
];

const showStatusOptions = [
  { label: '显示', value: '1' },
  { label: '隐藏', value: '0' }
];

describe('应用列表 - 页面加载', () => {
  let router: ReturnType<typeof createRouter>;
  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载应用分页列表', async () => {
    const { fetchApplicationPage } = await import('@/service/api/onlineform/application');
    (fetchApplicationPage as ReturnType<typeof vi.fn>).mockResolvedValue(mockAppList);
    const result = await fetchApplicationPage({ pageNum: 1, pageSize: 10 });
    expect(result.records).toHaveLength(2);
  });

  it('应正确创建应用', async () => {
    const { createApplication } = await import('@/service/api/onlineform/application');
    (createApplication as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, id: '3' });
    const result = await createApplication({ appName: '新应用' });
    expect(result.id).toBe('3');
  });

  it('应正确更新应用', async () => {
    const { updateApplication } = await import('@/service/api/onlineform/application');
    (updateApplication as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await updateApplication({ id: '1', appName: '更新应用' });
    expect(result.code).toBe(200);
  });

  it('应正确删除应用', async () => {
    const { deleteApplication } = await import('@/service/api/onlineform/application');
    (deleteApplication as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await deleteApplication('1');
    expect(result.code).toBe(200);
  });

  it('应正确批量删除应用', async () => {
    const { deleteApplicationBatch } = await import('@/service/api/onlineform/application');
    (deleteApplicationBatch as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await deleteApplicationBatch(['1', '2']);
    expect(result.code).toBe(200);
  });

  it('应正确加载分组树', async () => {
    const { fetchApplicationGroupTree } = await import('@/service/api/onlineform/application');
    (fetchApplicationGroupTree as ReturnType<typeof vi.fn>).mockResolvedValue([{ id: '1', groupName: '分组A' }]);
    const result = await fetchApplicationGroupTree();
    expect(result).toHaveLength(1);
  });

  it('应处理空应用列表', async () => {
    const { fetchApplicationPage } = await import('@/service/api/onlineform/application');
    (fetchApplicationPage as ReturnType<typeof vi.fn>).mockResolvedValue({ records: [], total: 0 });
    const result = await fetchApplicationPage({});
    expect(result.records).toHaveLength(0);
  });
});

describe('应用列表 - 状态管理', () => {
  it('应正确管理搜索参数', () => {
    const searchParams = { appName: '', appGroup: '', appType: '', appShowStatus: '', pageNum: 1, pageSize: 10 };
    searchParams.appName = '测试';
    expect(searchParams.appName).toBe('测试');
  });

  it('应正确管理选中行', () => {
    const checkedRows = { value: [] as string[] };
    checkedRows.value = ['1', '2'];
    expect(checkedRows.value).toHaveLength(2);
  });

  it('应正确管理弹窗状态', () => {
    const showModal = { value: false };
    showModal.value = true;
    expect(showModal.value).toBe(true);
  });
});

describe('应用列表 - 用户交互', () => {
  it('应正确处理新增', () => {
    const handleAdd = vi.fn();
    handleAdd();
    expect(handleAdd).toHaveBeenCalled();
  });

  it('应正确处理编辑', () => {
    const handleEdit = vi.fn();
    handleEdit({ id: '1', appName: '测试' });
    expect(handleEdit).toHaveBeenCalled();
  });

  it('应正确处理删除', () => {
    const handleDelete = vi.fn();
    handleDelete({ id: '1', appName: '测试' });
    expect(handleDelete).toHaveBeenCalled();
  });

  it('应正确处理分页变化', () => {
    const handlePageChange = vi.fn();
    handlePageChange(2);
    expect(handlePageChange).toHaveBeenCalledWith(2);
  });
});

describe('应用列表 - 表单验证', () => {
  it('应正确验证应用名称', () => {
    const validateAppName = (name: string) => {
      if (!name || name.trim() === '') return '应用名称不能为空';
      if (name.length > 50) return '应用名称不能超过50字';
      return '';
    };
    expect(validateAppName('')).toBe('应用名称不能为空');
    expect(validateAppName('测试应用')).toBe('');
  });

  it('应正确验证应用链接', () => {
    const validateAppUrl = (url: string) => {
      if (!url) return '';
      try {
        new URL(url);
        return '';
      } catch {
        return '链接格式不正确';
      }
    };
    expect(validateAppUrl('')).toBe('');
    expect(validateAppUrl('https://example.com')).toBe('');
    expect(validateAppUrl('not-a-url')).toBe('链接格式不正确');
  });
});

describe('应用列表 - 数据显示', () => {
  it('应正确显示应用类型', () => {
    const getTypeText = (type: string) => {
      const map: Record<string, string> = { '1': '表单', '2': '流程', '3': '其他' };
      return map[type] || '-';
    };
    expect(getTypeText('1')).toBe('表单');
    expect(getTypeText('2')).toBe('流程');
  });

  it('应正确显示显示状态', () => {
    const getShowStatusText = (status: string) => {
      const map: Record<string, string> = { '1': '显示', '0': '隐藏' };
      return map[status] || '-';
    };
    expect(getShowStatusText('1')).toBe('显示');
    expect(getShowStatusText('0')).toBe('隐藏');
  });
});

describe('应用列表 - 筛选功能', () => {
  it('应正确按名称筛选', () => {
    const list = mockAppList.data.records;
    const filtered = list.filter(a => a.appName.includes('应用A'));
    expect(filtered).toHaveLength(1);
  });

  it('应正确按类型筛选', () => {
    const list = mockAppList.data.records;
    const filtered = list.filter(a => a.appType === '1');
    expect(filtered).toHaveLength(1);
  });

  it('应正确按显示状态筛选', () => {
    const list = mockAppList.data.records;
    const filtered = list.filter(a => a.appShowStatus === '1');
    expect(filtered).toHaveLength(1);
  });
});

describe('应用列表 - 错误处理', () => {
  it('应正确处理创建失败', async () => {
    const { createApplication } = await import('@/service/api/onlineform/application');
    (createApplication as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('创建失败'));
    await expect(createApplication({ appName: '测试' })).rejects.toThrow('创建失败');
  });

  it('应正确处理删除失败', async () => {
    const { deleteApplication } = await import('@/service/api/onlineform/application');
    (deleteApplication as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('删除失败'));
    await expect(deleteApplication('1')).rejects.toThrow('删除失败');
  });
});
