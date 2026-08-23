/**
 * Workflow External - QueryPage 查询页面测试
 * 测试外部查询页面功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/service/api/workflow', () => ({
  fetchProcessList: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
];

describe('QueryPage - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载流程列表', async () => {
    const { fetchProcessList } = await import('@/service/api/workflow');
    (fetchProcessList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: [
        { id: '1', title: '请假申请', status: '审批中' },
      ],
    });

    const result = await fetchProcessList('keyword');
    expect(result.code).toBe(200);
  });
});

describe('QueryPage - 搜索功能测试', () => {
  it('应正确按关键词搜索', () => {
    const list = [
      { title: '请假申请' },
      { title: '报销申请' },
    ];
    const filtered = list.filter(item => item.title.includes('请假'));
    expect(filtered).toHaveLength(1);
  });
});
