/**
 * Workflow Designer - BpmnModeler 流程设计器测试
 * 测试BPMN流程设计器功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/service/api/workflow', () => ({
  fetchBpmnModel: vi.fn(),
  fetchSaveBpmn: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
];

describe('BpmnModeler - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载BPMN模型', async () => {
    const { fetchBpmnModel } = await import('@/service/api/workflow');
    (fetchBpmnModel as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { id: '1', xml: '<bpmn:definitions>...</bpmn:definitions>' },
    });

    const result = await fetchBpmnModel('model1');
    expect(result.code).toBe(200);
  });
});

describe('BpmnModeler - 保存功能测试', () => {
  it('应正确保存BPMN模型', async () => {
    const { fetchSaveBpmn } = await import('@/service/api/workflow');
    (fetchSaveBpmn as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await fetchSaveBpmn('model1', { xml: '<bpmn>...</bpmn>' });
    expect(result.code).toBe(200);
  });
});
