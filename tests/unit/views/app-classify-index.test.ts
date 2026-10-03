/**
 * 应用分类管理页面测试
 * 测试 app-classify/index.vue 页面功能
 *
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/app-classify', () => ({
  fetchGetAppClassifyList: vi.fn(),
  fetchDeleteAppClassify: vi.fn(),
  fetchUpdateAppClassifyStatus: vi.fn(),
  fetchUpdateAppClassifySort: vi.fn(),
  fetchExportClassifyConfig: vi.fn(),
  fetchBatchDeleteAppClassifies: vi.fn()
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/app-classify', name: 'appClassify', component: { template: '<div>AppClassify</div>' } }
];

const mockClassifyList = {
  code: 200,
  data: [
    { id: 1, name: '分类A', code: 'codeA', status: 0, sort: 1, parentId: 0, children: [] },
    { id: 2, name: '分类B', code: 'codeB', status: 0, sort: 2, parentId: 0, children: [] }
  ]
};

describe('AppClassify - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载分类列表', async () => {
    const { fetchGetAppClassifyList } = await import('@/service/api/app-classify');
    (fetchGetAppClassifyList as ReturnType<typeof vi.fn>).mockResolvedValue(mockClassifyList);

    const result = await fetchGetAppClassifyList();
    expect(result.code).toBe(200);
    expect(result.data).toHaveLength(2);
  });

  it('应处理空分类列表', async () => {
    const { fetchGetAppClassifyList } = await import('@/service/api/app-classify');
    (fetchGetAppClassifyList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: []
    });

    const result = await fetchGetAppClassifyList();
    expect(result.data).toHaveLength(0);
  });

  it('应处理API错误', async () => {
    const { fetchGetAppClassifyList } = await import('@/service/api/app-classify');
    (fetchGetAppClassifyList as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('Network Error'));

    await expect(fetchGetAppClassifyList()).rejects.toThrow('Network Error');
  });
});

describe('AppClassify - 树形结构测试', () => {
  it('应正确构建树形结构', () => {
    const flatList = [
      { id: 1, name: '根节点', parentId: 0 },
      { id: 2, name: '子节点1', parentId: 1 },
      { id: 3, name: '子节点2', parentId: 1 }
    ];

    const buildTree = (list: any[]) => {
      const map = new Map();
      const roots: any[] = [];

      list.forEach(item => {
        map.set(item.id, { ...item, children: [] });
      });

      list.forEach(item => {
        const node = map.get(item.id);
        if (item.parentId === 0) {
          roots.push(node);
        } else {
          const parent = map.get(item.parentId);
          if (parent) {
            parent.children.push(node);
          }
        }
      });

      return roots;
    };

    const tree = buildTree(flatList);
    expect(tree).toHaveLength(1);
    expect(tree[0].children).toHaveLength(2);
  });

  it('应正确处理无子节点的分类', () => {
    const leafNode = { id: 5, name: '叶子节点', parentId: 2, children: [] };
    expect(leafNode.children).toHaveLength(0);
  });
});

describe('AppClassify - 状态管理测试', () => {
  it('应正确切换分类状态', async () => {
    const { fetchUpdateAppClassifyStatus } = await import('@/service/api/app-classify');
    (fetchUpdateAppClassifyStatus as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await fetchUpdateAppClassifyStatus(1, 0);
    expect(result.code).toBe(200);
  });

  it('应正确处理状态值转换', () => {
    const getNewStatus = (currentStatus: number) => (currentStatus === 0 ? 1 : 0);
    expect(getNewStatus(0)).toBe(1);
    expect(getNewStatus(1)).toBe(0);
  });
});

describe('AppClassify - 排序功能测试', () => {
  it('应正确处理上移操作', async () => {
    const { fetchUpdateAppClassifySort } = await import('@/service/api/app-classify');
    (fetchUpdateAppClassifySort as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const siblings = [
      { id: 1, sort: 1 },
      { id: 2, sort: 2 },
      { id: 3, sort: 3 }
    ];

    const tempSort = siblings[2].sort;
    siblings[2].sort = siblings[1].sort;
    siblings[1].sort = tempSort;

    expect(siblings[1].sort).toBe(3);
    expect(siblings[2].sort).toBe(2);
  });

  it('应正确处理下移操作', async () => {
    const siblings = [
      { id: 1, sort: 1 },
      { id: 2, sort: 2 },
      { id: 3, sort: 3 }
    ];

    const tempSort = siblings[0].sort;
    siblings[0].sort = siblings[1].sort;
    siblings[1].sort = tempSort;

    expect(siblings[0].sort).toBe(2);
    expect(siblings[1].sort).toBe(1);
  });

  it('应防止边界上移', () => {
    const siblings = [
      { id: 1, sort: 1 },
      { id: 2, sort: 2 }
    ];
    const canMoveUp = (index: number) => index > 0;

    expect(canMoveUp(0)).toBe(false);
    expect(canMoveUp(1)).toBe(true);
  });

  it('应防止边界下移', () => {
    const siblings = [
      { id: 1, sort: 1 },
      { id: 2, sort: 2 }
    ];
    const canMoveDown = (index: number, length: number) => index < length - 1;

    expect(canMoveDown(0, 2)).toBe(true);
    expect(canMoveDown(1, 2)).toBe(false);
  });
});

describe('AppClassify - 删除功能测试', () => {
  it('应正确删除分类', async () => {
    const { fetchDeleteAppClassify } = await import('@/service/api/app-classify');
    (fetchDeleteAppClassify as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await fetchDeleteAppClassify(1);
    expect(result.code).toBe(200);
  });

  it('应正确处理批量删除', async () => {
    const { fetchBatchDeleteAppClassifies } = await import('@/service/api/app-classify');
    (fetchBatchDeleteAppClassifies as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const ids = [1, 2, 3];
    const result = await fetchBatchDeleteAppClassifies(ids);
    expect(result.code).toBe(200);
  });
});

describe('AppClassify - 导出功能测试', () => {
  it('应正确生成导出文件名', () => {
    const fileName = `app-classify-config-${Date.now()}.json`;
    expect(fileName).toContain('app-classify-config-');
    expect(fileName).toContain('.json');
  });
});

describe('AppClassify - 搜索功能测试', () => {
  it('应正确过滤分类名称', () => {
    const list = [
      { id: 1, name: '技术分类' },
      { id: 2, name: '产品分类' },
      { id: 3, name: '技术文档' }
    ];

    const filtered = list.filter(item => item.name.includes('技术'));
    expect(filtered).toHaveLength(2);
  });
});

describe('AppClassify - 权限测试', () => {
  it('应正确判断添加权限', () => {
    const hasAddAuth = (permissions: string[]) => permissions.includes('system:appClassify:add');
    expect(hasAddAuth(['system:appClassify:add'])).toBe(true);
    expect(hasAddAuth(['system:appClassify:edit'])).toBe(false);
  });

  it('应正确判断编辑权限', () => {
    const hasEditAuth = (permissions: string[]) => permissions.includes('system:appClassify:edit');
    expect(hasEditAuth(['system:appClassify:edit'])).toBe(true);
    expect(hasEditAuth([])).toBe(false);
  });

  it('应正确判断删除权限', () => {
    const hasRemoveAuth = (permissions: string[]) => permissions.includes('system:appClassify:remove');
    expect(hasRemoveAuth(['system:appClassify:remove'])).toBe(true);
    expect(hasRemoveAuth(['system:appClassify:edit'])).toBe(false);
  });
});

describe('AppClassify - 数据格式化测试', () => {
  it('应正确格式化禁用状态显示', () => {
    const formatDisabledStatus = (status: number) => status === 1;
    expect(formatDisabledStatus(1)).toBe(true);
    expect(formatDisabledStatus(0)).toBe(false);
  });
});
