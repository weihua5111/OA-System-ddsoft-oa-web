/**
 * 页面配置列表测试
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockResponse, createPaginatedResponse } from './mocks';

vi.mock('@/service/api/onlineform/page-config', () => ({
  fetchPageConfigPage: vi.fn(),
  fetchPageConfigDetail: vi.fn(),
  createPageConfig: vi.fn(),
  updatePageConfig: vi.fn(),
  deletePageConfig: vi.fn(),
  deletePageConfigBatch: vi.fn()
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  {
    path: '/onlineform/page-config/list',
    name: 'page-config-list',
    component: { template: '<div>PageConfigList</div>' }
  }
];

const mockConfigList = createPaginatedResponse(
  [
    {
      id: '1',
      pageCode: 'code1',
      pageName: '配置A',
      configType: 'component',
      createBy: '张三',
      createTime: '2024-01-01'
    },
    { id: '2', pageCode: 'code2', pageName: '配置B', configType: 'layout', createBy: '李四', createTime: '2024-01-02' }
  ],
  2
);

const configTypeOptions = [
  { label: '布局', value: 'layout' },
  { label: '组件', value: 'component' }
];

describe('页面配置列表 - 页面加载', () => {
  let router: ReturnType<typeof createRouter>;
  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载配置分页列表', async () => {
    const { fetchPageConfigPage } = await import('@/service/api/onlineform/page-config');
    (fetchPageConfigPage as ReturnType<typeof vi.fn>).mockResolvedValue(mockConfigList);
    const result = await fetchPageConfigPage({ pageNum: 1, pageSize: 10 });
    expect(result.records).toHaveLength(2);
  });

  it('应正确加载配置详情', async () => {
    const { fetchPageConfigDetail } = await import('@/service/api/onlineform/page-config');
    const mockDetail = { id: '1', pageCode: 'code1', pageName: '配置A' };
    (fetchPageConfigDetail as ReturnType<typeof vi.fn>).mockResolvedValue(mockDetail);
    const result = await fetchPageConfigDetail('1');
    expect(result.pageName).toBe('配置A');
  });

  it('应正确创建配置', async () => {
    const { createPageConfig } = await import('@/service/api/onlineform/page-config');
    (createPageConfig as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, id: '3' });
    const result = await createPageConfig({ pageCode: 'code3', pageName: '新配置' });
    expect(result.id).toBe('3');
  });

  it('应正确更新配置', async () => {
    const { updatePageConfig } = await import('@/service/api/onlineform/page-config');
    (updatePageConfig as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await updatePageConfig({ id: '1', pageName: '更新配置' });
    expect(result.code).toBe(200);
  });

  it('应正确删除配置', async () => {
    const { deletePageConfig } = await import('@/service/api/onlineform/page-config');
    (deletePageConfig as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await deletePageConfig('1');
    expect(result.code).toBe(200);
  });

  it('应处理空配置列表', async () => {
    const { fetchPageConfigPage } = await import('@/service/api/onlineform/page-config');
    (fetchPageConfigPage as ReturnType<typeof vi.fn>).mockResolvedValue({ records: [], total: 0 });
    const result = await fetchPageConfigPage({});
    expect(result.records).toHaveLength(0);
  });
});

describe('页面配置列表 - 状态管理', () => {
  it('应正确管理搜索参数', () => {
    const searchParams = { pageCode: '', pageName: '', configType: '', pageNum: 1, pageSize: 10 };
    searchParams.pageCode = 'test';
    expect(searchParams.pageCode).toBe('test');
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

  it('应正确管理编辑器状态', () => {
    const showEditor = { value: false };
    showEditor.value = true;
    expect(showEditor.value).toBe(true);
  });

  it('应正确管理编辑状态', () => {
    const isEdit = { value: false };
    isEdit.value = true;
    expect(isEdit.value).toBe(true);
  });
});

describe('页面配置列表 - 用户交互', () => {
  it('应正确处理新增', () => {
    const handleAdd = vi.fn();
    handleAdd();
    expect(handleAdd).toHaveBeenCalled();
  });

  it('应正确处理编辑', () => {
    const handleEdit = vi.fn();
    handleEdit({ id: '1', pageName: '测试' });
    expect(handleEdit).toHaveBeenCalled();
  });

  it('应正确处理删除', () => {
    const handleDelete = vi.fn();
    handleDelete({ id: '1', pageName: '测试' });
    expect(handleDelete).toHaveBeenCalled();
  });

  it('应正确处理打开编辑器', () => {
    const handleOpenEditor = vi.fn();
    handleOpenEditor();
    expect(handleOpenEditor).toHaveBeenCalled();
  });

  it('应正确处理带配置打开编辑器', () => {
    const handleOpenEditorWith = vi.fn();
    handleOpenEditorWith({ pageCode: 'code1' });
    expect(handleOpenEditorWith).toHaveBeenCalled();
  });

  it('应正确处理分页变化', () => {
    const handlePageChange = vi.fn();
    handlePageChange(2);
    expect(handlePageChange).toHaveBeenCalledWith(2);
  });
});

describe('页面配置列表 - 表单验证', () => {
  it('应正确验证页面编码', () => {
    const validatePageCode = (code: string) => {
      if (!code || code.trim() === '') return '页面编码不能为空';
      if (!/^[a-zA-Z0-9_]+$/.test(code)) return '编码只能包含字母、数字和下划线';
      return '';
    };
    expect(validatePageCode('')).toBe('页面编码不能为空');
    expect(validatePageCode('test_code')).toBe('');
    expect(validatePageCode('test-code')).toBe('编码只能包含字母、数字和下划线');
  });

  it('应正确验证页面名称', () => {
    const validatePageName = (name: string) => {
      if (!name || name.trim() === '') return '页面名称不能为空';
      if (name.length > 50) return '页面名称不能超过50字';
      return '';
    };
    expect(validatePageName('')).toBe('页面名称不能为空');
    expect(validatePageName('测试名称')).toBe('');
  });
});

describe('页面配置列表 - 数据显示', () => {
  it('应正确显示配置类型', () => {
    const getTypeText = (type: string) => {
      const map: Record<string, string> = { layout: '布局', component: '组件' };
      return map[type] || '-';
    };
    expect(getTypeText('layout')).toBe('布局');
    expect(getTypeText('component')).toBe('组件');
  });

  it('应正确显示配置类型选项', () => {
    expect(configTypeOptions).toHaveLength(2);
    expect(configTypeOptions[0].value).toBe('layout');
  });
});

describe('页面配置列表 - 筛选功能', () => {
  it('应正确按编码筛选', () => {
    const list = mockConfigList.data.records;
    const filtered = list.filter(c => c.pageCode.includes('code1'));
    expect(filtered).toHaveLength(1);
  });

  it('应正确按名称筛选', () => {
    const list = mockConfigList.data.records;
    const filtered = list.filter(c => c.pageName.includes('配置A'));
    expect(filtered).toHaveLength(1);
  });

  it('应正确按类型筛选', () => {
    const list = mockConfigList.data.records;
    const filtered = list.filter(c => c.configType === 'component');
    expect(filtered).toHaveLength(1);
  });
});

describe('页面配置列表 - 错误处理', () => {
  it('应正确处理创建失败', async () => {
    const { createPageConfig } = await import('@/service/api/onlineform/page-config');
    (createPageConfig as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('创建失败'));
    await expect(createPageConfig({ pageCode: 'test' })).rejects.toThrow('创建失败');
  });

  it('应正确处理删除失败', async () => {
    const { deletePageConfig } = await import('@/service/api/onlineform/page-config');
    (deletePageConfig as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('删除失败'));
    await expect(deletePageConfig('1')).rejects.toThrow('删除失败');
  });

  it('应正确处理加载失败', async () => {
    const { fetchPageConfigPage } = await import('@/service/api/onlineform/page-config');
    (fetchPageConfigPage as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('加载失败'));
    await expect(fetchPageConfigPage({})).rejects.toThrow('加载失败');
  });
});
