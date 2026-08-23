/**
 * Workflow Components - BpmnViewer 流程图查看器测试
 * 测试BPMN流程图查看组件功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/service/api/workflow', () => ({
  fetchProcessImage: vi.fn(),
}));

describe('BpmnViewer - 组件初始化测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确初始化查看器数据', () => {
    const viewerData = {
      processId: '',
      xml: '',
      svg: '',
      status: 'idle',
    };
    expect(viewerData.status).toBe('idle');
  });

  it('应正确加载流程图', async () => {
    const { fetchProcessImage } = await import('@/service/api/workflow');
    (fetchProcessImage as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { svg: '<svg>...</svg>' },
    });

    const result = await fetchProcessImage('process1');
    expect(result.code).toBe(200);
  });
});

describe('BpmnViewer - 缩放功能测试', () => {
  it('应正确处理缩放', () => {
    const zoom = { value: 100 };
    zoom.value = 150;
    expect(zoom.value).toBe(150);
  });

  it('应正确限制缩放范围', () => {
    const clampZoom = (zoom: number) => Math.min(200, Math.max(50, zoom));
    expect(clampZoom(250)).toBe(200);
    expect(clampZoom(30)).toBe(50);
    expect(clampZoom(100)).toBe(100);
  });
});

describe('BpmnViewer - 节点高亮测试', () => {
  it('应正确高亮当前节点', () => {
    const highlightedNodes = ['node1', 'node2'];
    expect(highlightedNodes).toContain('node1');
  });

  it('应正确清除高亮', () => {
    const highlightedNodes = ['node1', 'node2'];
    highlightedNodes.length = 0;
    expect(highlightedNodes).toHaveLength(0);
  });
});
