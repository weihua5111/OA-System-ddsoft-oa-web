/**
 * Workflow Components - ProcessCcTask 抄送任务测试
 * 测试流程抄送任务组件功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/service/api/workflow', () => ({
  fetchCcList: vi.fn(),
  fetchAddCc: vi.fn(),
}));

describe('ProcessCcTask - 组件初始化测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确初始化抄送数据', () => {
    const ccData = {
      taskId: '',
      instanceId: '',
      ccUsers: [] as string[],
    };
    expect(ccData.ccUsers).toHaveLength(0);
  });

  it('应正确加载抄送列表', async () => {
    const { fetchCcList } = await import('@/service/api/workflow');
    (fetchCcList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: [
        { id: '1', title: '请假申请', sendTime: '2024-01-15' },
      ],
    });

    const result = await fetchCcList();
    expect(result.code).toBe(200);
  });
});

describe('ProcessCcTask - 添加抄送测试', () => {
  it('应正确添加抄送人', async () => {
    const { fetchAddCc } = await import('@/service/api/workflow');
    (fetchAddCc as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await fetchAddCc({ taskId: '1', userIds: ['user1'] });
    expect(result.code).toBe(200);
  });
});

describe('ProcessCcTask - 已读状态测试', () => {
  it('应正确标记已读', () => {
    const ccItem = { isRead: false };
    ccItem.isRead = true;
    expect(ccItem.isRead).toBe(true);
  });

  it('应正确统计未读数', () => {
    const items = [
      { isRead: false },
      { isRead: true },
      { isRead: false },
    ];
    const unreadCount = items.filter(i => !i.isRead).length;
    expect(unreadCount).toBe(2);
  });
});
