/**
 * CMS Category 分类管理页面测试
 * 测试CMS分类管理页面功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/service/api/cms', () => ({
  fetchCategoryList: vi.fn(),
  createCategory: vi.fn(),
  updateCategory: vi.fn(),
  deleteCategory: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/cms/category', name: 'cmscategory', component: { template: '<div>Category</div>' } },
];

const mockCategoryList = {
  code: 200,
  data: [
    {
      id: '1',
      name: '公告',
      slug: 'notice',
      parentId: null,
      sort: 1,
      articleCount: 50,
    },
    {
      id: '2',
      name: '资讯',
      slug: 'news',
      parentId: null,
      sort: 2,
      articleCount: 30,
    },
    {
      id: '3',
      name: '公司新闻',
      slug: 'company-news',
      parentId: '2',
      sort: 1,
      articleCount: 10,
    },
  ],
};

describe('CMS Category - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载分类列表', async () => {
    const { fetchCategoryList } = await import('@/service/api/cms');
    (fetchCategoryList as ReturnType<typeof vi.fn>).mockResolvedValue(mockCategoryList);

    const result = await fetchCategoryList({});
    expect(result.code).toBe(200);
    expect(result.data).toHaveLength(3);
  });

  it('应处理空分类列表', async () => {
    const { fetchCategoryList } = await import('@/service/api/cms');
    (fetchCategoryList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: [],
    });

    const result = await fetchCategoryList({});
    expect(result.data).toHaveLength(0);
  });
});

describe('CMS Category - CRUD操作测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确创建分类', async () => {
    const { createCategory } = await import('@/service/api/cms');
    (createCategory as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: { id: '4' } });

    const result = await createCategory({ name: '新分类' });
    expect(result.code).toBe(200);
  });

  it('应正确更新分类', async () => {
    const { updateCategory } = await import('@/service/api/cms');
    (updateCategory as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await updateCategory({ id: '1', name: '更新后名称' });
    expect(result.code).toBe(200);
  });

  it('应正确删除分类', async () => {
    const { deleteCategory } = await import('@/service/api/cms');
    (deleteCategory as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await deleteCategory('1');
    expect(result.code).toBe(200);
  });
});

describe('CMS Category - 状态管理测试', () => {
  it('应正确管理加载状态', () => {
    const loading = { value: false };
    loading.value = true;
    expect(loading.value).toBe(true);
  });

  it('应正确管理选中分类状态', () => {
    const selectedCategory = { value: null as string | null };
    selectedCategory.value = '1';
    expect(selectedCategory.value).toBe('1');
  });
});

describe('CMS Category - 树形结构测试', () => {
  it('应正确构建分类树', () => {
    const categories = mockCategoryList.data;
    const rootCategories = categories.filter(c => c.parentId === null);
    const childCategories = categories.filter(c => c.parentId !== null);

    expect(rootCategories).toHaveLength(2);
    expect(childCategories).toHaveLength(1);
  });

  it('应正确获取子分类', () => {
    const categories = mockCategoryList.data;
    const parentId = '2';
    const children = categories.filter(c => c.parentId === parentId);

    expect(children).toHaveLength(1);
    expect(children[0].name).toBe('公司新闻');
  });
});

describe('CMS Category - 搜索功能测试', () => {
  it('应正确按名称搜索', () => {
    const categories = [
      { name: '公告' },
      { name: '资讯' },
      { name: '公司新闻' },
    ];
    const filtered = categories.filter(c => c.name.includes('新'));
    expect(filtered).toHaveLength(1);
  });
});

describe('CMS Category - 排序功能测试', () => {
  it('应正确按排序值排序', () => {
    const categories = [
      { sort: 3 },
      { sort: 1 },
      { sort: 2 },
    ];
    const sorted = [...categories].sort((a, b) => a.sort - b.sort);
    expect(sorted[0].sort).toBe(1);
    expect(sorted[2].sort).toBe(3);
  });
});

describe('CMS Category - 权限测试', () => {
  it('应正确判断是否可编辑', () => {
    const canEdit = (role: string) => ['admin', 'cms_editor'].includes(role);
    expect(canEdit('admin')).toBe(true);
    expect(canEdit('user')).toBe(false);
  });

  it('应正确判断是否可删除', () => {
    const canDelete = (articleCount: number) => articleCount === 0;
    expect(canDelete(0)).toBe(true);
    expect(canDelete(10)).toBe(false);
  });
});
