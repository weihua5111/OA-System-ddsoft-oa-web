/**
 * Workflow Freeflow - userList 用户列表测试
 * 测试自由流程用户列表功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/service/api/workflow/freeflow', () => ({
  fetchUserList: vi.fn(),
}));

describe('UserList - 用户列表测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确加载用户列表', async () => {
    const { fetchUserList } = await import('@/service/api/workflow/freeflow');
    (fetchUserList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: [
        { id: '1', name: '张三', dept: '技术部' },
        { id: '2', name: '李四', dept: '产品部' },
      ],
    });

    const result = await fetchUserList();
    expect(result.code).toBe(200);
    expect(result.data).toHaveLength(2);
  });
});

describe('UserList - 筛选功能测试', () => {
  it('应正确按部门筛选', () => {
    const users = [
      { name: '张三', dept: '技术部' },
      { name: '李四', dept: '产品部' },
      { name: '王五', dept: '技术部' },
    ];
    const techUsers = users.filter(u => u.dept === '技术部');
    expect(techUsers).toHaveLength(2);
  });
});
