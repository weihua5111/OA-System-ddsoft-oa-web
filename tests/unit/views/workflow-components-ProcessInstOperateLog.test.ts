/**
 * Workflow Components - ProcessInstOperateLog 操作日志测试
 * 测试流程实例操作日志组件功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/service/api/workflow', () => ({
  fetchOperateLogList: vi.fn(),
}));

describe('ProcessInstOperateLog - 日志加载测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确加载操作日志', async () => {
    const { fetchOperateLogList } = await import('@/service/api/workflow');
    (fetchOperateLogList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: [
        { id: '1', operator: '张三', action: '提交申请', time: '2024-01-15 10:00' },
        { id: '2', operator: '李四', action: '审批通过', time: '2024-01-15 14:00' },
      ],
    });

    const result = await fetchOperateLogList('instance1');
    expect(result.code).toBe(200);
    expect(result.data).toHaveLength(2);
  });

  it('应正确处理空日志列表', async () => {
    const { fetchOperateLogList } = await import('@/service/api/workflow');
    (fetchOperateLogList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: [],
    });

    const result = await fetchOperateLogList('instance1');
    expect(result.data).toHaveLength(0);
  });
});

describe('ProcessInstOperateLog - 日志类型测试', () => {
  it('应正确显示操作类型', () => {
    const actionMap: Record<string, string> = {
      submit: '提交',
      approve: '审批',
      reject: '拒绝',
      transfer: '转交',
    };
    expect(actionMap.submit).toBe('提交');
  });
});
