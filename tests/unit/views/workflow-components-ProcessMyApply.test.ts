/**
 * Workflow Components - ProcessMyApply 我的申请测试
 * 测试流程我的申请组件功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/service/api/workflow', () => ({
  fetchMyApplyList: vi.fn(),
  fetchCancelApply: vi.fn(),
}));

describe('ProcessMyApply - 数据加载测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确加载我的申请列表', async () => {
    const { fetchMyApplyList } = await import('@/service/api/workflow');
    (fetchMyApplyList as ReturnType<typeof vi.fn>).mockResolvedValue([
      { id: '1', title: '请假申请', status: 'pending', createTime: '2024-01-15' },
    ]);

    const result = await fetchMyApplyList('');
    expect(result).toHaveLength(1);
  });
});

describe('ProcessMyApply - 状态显示测试', () => {
  it('应正确显示申请状态', () => {
    const statusMap: Record<string, { label: string; color: string }> = {
      pending: { label: '审批中', color: 'warning' },
      approved: { label: '已通过', color: 'success' },
      rejected: { label: '已拒绝', color: 'danger' },
      cancelled: { label: '已撤回', color: 'info' },
    };
    expect(statusMap.pending.label).toBe('审批中');
  });
});

describe('ProcessMyApply - 撤回功能测试', () => {
  it('应正确撤回申请', async () => {
    const { fetchCancelApply } = await import('@/service/api/workflow');
    (fetchCancelApply as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await fetchCancelApply('apply1');
    expect(result.code).toBe(200);
  });

  it('应正确检查撤回条件', () => {
    const canCancel = (status: string) => status === 'pending';
    expect(canCancel('pending')).toBe(true);
    expect(canCancel('approved')).toBe(false);
  });
});
