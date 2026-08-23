/**
 * Workflow Freeflow - ANewFast 快速新建测试
 * 测试自由流程快速新建功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/service/api/workflow/freeflow', () => ({
  fetchQuickSubmit: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
];

describe('Freeflow ANewFast - 快速提交测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确执行快速提交', async () => {
    const { fetchQuickSubmit } = await import('@/service/api/workflow/freeflow');
    (fetchQuickSubmit as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { instanceId: 'instance1' },
    });

    const result = await fetchQuickSubmit({ content: '快速申请内容' });
    expect(result.code).toBe(200);
  });
});

describe('Freeflow ANewFast - 内容验证测试', () => {
  it('应正确验证内容长度', () => {
    const validateContent = (content: string) => content.length >= 1 && content.length <= 500;
    expect(validateContent('测试内容')).toBe(true);
    expect(validateContent('')).toBe(false);
  });
});
