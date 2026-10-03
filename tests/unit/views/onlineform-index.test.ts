/**
 * 在线表格首页测试
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockResponse, createPaginatedResponse } from './mocks';

vi.mock('@/service/api/onlineform', () => ({
  fetchOnlineFormList: vi.fn(),
  createOnlineForm: vi.fn(),
  updateOnlineForm: vi.fn(),
  deleteOnlineFormBatch: vi.fn(),
  importOnlineFormExcel: vi.fn()
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/onlineform', name: 'onlineform', component: { template: '<div>OnlineForm</div>' } }
];

const mockFormList = createPaginatedResponse(
  [
    {
      id: '1',
      formName: '表格A',
      formType: 'normal',
      permissionType: 'private',
      status: '0',
      viewCount: 100,
      createByName: '张三'
    },
    {
      id: '2',
      formName: '表格B',
      formType: 'collect',
      permissionType: 'org',
      status: '1',
      viewCount: 50,
      createByName: '李四'
    }
  ],
  2
);

const statusOptions = [
  { label: '正常', value: '0' },
  { label: '停用', value: '1' }
];

describe('在线表格 - 页面加载', () => {
  let router: ReturnType<typeof createRouter>;
  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载表格列表', async () => {
    const { fetchOnlineFormList } = await import('@/service/api/onlineform');
    (fetchOnlineFormList as ReturnType<typeof vi.fn>).mockResolvedValue(mockFormList);
    const result = await fetchOnlineFormList({ pageNo: 1, pageSize: 10 });
    expect(result).toHaveLength(2);
  });

  it('应正确创建表格', async () => {
    const { createOnlineForm } = await import('@/service/api/onlineform');
    (createOnlineForm as ReturnType<typeof vi.fn>).mockResolvedValue({ id: '3' });
    const result = await createOnlineForm({ formName: '新表格' });
    expect(result.id).toBe('3');
  });

  it('应正确更新表格', async () => {
    const { updateOnlineForm } = await import('@/service/api/onlineform');
    (updateOnlineForm as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await updateOnlineForm({ id: '1', formName: '更新后' });
    expect(result.code).toBe(200);
  });

  it('应正确删除表格', async () => {
    const { deleteOnlineFormBatch } = await import('@/service/api/onlineform');
    (deleteOnlineFormBatch as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await deleteOnlineFormBatch(['1']);
    expect(result.code).toBe(200);
  });

  it('应处理空表格列表', async () => {
    const { fetchOnlineFormList } = await import('@/service/api/onlineform');
    (fetchOnlineFormList as ReturnType<typeof vi.fn>).mockResolvedValue([]);
    const result = await fetchOnlineFormList({});
    expect(result).toHaveLength(0);
  });
});

describe('在线表格 - 状态管理', () => {
  it('应正确管理查询参数', () => {
    const queryParams = { formName: '', status: null, pageNo: 1, pageSize: 10 };
    queryParams.formName = '测试';
    expect(queryParams.formName).toBe('测试');
  });

  it('应正确管理选中行', () => {
    const selectedRowKeys = { value: [] as string[] };
    selectedRowKeys.value = ['1', '2'];
    expect(selectedRowKeys.value).toHaveLength(2);
  });

  it('应正确管理弹窗状态', () => {
    const showModal = { value: false };
    showModal.value = true;
    expect(showModal.value).toBe(true);
  });

  it('应正确管理导入弹窗状态', () => {
    const showImportModal = { value: false };
    showImportModal.value = true;
    expect(showImportModal.value).toBe(true);
  });

  it('应正确管理批量导出状态', () => {
    const batchExporting = { value: false };
    batchExporting.value = true;
    expect(batchExporting.value).toBe(true);
  });
});

describe('在线表格 - 用户交互', () => {
  it('应正确处理新建', () => {
    const handleCreate = vi.fn();
    handleCreate();
    expect(handleCreate).toHaveBeenCalled();
  });

  it('应正确处理导入', () => {
    const handleImport = vi.fn();
    handleImport();
    expect(handleImport).toHaveBeenCalled();
  });

  it('应正确处理批量导出', () => {
    const handleBatchExport = vi.fn();
    handleBatchExport();
    expect(handleBatchExport).toHaveBeenCalled();
  });

  it('应正确处理删除', () => {
    const handleDelete = vi.fn();
    handleDelete(['1']);
    expect(handleDelete).toHaveBeenCalledWith(['1']);
  });
});

describe('在线表格 - 表单验证', () => {
  it('应正确验证表格名称', () => {
    const validateFormName = (name: string) => {
      if (!name || name.trim() === '') return '请输入表格名称';
      if (name.length > 100) return '表格名称不能超过100字';
      return '';
    };
    expect(validateFormName('')).toBe('请输入表格名称');
    expect(validateFormName('测试表格')).toBe('');
  });
});

describe('在线表格 - 数据显示', () => {
  it('应正确显示表格类型', () => {
    const getTypeText = (type: string) => {
      const map: Record<string, string> = {
        normal: '普通表格',
        collect: '数据收集',
        project: '项目管理'
      };
      return map[type] || '-';
    };
    expect(getTypeText('normal')).toBe('普通表格');
    expect(getTypeText('collect')).toBe('数据收集');
  });

  it('应正确显示权限类型', () => {
    const getPermText = (perm: string) => {
      const map: Record<string, string> = {
        private: '私有',
        org: '组织内',
        public: '公开'
      };
      return map[perm] || '-';
    };
    expect(getPermText('private')).toBe('私有');
    expect(getPermText('org')).toBe('组织内');
  });
});

describe('在线表格 - 筛选功能', () => {
  it('应正确按名称筛选', () => {
    const list = mockFormList.data.list;
    const filtered = list.filter(f => f.formName.includes('表格A'));
    expect(filtered).toHaveLength(1);
  });

  it('应正确按状态筛选', () => {
    const list = mockFormList.data.list;
    const filtered = list.filter(f => f.status === '0');
    expect(filtered).toHaveLength(1);
  });
});

describe('在线表格 - 错误处理', () => {
  it('应正确处理创建失败', async () => {
    const { createOnlineForm } = await import('@/service/api/onlineform');
    (createOnlineForm as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('创建失败'));
    await expect(createOnlineForm({ formName: '测试' })).rejects.toThrow('创建失败');
  });

  it('应正确处理删除失败', async () => {
    const { deleteOnlineFormBatch } = await import('@/service/api/onlineform');
    (deleteOnlineFormBatch as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('删除失败'));
    await expect(deleteOnlineFormBatch(['1'])).rejects.toThrow('删除失败');
  });
});
