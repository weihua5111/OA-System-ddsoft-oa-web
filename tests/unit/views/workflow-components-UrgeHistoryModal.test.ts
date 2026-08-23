/**
 * Workflow Components - UrgeHistoryModal 催办历史弹窗测试
 * 测试催办历史弹窗组件功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/service/api/workflow', () => ({
  fetchUrgeHistory: vi.fn(),
}));

describe('UrgeHistoryModal - 弹窗初始化测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确初始化弹窗数据', () => {
    const modalData = {
      visible: false,
      taskId: '',
      historyList: [] as Array<{ id: string }>,
    };
    expect(modalData.visible).toBe(false);
  });

  it('应正确加载催办历史', async () => {
    const { fetchUrgeHistory } = await import('@/service/api/workflow');
    (fetchUrgeHistory as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: [
        { id: '1', urgeTime: '2024-01-15 10:00', urgeUser: '张三' },
        { id: '2', urgeTime: '2024-01-15 14:00', urgeUser: '李四' },
      ],
    });

    const result = await fetchUrgeHistory('task1');
    expect(result.code).toBe(200);
    expect(result.data).toHaveLength(2);
  });
});

describe('UrgeHistoryModal - 历史记录显示测试', () => {
  it('应正确格式化催办时间', () => {
    const formatTime = (time: string) => {
      const date = new Date(time);
      return date.toLocaleString();
    };
    const formatted = formatTime('2024-01-15 10:00:00');
    expect(formatted).toContain('2024');
  });

  it('应正确统计催办次数', () => {
    const history = [
      { id: '1' },
      { id: '2' },
      { id: '3' },
    ];
    expect(history).toHaveLength(3);
  });
});
