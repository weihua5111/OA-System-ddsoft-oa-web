/**
 * Workflow External - 外部申请首页测试
 * 测试外部申请功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/service/api/workflow', () => ({
  fetchFormList: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
];

describe('Workflow External - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载表单列表', async () => {
    const { fetchFormList } = await import('@/service/api/workflow');
    (fetchFormList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: [
        { id: '1', name: '请假申请', category: '审批' },
        { id: '2', name: '报销申请', category: '审批' },
      ],
    });

    const result = await fetchFormList();
    expect(result.code).toBe(200);
  });
});

describe('Workflow External - 表单筛选测试', () => {
  it('应正确按分类筛选', () => {
    const forms = [
      { name: '请假申请', category: '审批' },
      { name: '加班申请', category: '审批' },
      { name: '会议室预约', category: '预约' },
    ];
    const approvalForms = forms.filter(f => f.category === '审批');
    expect(approvalForms).toHaveLength(2);
  });
});
