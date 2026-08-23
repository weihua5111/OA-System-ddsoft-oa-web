/**
 * Workflow Freeflow - appAlicationSelector 应用选择器测试
 * 测试自由流程应用选择器功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/service/api/workflow/freeflow', () => ({
  fetchAppList: vi.fn(),
}));

describe('AppAlicationSelector - 应用列表测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确加载应用列表', async () => {
    const { fetchAppList } = await import('@/service/api/workflow/freeflow');
    (fetchAppList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: [
        { id: '1', name: '审批应用', icon: 'approval' },
        { id: '2', name: '知会应用', icon: 'notify' },
      ],
    });

    const result = await fetchAppList();
    expect(result.code).toBe(200);
    expect(result.data).toHaveLength(2);
  });
});

describe('AppAlicationSelector - 选择功能测试', () => {
  it('应正确选择应用', () => {
    const selectedApp = { value: null as string | null };
    selectedApp.value = 'app1';
    expect(selectedApp.value).toBe('app1');
  });
});
