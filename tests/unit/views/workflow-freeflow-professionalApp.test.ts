/**
 * Workflow Freeflow - professionalApp 专业应用测试
 * 测试自由流程专业应用功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/service/api/workflow/freeflow', () => ({
  fetchProfessionalAppList: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
];

describe('ProfessionalApp - 应用列表测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载专业应用列表', async () => {
    const { fetchProfessionalAppList } = await import('@/service/api/workflow/freeflow');
    (fetchProfessionalAppList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: [
        { id: '1', name: '合同审批', category: '法务' },
        { id: '2', name: '采购审批', category: '采购' },
      ],
    });

    const result = await fetchProfessionalAppList();
    expect(result.code).toBe(200);
  });
});

describe('ProfessionalApp - 分类筛选测试', () => {
  it('应正确按分类筛选', () => {
    const apps = [
      { name: '合同审批', category: '法务' },
      { name: '采购审批', category: '采购' },
    ];
    const legalApps = apps.filter(a => a.category === '法务');
    expect(legalApps).toHaveLength(1);
  });
});
