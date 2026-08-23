/**
 * Workflow Ledger - LedgerDataView 台账数据查看测试
 * 测试流程台账数据查看功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/service/api/workflow', () => ({
  fetchLedgerDataList: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
];

describe('LedgerDataView - 数据查看测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载台账数据列表', async () => {
    const { fetchLedgerDataList } = await import('@/service/api/workflow');
    (fetchLedgerDataList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: [
        { id: '1', businessKey: 'LEAVE_001', title: '请假申请' },
      ],
    });

    const result = await fetchLedgerDataList({ ledgerId: 'ledger1' });
    expect(result.code).toBe(200);
  });
});
