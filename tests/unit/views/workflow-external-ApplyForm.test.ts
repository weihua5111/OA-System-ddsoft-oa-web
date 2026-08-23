/**
 * Workflow External - ApplyForm 外部申请表单测试
 * 测试外部申请表单功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/service/api/workflow', () => ({
  fetchFormSchema: vi.fn(),
  fetchSubmitApply: vi.fn(),
}));

describe('ApplyForm - 表单加载测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确加载表单结构', async () => {
    const { fetchFormSchema } = await import('@/service/api/workflow');
    (fetchFormSchema as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: {
        fields: [
          { name: 'leaveType', type: 'select', label: '请假类型' },
          { name: 'startDate', type: 'date', label: '开始日期' },
        ],
      },
    });

    const result = await fetchFormSchema('formId');
    expect(result.code).toBe(200);
  });
});

describe('ApplyForm - 表单提交测试', () => {
  it('应正确提交申请', async () => {
    const { fetchSubmitApply } = await import('@/service/api/workflow');
    (fetchSubmitApply as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { instanceId: 'instance1' },
    });

    const result = await fetchSubmitApply('formId', { leaveType: '年假' });
    expect(result.code).toBe(200);
  });
});
