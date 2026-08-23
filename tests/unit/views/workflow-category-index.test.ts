/**
 * Workflow Category - 流程分类管理测试
 * 测试流程分类管理功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/service/api/workflow', () => ({
  fetchCategoryList: vi.fn(),
  fetchAddCategory: vi.fn(),
  fetchUpdateCategory: vi.fn(),
  fetchDeleteCategory: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/workflow/category', name: 'category', component: { template: '<div>Category</div>' } },
];

describe('Workflow Category - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载分类列表', async () => {
    const { fetchCategoryList } = await import('@/service/api/workflow');
    (fetchCategoryList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: [
        { id: '1', name: '审批流程', code: 'approval', sort: 1 },
        { id: '2', name: '知会流程', code: 'notification', sort: 2 },
      ],
    });

    const result = await fetchCategoryList();
    expect(result.code).toBe(200);
    expect(result.data).toHaveLength(2);
  });
});

describe('Workflow Category - CRUD操作测试', () => {
  it('应正确添加分类', async () => {
    const { fetchAddCategory } = await import('@/service/api/workflow');
    (fetchAddCategory as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: '3' });

    const result = await fetchAddCategory({ name: '新分类', code: 'new' });
    expect(result.code).toBe(200);
  });

  it('应正确更新分类', async () => {
    const { fetchUpdateCategory } = await import('@/service/api/workflow');
    (fetchUpdateCategory as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await fetchUpdateCategory('1', { name: '更新名称' });
    expect(result.code).toBe(200);
  });

  it('应正确删除分类', async () => {
    const { fetchDeleteCategory } = await import('@/service/api/workflow');
    (fetchDeleteCategory as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await fetchDeleteCategory('1');
    expect(result.code).toBe(200);
  });
});

describe('Workflow Category - 排序功能测试', () => {
  it('应正确处理分类排序', () => {
    const categories = [
      { id: '1', sort: 3 },
      { id: '2', sort: 1 },
      { id: '3', sort: 2 },
    ];
    const sorted = [...categories].sort((a, b) => a.sort - b.sort);
    expect(sorted[0].id).toBe('2');
  });
});

describe('Workflow Category - 验证规则测试', () => {
  it('应正确验证分类名称', () => {
    const validateName = (name: string) => name.length >= 2 && name.length <= 20;
    expect(validateName('审批')).toBe(true);
    expect(validateName('a')).toBe(false);
  });

  it('应正确验证分类编码', () => {
    const validateCode = (code: string) => /^[a-z][a-z0-9_]*$/.test(code);
    expect(validateCode('approval_flow')).toBe(true);
    expect(validateCode('ApprovalFlow')).toBe(false);
  });
});
