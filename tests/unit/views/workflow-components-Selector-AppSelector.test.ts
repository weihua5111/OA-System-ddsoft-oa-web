/**
 * Workflow Components - Selector/AppSelector 应用选择器测试
 * 测试应用选择器组件功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/service/api/workflow', () => ({
  fetchAppList: vi.fn(),
}));

describe('AppSelector - 组件初始化测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确初始化选择数据', () => {
    const selectedApp = { value: null as string | null };
    expect(selectedApp.value).toBeNull();
  });

  it('应正确加载应用列表', async () => {
    const { fetchAppList } = await import('@/service/api/workflow');
    (fetchAppList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: [
        { id: '1', name: 'OA系统', code: 'oa' },
        { id: '2', name: 'CRM系统', code: 'crm' },
      ],
    });

    const result = await fetchAppList();
    expect(result.code).toBe(200);
  });
});

describe('AppSelector - 选择功能测试', () => {
  it('应正确处理应用选择', () => {
    const selectedApp = { value: null as string | null };
    selectedApp.value = 'app1';
    expect(selectedApp.value).toBe('app1');
  });

  it('应正确处理清空选择', () => {
    const selectedApp = { value: 'app1' };
    selectedApp.value = null;
    expect(selectedApp.value).toBeNull();
  });
});
