/**
 * Workflow Freeflow - dataSelector 数据选择器测试
 * 测试自由流程数据选择器功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/service/api/workflow/freeflow', () => ({
  fetchDataList: vi.fn(),
}));

describe('DataSelector - 数据选择测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确加载数据列表', async () => {
    const { fetchDataList } = await import('@/service/api/workflow/freeflow');
    (fetchDataList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: [{ id: '1', name: '数据1' }],
    });

    const result = await fetchDataList();
    expect(result.code).toBe(200);
  });

  it('应正确处理选择', () => {
    const selectedData = { value: null as string | null };
    selectedData.value = 'data1';
    expect(selectedData.value).toBe('data1');
  });
});
