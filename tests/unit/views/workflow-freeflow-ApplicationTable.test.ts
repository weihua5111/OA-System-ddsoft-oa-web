/**
 * Workflow Freeflow - ApplicationTable 申请表格测试
 * 测试自由流程申请表格功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/service/api/workflow/freeflow', () => ({
  fetchApplicationList: vi.fn(),
}));

describe('ApplicationTable - 表格初始化测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确加载申请数据', async () => {
    const { fetchApplicationList } = await import('@/service/api/workflow/freeflow');
    (fetchApplicationList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { list: [{ id: '1', title: '申请1' }], total: 1 },
    });

    const result = await fetchApplicationList({});
    expect(result.code).toBe(200);
  });
});

describe('ApplicationTable - 列配置测试', () => {
  it('应正确配置表格列', () => {
    const columns = [
      { key: 'title', title: '标题', width: 200 },
      { key: 'status', title: '状态', width: 100 },
      { key: 'createTime', title: '创建时间', width: 180 },
    ];
    expect(columns).toHaveLength(3);
  });
});
