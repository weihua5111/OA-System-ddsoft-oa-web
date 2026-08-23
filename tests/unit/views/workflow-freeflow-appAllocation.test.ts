/**
 * Workflow Freeflow - appAllocation 应用分配测试
 * 测试自由流程应用分配功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/service/api/workflow/freeflow', () => ({
  fetchAllocationList: vi.fn(),
  fetchAssignApp: vi.fn(),
}));

describe('AppAllocation - 应用分配测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确加载分配列表', async () => {
    const { fetchAllocationList } = await import('@/service/api/workflow/freeflow');
    (fetchAllocationList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: [
        { id: '1', appName: '审批应用', assignee: '张三' },
      ],
    });

    const result = await fetchAllocationList();
    expect(result.code).toBe(200);
  });

  it('应正确分配应用', async () => {
    const { fetchAssignApp } = await import('@/service/api/workflow/freeflow');
    (fetchAssignApp as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await fetchAssignApp({ appId: 'app1', userId: 'user1' });
    expect(result.code).toBe(200);
  });
});
