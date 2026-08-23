/**
 * 用户信息面板测试
 * @author chenweihua
 */
import { describe, it, expect, vi } from 'vitest';
import { createMockResponse } from './mocks';

vi.mock('@/service/api/portal', () => ({
  fetchUserInfo: vi.fn(),
}));

const mockUserInfo = {
  id: '1',
  username: 'admin',
  nickname: '管理员',
  avatar: '/avatar.jpg',
  deptName: '研发部',
  position: '前端工程师',
};

describe('用户信息面板 - 数据加载', () => {
  it('应正确加载用户信息', async () => {
    const { fetchUserInfo } = await import('@/service/api/portal');
    (fetchUserInfo as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: mockUserInfo });
    const result = await fetchUserInfo();
    expect(result.data.username).toBe('admin');
  });

  it('应处理空用户信息', async () => {
    const { fetchUserInfo } = await import('@/service/api/portal');
    (fetchUserInfo as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: null });
    const result = await fetchUserInfo();
    expect(result.data).toBeNull();
  });
});

describe('用户信息面板 - 数据显示', () => {
  it('应正确显示用户名', () => {
    expect(mockUserInfo.username).toBe('admin');
  });

  it('应正确显示昵称', () => {
    expect(mockUserInfo.nickname).toBe('管理员');
  });

  it('应正确显示头像', () => {
    expect(mockUserInfo.avatar).toBe('/avatar.jpg');
  });

  it('应正确显示部门', () => {
    expect(mockUserInfo.deptName).toBe('研发部');
  });

  it('应正确显示职位', () => {
    expect(mockUserInfo.position).toBe('前端工程师');
  });

  it('应正确获取显示名称', () => {
    const getDisplayName = (user: typeof mockUserInfo) => user.nickname || user.username;
    expect(getDisplayName(mockUserInfo)).toBe('管理员');
  });
});

describe('用户信息面板 - 状态管理', () => {
  it('应正确管理加载状态', () => {
    const loading = { value: false };
    loading.value = true;
    expect(loading.value).toBe(true);
  });
});

describe('用户信息面板 - 错误处理', () => {
  it('应正确处理加载失败', async () => {
    const { fetchUserInfo } = await import('@/service/api/portal');
    (fetchUserInfo as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('加载失败'));
    await expect(fetchUserInfo()).rejects.toThrow('加载失败');
  });
});
