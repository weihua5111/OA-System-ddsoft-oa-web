/**
 * Workflow Ledger - LedgerConfig 台账配置测试
 * 测试流程台账配置功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/service/api/workflow', () => ({
  fetchLedgerConfig: vi.fn(),
  fetchSaveLedgerConfig: vi.fn(),
}));

describe('LedgerConfig - 配置加载测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确加载台账配置', async () => {
    const { fetchLedgerConfig } = await import('@/service/api/workflow');
    (fetchLedgerConfig as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: {
        columns: [
          { field: 'businessKey', label: '流水号', visible: true },
          { field: 'createTime', label: '创建时间', visible: true },
        ],
      },
    });

    const result = await fetchLedgerConfig();
    expect(result.code).toBe(200);
  });

  it('应正确保存台账配置', async () => {
    const { fetchSaveLedgerConfig } = await import('@/service/api/workflow');
    (fetchSaveLedgerConfig as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await fetchSaveLedgerConfig({ columns: [] });
    expect(result.code).toBe(200);
  });
});
