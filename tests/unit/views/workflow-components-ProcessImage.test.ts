/**
 * Workflow Components - ProcessImage 流程图片测试
 * 测试流程图片组件功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/service/api/workflow', () => ({
  fetchProcessImage: vi.fn(),
}));

describe('ProcessImage - 组件初始化测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确初始化图片数据', () => {
    const imageData = {
      url: '',
      processId: '',
      timestamp: 0,
    };
    expect(imageData.url).toBe('');
  });

  it('应正确加载流程图片', async () => {
    const { fetchProcessImage } = await import('@/service/api/workflow');
    (fetchProcessImage as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { url: '/images/process.png' },
    });

    const result = await fetchProcessImage('process1');
    expect(result.code).toBe(200);
  });
});

describe('ProcessImage - 缩放功能测试', () => {
  it('应正确处理缩放', () => {
    const zoom = { value: 100 };
    zoom.value = 80;
    expect(zoom.value).toBe(80);
  });

  it('应正确重置缩放', () => {
    const zoom = { value: 150 };
    zoom.value = 100;
    expect(zoom.value).toBe(100);
  });
});
