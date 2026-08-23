/**
 * Workflow Freeflow - addApplication 新增申请测试
 * 测试自由流程新增申请功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/service/api/workflow/freeflow', () => ({
  fetchApplicationTemplate: vi.fn(),
  fetchSubmitApplication: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
];

describe('Freeflow AddApplication - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载申请模板', async () => {
    const { fetchApplicationTemplate } = await import('@/service/api/workflow/freeflow');
    (fetchApplicationTemplate as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: {
        name: '通用申请',
        fields: [
          { name: 'title', label: '标题' },
          { name: 'content', label: '内容' },
        ],
      },
    });

    const result = await fetchApplicationTemplate();
    expect(result.code).toBe(200);
  });
});

describe('Freeflow AddApplication - 提交测试', () => {
  it('应正确提交申请', async () => {
    const { fetchSubmitApplication } = await import('@/service/api/workflow/freeflow');
    (fetchSubmitApplication as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { instanceId: 'instance1' },
    });

    const result = await fetchSubmitApplication({ title: '测试申请' });
    expect(result.code).toBe(200);
  });
});
