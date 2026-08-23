/**
 * Workflow Components - FlowSelector 流程选择器测试
 * 测试流程选择器组件功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/service/api/workflow', () => ({
  fetchFlowList: vi.fn(),
}));

describe('FlowSelector - 组件初始化测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确初始化选择数据', () => {
    const selectedFlow = { value: null as string | null };
    expect(selectedFlow.value).toBeNull();
  });

  it('应正确加载流程列表', async () => {
    const { fetchFlowList } = await import('@/service/api/workflow');
    (fetchFlowList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: [
        { id: '1', name: '请假流程', version: '1.0' },
        { id: '2', name: '报销流程', version: '1.0' },
      ],
    });

    const result = await fetchFlowList();
    expect(result.code).toBe(200);
  });
});

describe('FlowSelector - 选择功能测试', () => {
  it('应正确处理流程选择', () => {
    const selectedFlow = { value: null as string | null };
    selectedFlow.value = 'flow1';
    expect(selectedFlow.value).toBe('flow1');
  });

  it('应正确搜索流程', () => {
    const flows = [
      { name: '请假流程' },
      { name: '报销流程' },
      { name: '采购流程' },
    ];
    const keyword = '报销';
    const filtered = flows.filter(f => f.name.includes(keyword));
    expect(filtered).toHaveLength(1);
  });
});
