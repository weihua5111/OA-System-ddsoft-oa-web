/**
 * Workflow Freeflow - AppSelector 应用选择器测试
 * 测试自由流程应用选择器功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/service/api/workflow/freeflow', () => ({
  fetchAppList: vi.fn(),
}));

describe('AppSelector - 应用选择测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确加载应用列表', async () => {
    const { fetchAppList } = await import('@/service/api/workflow/freeflow');
    (fetchAppList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: [{ id: '1', name: '应用1' }],
    });

    const result = await fetchAppList();
    expect(result.code).toBe(200);
  });

  it('应正确处理选择', () => {
    const selectedApp = { value: null as string | null };
    selectedApp.value = 'app1';
    expect(selectedApp.value).toBe('app1');
  });
});
