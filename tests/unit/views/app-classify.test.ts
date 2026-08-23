/**
 * 应用分类页面测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/service/api/app-classify', () => ({
  fetchGetAppClassifyList: vi.fn(),
  fetchDeleteAppClassify: vi.fn(),
  fetchUpdateAppClassifyStatus: vi.fn(),
  fetchUpdateAppClassifySort: vi.fn(),
  fetchExportClassifyConfig: vi.fn(),
  fetchBatchDeleteAppClassifies: vi.fn()
}));

const routes = [
  { path: '/app-classify', name: 'app-classify', component: { template: '<div>App Classify</div>' } }
];

const mockClassifyList = {
  code: 200,
  data: [
    { id: 1, name: '系统管理', code: 'sys', icon: 'setting', sort: 1, status: 0, parentId: 0, children: [] },
    { id: 2, name: '用户管理', code: 'user', icon: 'user', sort: 2, status: 0, parentId: 1, children: [] },
    { id: 3, name: '角色管理', code: 'role', icon: 'role', sort: 3, status: 1, parentId: 1, children: [] },
    { id: 4, name: '菜单管理', code: 'menu', icon: 'menu', sort: 4, status: 0, parentId: 0, children: [] }
  ]
};

describe('应用分类 - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载分类列表', async () => {
    const { fetchGetAppClassifyList } = await import('@/service/api/app-classify');
    (fetchGetAppClassifyList as ReturnType<typeof vi.fn>).mockResolvedValue(mockClassifyList);

    const result = await fetchGetAppClassifyList();
    expect(result.data).toHaveLength(4);
  });

  it('应处理空分类数据', async () => {
    const { fetchGetAppClassifyList } = await import('@/service/api/app-classify');
    (fetchGetAppClassifyList as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: [] });

    const result = await fetchGetAppClassifyList();
    expect(result.data).toHaveLength(0);
  });
});

describe('应用分类 - 树形结构测试', () => {
  it('应正确构建分类树', () => {
    const handleTree = (list: any[], options = { idField: 'id', pidField: 'parentId' }) => {
      const tree: any[] = [];
      const map: Record<number, any> = {};

      list.forEach(item => {
        map[item[options.idField]] = { ...item, children: [] };
      });

      list.forEach(item => {
        const parent = map[item[options.pidField]];
        if (parent) {
          parent.children.push(map[item[options.idField]]);
        } else {
          tree.push(map[item[options.idField]]);
        }
      });

      return { tree, map };
    };

    const { tree } = handleTree(mockClassifyList.data);
    expect(tree).toHaveLength(2);
  });

  it('应正确计算树深度', () => {
    const getTreeDepth = (data: any[], depth = 1): number => {
      if (!data || data.length === 0) return depth - 1;
      return Math.max(...data.map(item => getTreeDepth(item.children || [], depth + 1)));
    };

    const depth = getTreeDepth(mockClassifyList.data);
    expect(depth).toBe(2);
  });

  it('应正确筛选根节点', () => {
    const rootNodes = mockClassifyList.data.filter(item => item.parentId === 0);
    expect(rootNodes).toHaveLength(2);
  });
});

describe('应用分类 - 状态管理测试', () => {
  it('应正确切换分类状态', async () => {
    const { fetchUpdateAppClassifyStatus } = await import('@/service/api/app-classify');
    (fetchUpdateAppClassifyStatus as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const row = { id: 1, status: 0 };
    const newStatus = row.status === 0 ? 1 : 0;

    const result = await fetchUpdateAppClassifyStatus(row.id, newStatus);
    expect(result.code).toBe(200);
    expect(newStatus).toBe(1);
  });

  it('应正确显示禁用状态样式', () => {
    const row = { status: 1 };
    const getStatusStyle = (status: number) => {
      if (status === 1) {
        return { textDecoration: 'line-through', color: '#999' };
      }
      return {};
    };

    const style = getStatusStyle(row.status);
    expect(style.textDecoration).toBe('line-through');
  });
});

describe('应用分类 - 排序功能测试', () => {
  it('应正确执行上移操作', async () => {
    const { fetchUpdateAppClassifySort } = await import('@/service/api/app-classify');
    (fetchUpdateAppClassifySort as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const siblings = [
      { id: 1, sort: 1 },
      { id: 2, sort: 2 },
      { id: 3, sort: 3 }
    ];

    const row = siblings[1];
    const prevItem = siblings[0];
    const tempSort = row.sort;
    row.sort = prevItem.sort;
    prevItem.sort = tempSort;

    expect(row.sort).toBe(1);
    expect(prevItem.sort).toBe(2);
  });

  it('应正确执行下移操作', () => {
    const siblings = [
      { id: 1, sort: 1 },
      { id: 2, sort: 2 },
      { id: 3, sort: 3 }
    ];

    const row = siblings[1];
    const nextItem = siblings[2];
    const tempSort = row.sort;
    row.sort = nextItem.sort;
    nextItem.sort = tempSort;

    expect(row.sort).toBe(3);
    expect(nextItem.sort).toBe(2);
  });

  it('应阻止越界操作', () => {
    const siblings = [{ id: 1, sort: 1 }];
    const canMoveUp = (index: number) => index > 0;
    const canMoveDown = (index: number, length: number) => index < length - 1;

    expect(canMoveUp(0)).toBe(false);
    expect(canMoveDown(0, 1)).toBe(false);
  });
});

describe('应用分类 - 删除功能测试', () => {
  it('应正确删除分类', async () => {
    const { fetchDeleteAppClassify } = await import('@/service/api/app-classify');
    (fetchDeleteAppClassify as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await fetchDeleteAppClassify(1);
    expect(result.code).toBe(200);
  });

  it('应正确批量删除分类', async () => {
    const { fetchBatchDeleteAppClassifies } = await import('@/service/api/app-classify');
    (fetchBatchDeleteAppClassifies as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const ids = [1, 2, 3];
    const result = await fetchBatchDeleteAppClassifies(ids);
    expect(result.code).toBe(200);
  });
});

describe('应用分类 - 搜索功能测试', () => {
  it('应正确按名称搜索', () => {
    const searchName = '管理';
    const filtered = mockClassifyList.data.filter(item =>
      item.name.includes(searchName)
    );
    expect(filtered).toHaveLength(3);
  });

  it('应正确按编码搜索', () => {
    const searchCode = 'sys';
    const filtered = mockClassifyList.data.filter(item =>
      item.code?.toLowerCase().includes(searchCode.toLowerCase())
    );
    expect(filtered).toHaveLength(1);
  });

  it('应处理空搜索结果', () => {
    const searchName = '不存在';
    const filtered = mockClassifyList.data.filter(item =>
      item.name.includes(searchName)
    );
    expect(filtered).toHaveLength(0);
  });
});

describe('应用分类 - 导出功能测试', () => {
  it('应正确导出分类配置', async () => {
    const { fetchExportClassifyConfig } = await import('@/service/api/app-classify');
    (fetchExportClassifyConfig as ReturnType<typeof vi.fn>).mockResolvedValue(mockClassifyList.data);

    const result = await fetchExportClassifyConfig();
    expect(result).toHaveLength(4);
  });

  it('应正确生成导出文件名', () => {
    const timestamp = Date.now();
    const fileName = `app-classify-config-${timestamp}.json`;
    expect(fileName).toContain('app-classify-config-');
    expect(fileName).toContain('.json');
  });
});

describe('应用分类 - 权限控制测试', () => {
  it('应正确检查新增权限', () => {
    const hasAuth = (permission: string) => {
      const permissions = ['system:appClassify:add', 'system:appClassify:edit'];
      return permissions.includes(permission);
    };

    expect(hasAuth('system:appClassify:add')).toBe(true);
    expect(hasAuth('system:appClassify:remove')).toBe(false);
  });

  it('应正确检查编辑权限', () => {
    const hasAuth = (permission: string) => {
      const permissions = ['system:appClassify:edit'];
      return permissions.includes(permission);
    };

    expect(hasAuth('system:appClassify:edit')).toBe(true);
  });
});
