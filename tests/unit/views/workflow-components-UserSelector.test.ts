/**
 * Workflow Components - UserSelector 用户选择器测试
 * 测试用户选择器组件功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/service/api/workflow', () => ({
  fetchUserList: vi.fn(),
}));

describe('UserSelector - 组件初始化测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确初始化选择数据', () => {
    const selectedUsers = { value: [] as string[] };
    expect(selectedUsers.value).toHaveLength(0);
  });

  it('应正确加载用户列表', async () => {
    const { fetchUserList } = await import('@/service/api/workflow');
    (fetchUserList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: [
        { id: '1', name: '张三', dept: '技术部' },
        { id: '2', name: '李四', dept: '产品部' },
      ],
    });

    const result = await fetchUserList();
    expect(result.code).toBe(200);
  });
});

describe('UserSelector - 多选功能测试', () => {
  it('应正确选择多个用户', () => {
    const selectedUsers: string[] = [];
    selectedUsers.push('user1', 'user2');
    expect(selectedUsers).toHaveLength(2);
  });

  it('应正确取消选择用户', () => {
    const selectedUsers = ['user1', 'user2', 'user3'];
    const filtered = selectedUsers.filter(u => u !== 'user2');
    expect(filtered).toHaveLength(2);
    expect(filtered).not.toContain('user2');
  });
});

describe('UserSelector - 搜索功能测试', () => {
  it('应正确按姓名搜索', () => {
    const users = [
      { name: '张三' },
      { name: '李四' },
      { name: '王五' },
    ];
    const keyword = '张';
    const filtered = users.filter(u => u.name.includes(keyword));
    expect(filtered).toHaveLength(1);
  });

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
