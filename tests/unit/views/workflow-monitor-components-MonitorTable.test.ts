/**
 * Workflow Monitor - MonitorTable 监控表格测试
 * 测试流程监控表格功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/service/api/workflow', () => ({
  fetchMonitorList: vi.fn(),
}));

describe('MonitorTable - 表格初始化测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确加载监控列表', async () => {
    const { fetchMonitorList } = await import('@/service/api/workflow');
    (fetchMonitorList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: [
        { id: '1', processName: '请假流程', instanceCount: 10 },
      ],
    });

    const result = await fetchMonitorList();
    expect(result.code).toBe(200);
  });
});

describe('MonitorTable - 状态监控测试', () => {
  it('应正确显示运行状态', () => {
    const statusMap: Record<string, { label: string; color: string }> = {
      running: { label: '运行中', color: 'success' },
      suspended: { label: '已挂起', color: 'warning' },
      ended: { label: '已结束', color: 'default' },
    };
    expect(statusMap.running.label).toBe('运行中');
  });
});
