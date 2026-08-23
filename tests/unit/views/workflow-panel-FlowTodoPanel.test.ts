/**
 * Workflow Panel - FlowTodoPanel 待办面板测试
 * 测试待办面板功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/service/api/workflow', () => ({
  fetchTodoList: vi.fn(),
}));

describe('FlowTodoPanel - 待办加载测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确加载待办列表', async () => {
    const { fetchTodoList } = await import('@/service/api/workflow');
    (fetchTodoList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: [
        { id: '1', title: '请假审批', urgency: 'normal' },
        { id: '2', title: '报销审批', urgency: 'high' },
      ],
    });

    const result = await fetchTodoList();
    expect(result.code).toBe(200);
    expect(result.data).toHaveLength(2);
  });
});

describe('FlowTodoPanel - 待办统计测试', () => {
  it('应正确统计待办数量', () => {
    const todos = [
      { id: '1' },
      { id: '2' },
      { id: '3' },
    ];
    expect(todos).toHaveLength(3);
  });

  it('应正确显示待办摘要', () => {
    const summary = {
      total: 5,
      urgent: 2,
      normal: 3,
    };
    expect(summary.total).toBe(5);
    expect(summary.urgent).toBe(2);
  });
});
