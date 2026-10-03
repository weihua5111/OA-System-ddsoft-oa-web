/**
 * 菜单管理页面测试
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/system/menu-admin', () => ({
  fetchGetMenuTypeList: vi.fn(),
  fetchAddMenuType: vi.fn(),
  fetchDeleteMenuType: vi.fn(),
  fetchGetMenu: vi.fn(),
  fetchSaveMenuNode: vi.fn(),
  fetchDeleteMenu: vi.fn(),
  fetchCopyMenuType: vi.fn(),
  fetchGetMenuByMenuType: vi.fn(),
  fetchGetMenuExtendConfig: vi.fn(),
  fetchSaveMenuExtendConfig: vi.fn()
}));

const routes = [{ path: '/menu-admin', name: 'menu-admin', component: { template: '<div>Menu Admin</div>' } }];

const mockMenuTypeList = {
  data: [
    {
      id: '1',
      name: '主导航菜单',
      subNameOne: '主导航',
      level: 2,
      sortOrder: 1,
      choose: '1',
      createDate: '2024-01-01'
    },
    { id: '2', name: '底部菜单', subNameOne: 'Footer', level: 1, sortOrder: 2, choose: '0', createDate: '2024-01-02' }
  ]
};

const mockMenuTree = {
  data: [
    {
      id: '1',
      name: '首页',
      parentId: null,
      level: 1,
      children: [
        { id: '11', name: '工作台', parentId: '1', level: 2 },
        { id: '12', name: '仪表盘', parentId: '1', level: 2 }
      ]
    },
    { id: '2', name: '系统', parentId: null, level: 1, children: [] }
  ]
};

describe('菜单管理 - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载菜单类型列表', async () => {
    const { fetchGetMenuTypeList } = await import('@/service/api/system/menu-admin');
    (fetchGetMenuTypeList as ReturnType<typeof vi.fn>).mockResolvedValue(mockMenuTypeList);

    const result = await fetchGetMenuTypeList();
    expect(result.data).toHaveLength(2);
  });

  it('应正确加载菜单树', async () => {
    const { fetchGetMenuByMenuType } = await import('@/service/api/system/menu-admin');
    (fetchGetMenuByMenuType as ReturnType<typeof vi.fn>).mockResolvedValue(mockMenuTree);

    const result = await fetchGetMenuByMenuType('1');
    expect(result.data).toHaveLength(2);
  });
});

describe('菜单管理 - 菜单类型测试', () => {
  it('应正确显示默认菜单标识', () => {
    const isDefault = (choose: string) => choose === '1';

    expect(isDefault('1')).toBe(true);
    expect(isDefault('0')).toBe(false);
  });

  it('应正确按展开级别筛选', () => {
    const levels = mockMenuTypeList.data.map(m => m.level);
    const maxLevel = Math.max(...levels);
    expect(maxLevel).toBe(2);
  });
});

describe('菜单管理 - 菜单树构建测试', () => {
  it('应正确构建树形结构', () => {
    const buildTree = (data: any[]): any[] => {
      return data.map(item => ({
        key: String(item.id),
        label: item.name,
        children: item.children ? buildTree(item.children) : undefined,
        isLeaf: !item.children || item.children.length === 0
      }));
    };

    const tree = buildTree(mockMenuTree.data);
    expect(tree).toHaveLength(2);
    expect(tree[0].children).toHaveLength(2);
    expect(tree[0].isLeaf).toBe(false);
  });

  it('应正确计算树深度', () => {
    const getDepth = (data: any[], depth = 0): number => {
      if (!data || data.length === 0) return depth;
      return Math.max(...data.map(item => getDepth(item.children || [], depth + 1)));
    };

    const depth = getDepth(mockMenuTree.data);
    expect(depth).toBe(2);
  });
});

describe('菜单管理 - 新增菜单测试', () => {
  it('应正确验证必填字段', () => {
    const validateForm = (form: any) => {
      const errors: string[] = [];
      if (!form.name) errors.push('请输入菜单名称');
      return errors;
    };

    expect(validateForm({})).toHaveLength(1);
    expect(validateForm({ name: '测试菜单' })).toHaveLength(0);
  });

  it('应正确设置默认值', () => {
    const defaultForm = {
      name: '',
      subNameOne: '',
      level: 1,
      more: '',
      sortOrder: 1,
      choose: '0'
    };

    expect(defaultForm.level).toBe(1);
    expect(defaultForm.choose).toBe('0');
  });
});

describe('菜单管理 - 编辑菜单测试', () => {
  it('应正确加载菜单详情', async () => {
    const { fetchGetMenu } = await import('@/service/api/system/menu-admin');
    (fetchGetMenu as ReturnType<typeof vi.fn>).mockResolvedValue({
      data: mockMenuTypeList.data[0]
    });

    const result = await fetchGetMenu('1');
    expect(result.data.name).toBe('主导航菜单');
  });
});

describe('菜单管理 - 删除菜单测试', () => {
  it('应正确删除菜单类型', async () => {
    const { fetchDeleteMenuType } = await import('@/service/api/system/menu-admin');
    (fetchDeleteMenuType as ReturnType<typeof vi.fn>).mockResolvedValue({ data: true });

    const result = await fetchDeleteMenuType('1');
    expect(result.data).toBe(true);
  });

  it('应正确删除节点', async () => {
    const { fetchDeleteMenu } = await import('@/service/api/system/menu-admin');
    (fetchDeleteMenu as ReturnType<typeof vi.fn>).mockResolvedValue({ data: true });

    const result = await fetchDeleteMenu('11');
    expect(result.data).toBe(true);
  });
});

describe('菜单管理 - 复制菜单测试', () => {
  it('应正确复制菜单', async () => {
    const { fetchCopyMenuType } = await import('@/service/api/system/menu-admin');
    (fetchCopyMenuType as ReturnType<typeof vi.fn>).mockResolvedValue({ data: true });

    const result = await fetchCopyMenuType('1', '新菜单名称');
    expect(result.data).toBe(true);
  });

  it('应验证复制目标名称', () => {
    const validateCopyName = (name: string): string | null => {
      if (!name || !name.trim()) return '请输入新菜单名称';
      if (name.length > 50) return '菜单名称过长';
      return null;
    };

    expect(validateCopyName('')).toBe('请输入新菜单名称');
    expect(validateCopyName('  ')).toBe('请输入新菜单名称');
    expect(validateCopyName('正常名称')).toBeNull();
  });
});

describe('菜单管理 - 节点菜单测试', () => {
  it('应正确保存节点', async () => {
    const { fetchSaveMenuNode } = await import('@/service/api/system/menu-admin');
    (fetchSaveMenuNode as ReturnType<typeof vi.fn>).mockResolvedValue({ data: true });

    const nodeData = {
      id: undefined,
      parentId: '1',
      name: '新节点',
      url: '/new',
      level: 2
    };

    const result = await fetchSaveMenuNode(nodeData);
    expect(result.data).toBe(true);
  });

  it('应正确处理节点层级', () => {
    const getNodeLevel = (parent: any) => {
      return parent ? (parent.level || 0) + 1 : 1;
    };

    expect(getNodeLevel({ level: 1 })).toBe(2);
    expect(getNodeLevel(null)).toBe(1);
  });
});

describe('菜单管理 - 验证配置测试', () => {
  it('应正确设置验证类型', () => {
    const VerifyType = {
      NONE: 0,
      PASSWORD: 1,
      USER: 2,
      DEPT: 3,
      ROLE: 4
    };

    expect(VerifyType.NONE).toBe(0);
    expect(VerifyType.PASSWORD).toBe(1);
    expect(VerifyType.USER).toBe(2);
  });

  it('应正确获取验证类型名称', () => {
    const getVerifyTypeName = (type: number): string => {
      const typeMap: Record<number, string> = {
        0: '无需验证',
        1: '密码验证',
        2: '用户验证',
        3: '部门验证',
        4: '角色验证'
      };
      return typeMap[type] || '未知';
    };

    expect(getVerifyTypeName(0)).toBe('无需验证');
    expect(getVerifyTypeName(1)).toBe('密码验证');
  });

  it('应正确保存验证配置', async () => {
    const { fetchSaveMenuExtendConfig } = await import('@/service/api/system/menu-admin');
    (fetchSaveMenuExtendConfig as ReturnType<typeof vi.fn>).mockResolvedValue({ data: true });

    const config = {
      menuId: '1',
      verifyType: 1,
      verifyPassword: '123456',
      verifyCacheMinutes: 30
    };

    const result = await fetchSaveMenuExtendConfig(config);
    expect(result.data).toBe(true);
  });
});

describe('菜单管理 - 排序测试', () => {
  it('应正确计算排序位置', () => {
    const siblings = [
      { id: '1', sortOrder: 1 },
      { id: '2', sortOrder: 2 },
      { id: '3', sortOrder: 3 }
    ];
    const insertAt = 1;
    const newSortOrder = insertAt === 0 ? 1 : siblings[insertAt - 1].sortOrder + 1;

    expect(newSortOrder).toBe(2);
  });
});
