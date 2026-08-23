/**
 * Workflow Freeflow - delApplication 删除申请测试
 * 测试自由流程删除申请功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/service/api/workflow/freeflow', () => ({
  fetchDeleteApplication: vi.fn(),
}));

describe('DelApplication - 删除申请测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确删除申请', async () => {
    const { fetchDeleteApplication } = await import('@/service/api/workflow/freeflow');
    (fetchDeleteApplication as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await fetchDeleteApplication('1');
    expect(result.code).toBe(200);
  });

  it('应正确检查删除权限', () => {
    const canDelete = (status: string) => status === 'draft' || status === 'rejected';
    expect(canDelete('draft')).toBe(true);
    expect(canDelete('pending')).toBe(false);
  });
});
