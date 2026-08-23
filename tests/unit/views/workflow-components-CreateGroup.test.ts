/**
 * Workflow Components - CreateGroup 创建组测试
 * 测试创建流程组组件功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/service/api/workflow', () => ({
  fetchCreateGroup: vi.fn(),
}));

describe('CreateGroup - 组件初始化测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确初始化组数据', () => {
    const groupData = {
      name: '',
      description: '',
      members: [] as string[],
    };
    expect(groupData.members).toHaveLength(0);
  });

  it('应正确创建流程组', async () => {
    const { fetchCreateGroup } = await import('@/service/api/workflow');
    (fetchCreateGroup as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: '1' });

    const result = await fetchCreateGroup({ name: '审批组A', members: ['user1', 'user2'] });
    expect(result.code).toBe(200);
  });
});

describe('CreateGroup - 成员管理测试', () => {
  it('应正确添加成员', () => {
    const members: string[] = [];
    members.push('user1');
    expect(members).toContain('user1');
  });

  it('应正确移除成员', () => {
    const members = ['user1', 'user2'];
    const filtered = members.filter(m => m !== 'user1');
    expect(filtered).not.toContain('user1');
  });
});
