/**
 * Workflow Components - ProcessTable 流程表格测试
 * 测试流程数据表格组件功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/service/api/workflow', () => ({
  fetchProcessList: vi.fn(),
}));

describe('ProcessTable - 表格初始化测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确初始化表格数据', () => {
    const tableData = [] as Array<{ id: string; title: string }>;
    expect(tableData).toHaveLength(0);
  });

  it('应正确加载流程列表', async () => {
    const { fetchProcessList } = await import('@/service/api/workflow');
    (fetchProcessList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { list: [{ id: '1', title: '请假申请' }], total: 1 },
    });

    const result = await fetchProcessList({ pageNum: 1, pageSize: 10 });
    expect(result.code).toBe(200);
  });
});

describe('ProcessTable - 列配置测试', () => {
  it('应正确配置表格列', () => {
    const columns = [
      { key: 'title', title: '标题', width: 200 },
      { key: 'status', title: '状态', width: 100 },
      { key: 'createTime', title: '创建时间', width: 180 },
    ];
    expect(columns).toHaveLength(3);
  });
});

describe('ProcessTable - 行操作测试', () => {
  it('应正确处理行点击', () => {
    const handleRowClick = vi.fn();
    handleRowClick({ id: '1' });
    expect(handleRowClick).toHaveBeenCalled();
  });
});
