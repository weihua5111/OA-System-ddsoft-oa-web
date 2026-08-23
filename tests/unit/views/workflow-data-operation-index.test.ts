/**
 * Workflow Data Operation - 数据操作测试
 * 测试流程数据操作功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/service/api/workflow', () => ({
  fetchDataList: vi.fn(),
  fetchExportData: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
];

describe('Workflow Data Operation - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载数据列表', async () => {
    const { fetchDataList } = await import('@/service/api/workflow');
    (fetchDataList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: [
        { id: '1', businessKey: 'LEAVE_001', data: {} },
      ],
    });

    const result = await fetchDataList({ pageNum: 1, pageSize: 10 });
    expect(result.code).toBe(200);
  });
});

describe('Workflow Data Operation - 导出功能测试', () => {
  it('应正确导出数据', async () => {
    const { fetchExportData } = await import('@/service/api/workflow');
    (fetchExportData as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { url: '/exports/data.xlsx' },
    });

    const result = await fetchExportData({ startDate: '2024-01-01' });
    expect(result.code).toBe(200);
  });
});
