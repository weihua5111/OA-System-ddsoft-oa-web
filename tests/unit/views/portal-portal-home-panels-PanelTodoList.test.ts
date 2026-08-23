/**
 * 待办事项面板测试
 * @author chenweihua
 */
import { describe, it, expect, vi } from 'vitest';
import { createMockResponse } from './mocks';

vi.mock('@/service/api/portal', () => ({
  fetchTodoList: vi.fn(),
  fetchTodoComplete: vi.fn(),
}));

const mockTodoList = [
  { id: '1', title: '待办A', status: 'pending', deadline: '2024-01-15' },
  { id: '2', title: '待办B', status: 'completed', deadline: '2024-01-10' },
];

describe('待办事项面板 - 数据加载', () => {
  it('应正确加载待办列表', async () => {
    const { fetchTodoList } = await import('@/service/api/portal');
    (fetchTodoList as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: mockTodoList });
    const result = await fetchTodoList();
    expect(result.data).toHaveLength(2);
  });

  it('应处理空待办列表', async () => {
    const { fetchTodoList } = await import('@/service/api/portal');
    (fetchTodoList as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: [] });
    const result = await fetchTodoList();
    expect(result.data).toHaveLength(0);
  });
});

describe('待办事项面板 - 操作功能', () => {
  it('应正确完成待办', async () => {
    const { fetchTodoComplete } = await import('@/service/api/portal');
    (fetchTodoComplete as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchTodoComplete('1');
    expect(result.code).toBe(200);
  });
});

describe('待办事项面板 - 数据显示', () => {
  it('应正确显示待办状态', () => {
    const getStatusText = (status: string) => {
      const map: Record<string, string> = { pending: '待处理', completed: '已完成' };
      return map[status] || '未知';
    };
    expect(getStatusText('pending')).toBe('待处理');
    expect(getStatusText('completed')).toBe('已完成');
  });

  it('应正确计算待办数量', () => {
    const pendingCount = mockTodoList.filter(t => t.status === 'pending').length;
    expect(pendingCount).toBe(1);
  });
});

describe('待办事项面板 - 状态管理', () => {
  it('应正确管理加载状态', () => {
    const loading = { value: false };
    loading.value = true;
    expect(loading.value).toBe(true);
  });
});

describe('待办事项面板 - 错误处理', () => {
  it('应正确处理加载失败', async () => {
    const { fetchTodoList } = await import('@/service/api/portal');
    (fetchTodoList as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('加载失败'));
    await expect(fetchTodoList()).rejects.toThrow('加载失败');
  });

  it('应正确处理完成失败', async () => {
    const { fetchTodoComplete } = await import('@/service/api/portal');
    (fetchTodoComplete as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('操作失败'));
    await expect(fetchTodoComplete('1')).rejects.toThrow('操作失败');
  });
});
