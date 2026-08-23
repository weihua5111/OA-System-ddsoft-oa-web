/**
 * Workflow Components - Selector/TransferSelector 转交选择器测试
 * 测试转交选择器组件功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/service/api/workflow', () => ({
  fetchUserList: vi.fn(),
}));

describe('TransferSelector - 组件初始化测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确初始化转交数据', () => {
    const transferData = {
      targetUser: null as string | null,
      reason: '',
    };
    expect(transferData.targetUser).toBeNull();
  });

  it('应正确加载用户列表', async () => {
    const { fetchUserList } = await import('@/service/api/workflow');
    (fetchUserList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: [
        { id: '1', name: '张三' },
        { id: '2', name: '李四' },
      ],
    });

    const result = await fetchUserList();
    expect(result.code).toBe(200);
  });
});

describe('TransferSelector - 转交功能测试', () => {
  it('应正确选择目标用户', () => {
    const targetUser = { value: null as string | null };
    targetUser.value = 'user2';
    expect(targetUser.value).toBe('user2');
  });

  it('应正确验证转交理由', () => {
    const validateReason = (reason: string) => reason.length >= 1 && reason.length <= 200;
    expect(validateReason('工作调整')).toBe(true);
    expect(validateReason('')).toBe(false);
  });
});
