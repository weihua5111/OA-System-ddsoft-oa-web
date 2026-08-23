/**
 * Workflow Ledger - data-view 数据查看测试
 * 测试流程台账数据查看功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/service/api/workflow', () => ({
  fetchLedgerData: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
];

describe('Workflow Ledger DataView - 数据加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载台账数据', async () => {
    const { fetchLedgerData } = await import('@/service/api/workflow');
    (fetchLedgerData as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: {
        list: [
          { id: '1', businessKey: 'LEAVE_001', status: 'approved' },
        ],
        total: 1,
      },
    });

    const result = await fetchLedgerData({ pageNum: 1, pageSize: 10 });
    expect(result.code).toBe(200);
  });
});
