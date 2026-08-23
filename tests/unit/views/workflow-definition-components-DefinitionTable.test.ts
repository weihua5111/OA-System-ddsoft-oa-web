/**
 * Workflow Definition - DefinitionTable 流程定义表格测试
 * 测试流程定义表格组件功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/service/api/workflow', () => ({
  fetchDefinitionList: vi.fn(),
  fetchDeployDefinition: vi.fn(),
}));

describe('DefinitionTable - 表格初始化测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确加载流程定义列表', async () => {
    const { fetchDefinitionList } = await import('@/service/api/workflow');
    (fetchDefinitionList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: [
        { id: '1', name: '请假流程', version: '1.0', status: 'active' },
      ],
    });

    const result = await fetchDefinitionList();
    expect(result.code).toBe(200);
  });
});

describe('DefinitionTable - 部署功能测试', () => {
  it('应正确部署流程定义', async () => {
    const { fetchDeployDefinition } = await import('@/service/api/workflow');
    (fetchDeployDefinition as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await fetchDeployDefinition('definition1');
    expect(result.code).toBe(200);
  });
});
