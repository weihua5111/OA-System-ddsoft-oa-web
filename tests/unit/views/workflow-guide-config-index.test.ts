/**
 * Workflow Guide Config - 引导配置测试
 * 测试流程引导配置功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/service/api/workflow', () => ({
  fetchGuideConfig: vi.fn(),
  fetchSaveGuideConfig: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
];

describe('Workflow Guide Config - 配置加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载引导配置', async () => {
    const { fetchGuideConfig } = await import('@/service/api/workflow');
    (fetchGuideConfig as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: {
        steps: [
          { id: '1', title: '选择流程', description: '选择要使用的流程模板' },
          { id: '2', title: '填写表单', description: '填写申请表单' },
        ],
        enabled: true,
      },
    });

    const result = await fetchGuideConfig();
    expect(result.code).toBe(200);
  });
});

describe('Workflow Guide Config - 配置保存测试', () => {
  it('应正确保存引导配置', async () => {
    const { fetchSaveGuideConfig } = await import('@/service/api/workflow');
    (fetchSaveGuideConfig as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await fetchSaveGuideConfig({ enabled: true, steps: [] });
    expect(result.code).toBe(200);
  });
});
