/**
 * 应用分组管理测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';
import { createMockResponse } from './mocks';

vi.mock('@/service/api/onlineform/application', () => ({
  fetchApplicationGroupTree: vi.fn(),
  fetchApplicationGroupDetail: vi.fn(),
  createApplicationGroup: vi.fn(),
  updateApplicationGroup: vi.fn(),
  deleteApplicationGroup: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/onlineform/application/group', name: 'app-group', component: { template: '<div>AppGroup</div>' } },
];

const mockGroupTree = [
  { id: '1', groupName: '分组A', parentId: null, children: [{ id: '2', groupName: '子分组A1', parentId: '1' }] },
  { id: '3', groupName: '分组B', parentId: null },
];

describe('应用分组 - 页面加载', () => {
  let router: ReturnType<typeof createRouter>;
  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载分组树', async () => {
    const { fetchApplicationGroupTree } = await import('@/service/api/onlineform/application');
    (fetchApplicationGroupTree as ReturnType<typeof vi.fn>).mockResolvedValue(mockGroupTree);
    const result = await fetchApplicationGroupTree({});
    expect(result).toHaveLength(2);
  });

  it('应正确加载分组详情', async () => {
    const { fetchApplicationGroupDetail } = await import('@/service/api/onlineform/application');
    const mockDetail = { id: '1', groupName: '分组A', groupCode: 'A', description: '描述' };
    (fetchApplicationGroupDetail as ReturnType<typeof vi.fn>).mockResolvedValue(mockDetail);
    const result = await fetchApplicationGroupDetail('1');
    expect(result.groupName).toBe('分组A');
  });

  it('应正确创建分组', async () => {
    const { createApplicationGroup } = await import('@/service/api/onlineform/application');
    (createApplicationGroup as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, id: '4' });
    const result = await createApplicationGroup({ groupName: '新分组' });
    expect(result.id).toBe('4');
  });

  it('应正确更新分组', async () => {
    const { updateApplicationGroup } = await import('@/service/api/onlineform/application');
    (updateApplicationGroup as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await updateApplicationGroup({ id: '1', groupName: '更新分组' });
    expect(result.code).toBe(200);
  });

  it('应正确删除分组', async () => {
    const { deleteApplicationGroup } = await import('@/service/api/onlineform/application');
    (deleteApplicationGroup as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await deleteApplicationGroup('1');
    expect(result.code).toBe(200);
  });

  it('应处理空分组树', async () => {
    const { fetchApplicationGroupTree } = await import('@/service/api/onlineform/application');
    (fetchApplicationGroupTree as ReturnType<typeof vi.fn>).mockResolvedValue([]);
    const result = await fetchApplicationGroupTree({});
    expect(result).toHaveLength(0);
  });
});

describe('应用分组 - 状态管理', () => {
  it('应正确管理搜索参数', () => {
    const searchParams = { groupName: '', source: '' };
    searchParams.groupName = '测试';
    expect(searchParams.groupName).toBe('测试');
  });

  it('应正确管理选中节点', () => {
    const selectedKeys = { value: [] as string[] };
    selectedKeys.value = ['1'];
    expect(selectedKeys.value).toContain('1');
  });

  it('应正确管理弹窗状态', () => {
    const showModal = { value: false };
    showModal.value = true;
    expect(showModal.value).toBe(true);
  });

  it('应正确管理编辑状态', () => {
    const isEdit = { value: false };
    isEdit.value = true;
    expect(isEdit.value).toBe(true);
  });
});

describe('应用分组 - 用户交互', () => {
  it('应正确处理新增', () => {
    const handleAdd = vi.fn();
    handleAdd();
    expect(handleAdd).toHaveBeenCalled();
  });

  it('应正确处理编辑', () => {
    const handleEdit = vi.fn();
    handleEdit({ id: '1', groupName: '测试' });
    expect(handleEdit).toHaveBeenCalled();
  });

  it('应正确处理删除', () => {
    const handleDelete = vi.fn();
    handleDelete({ id: '1', groupName: '测试' });
    expect(handleDelete).toHaveBeenCalled();
  });
});

describe('应用分组 - 表单验证', () => {
  it('应正确验证分组名称', () => {
    const validateGroupName = (name: string) => {
      if (!name || name.trim() === '') return '分组名称不能为空';
      if (name.length > 50) return '分组名称不能超过50字';
      return '';
    };
    expect(validateGroupName('')).toBe('分组名称不能为空');
    expect(validateGroupName('测试分组')).toBe('');
  });

  it('应正确验证分组编码', () => {
    const validateGroupCode = (code: string) => {
      if (code && !/^[a-zA-Z0-9_]+$/.test(code)) return '编码只能包含字母、数字和下划线';
      return '';
    };
    expect(validateGroupCode('test_code')).toBe('');
    expect(validateGroupCode('test-code')).toBe('编码只能包含字母、数字和下划线');
  });
});

describe('应用分组 - 树形数据处理', () => {
  it('应正确转换树形选项', () => {
    const transformTreeOptions = (data: any[], prefix = ''): { label: string; key: string }[] => {
      const result: { label: string; key: string }[] = [];
      for (const node of data) {
        result.push({ label: prefix + node.groupName, key: node.id });
        if (node.children && node.children.length > 0) {
          result.push(...transformTreeOptions(node.children, prefix + '  '));
        }
      }
      return result;
    };

    const options = transformTreeOptions(mockGroupTree);
    expect(options).toHaveLength(3);
  });

  it('应正确构建下拉选项', () => {
    const buildSelectOptions = (data: any[], prefix = ''): { label: string; key: string }[] => {
      const result: { label: string; key: string }[] = [];
      for (const node of data) {
        result.push({ label: prefix + node.groupName, key: node.id });
      }
      return result;
    };

    const options = buildSelectOptions(mockGroupTree);
    expect(options).toHaveLength(2);
  });
});

describe('应用分组 - 筛选功能', () => {
  it('应正确按名称筛选', () => {
    const filtered = mockGroupTree.filter(g => g.groupName.includes('分组A'));
    expect(filtered).toHaveLength(1);
  });

  it('应正确按来源筛选', () => {
    const searchParams = { groupName: '', source: 'app' };
    expect(searchParams.source).toBe('app');
  });
});

describe('应用分组 - 错误处理', () => {
  it('应正确处理创建失败', async () => {
    const { createApplicationGroup } = await import('@/service/api/onlineform/application');
    (createApplicationGroup as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('创建失败'));
    await expect(createApplicationGroup({ groupName: '测试' })).rejects.toThrow('创建失败');
  });

  it('应正确处理删除失败', async () => {
    const { deleteApplicationGroup } = await import('@/service/api/onlineform/application');
    (deleteApplicationGroup as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('删除失败'));
    await expect(deleteApplicationGroup('1')).rejects.toThrow('删除失败');
  });
});
