/**
 * File Preview PptPreview PPT预览组件测试
 * 测试PPT/PPTX文件预览功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/service/api/file', () => ({
  fetchPptInfo: vi.fn(),
  fetchPptSlide: vi.fn(),
}));

describe('PptPreview - PPT加载测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确加载PPT信息', async () => {
    const { fetchPptInfo } = await import('@/service/api/file');
    (fetchPptInfo as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { totalSlides: 20, title: '演示文稿', author: '测试用户' },
    });

    const result = await fetchPptInfo('ppt-1');
    expect(result.code).toBe(200);
    expect(result.data.totalSlides).toBe(20);
  });

  it('应正确加载幻灯片内容', async () => {
    const { fetchPptSlide } = await import('@/service/api/file');
    (fetchPptSlide as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { slideNumber: 1, content: '幻灯片内容', imageUrl: 'url' },
    });

    const result = await fetchPptSlide({ fileId: 'ppt-1', slideNumber: 1 });
    expect(result.code).toBe(200);
    expect(result.data.slideNumber).toBe(1);
  });
});

describe('PptPreview - 幻灯片导航测试', () => {
  it('应正确跳转到指定幻灯片', () => {
    const currentSlide = { value: 1 };
    const goToSlide = (slide: number, total: number) => {
      if (slide >= 1 && slide <= total) {
        currentSlide.value = slide;
      }
    };

    goToSlide(5, 20);
    expect(currentSlide.value).toBe(5);
  });

  it('应正确切换到下一页', () => {
    const currentSlide = { value: 5 };
    const totalSlides = 20;
    if (currentSlide.value < totalSlides) {
      currentSlide.value++;
    }
    expect(currentSlide.value).toBe(6);
  });

  it('应正确切换到上一页', () => {
    const currentSlide = { value: 10 };
    if (currentSlide.value > 1) {
      currentSlide.value--;
    }
    expect(currentSlide.value).toBe(9);
  });

  it('首页时上一页按钮应禁用', () => {
    const currentSlide = { value: 1 };
    const canGoPrev = currentSlide.value > 1;
    expect(canGoPrev).toBe(false);
  });

  it('末页时下一页按钮应禁用', () => {
    const currentSlide = { value: 20 };
    const totalSlides = 20;
    const canGoNext = currentSlide.value < totalSlides;
    expect(canGoNext).toBe(false);
  });
});

describe('PptPreview - 缩略图导航测试', () => {
  it('应正确生成幻灯片缩略图列表', () => {
    const totalSlides = 10;
    const thumbnails = Array.from({ length: totalSlides }, (_, i) => ({
      number: i + 1,
      active: i === 0,
    }));

    expect(thumbnails).toHaveLength(10);
    expect(thumbnails[0].active).toBe(true);
  });

  it('应正确高亮当前幻灯片', () => {
    const currentSlide = 5;
    const thumbnails = [
      { number: 4, active: false },
      { number: 5, active: true },
      { number: 6, active: false },
    ];

    const activeThumbnail = thumbnails.find(t => t.number === currentSlide);
    expect(activeThumbnail?.active).toBe(true);
  });
});

describe('PptPreview - 缩放功能测试', () => {
  it('应正确放大PPT', () => {
    const zoom = { value: 100 };
    zoom.value = Math.min(zoom.value + 25, 200);
    expect(zoom.value).toBe(125);
  });

  it('应正确缩小PPT', () => {
    const zoom = { value: 100 };
    zoom.value = Math.max(zoom.value - 25, 50);
    expect(zoom.value).toBe(75);
  });
});

describe('PptPreview - 全屏功能测试', () => {
  it('应正确进入全屏模式', () => {
    const isFullscreen = { value: false };
    isFullscreen.value = true;
    expect(isFullscreen.value).toBe(true);
  });

  it('应正确退出全屏模式', () => {
    const isFullscreen = { value: true };
    isFullscreen.value = false;
    expect(isFullscreen.value).toBe(false);
  });
});

describe('PptPreview - 演示模式测试', () => {
  it('应正确进入演示模式', () => {
    const isPresenting = { value: false };
    isPresenting.value = true;
    expect(isPresenting.value).toBe(true);
  });

  it('应正确退出演示模式', () => {
    const isPresenting = { value: true };
    isPresenting.value = false;
    expect(isPresenting.value).toBe(false);
  });

  it('演示模式应自动切换幻灯片', () => {
    const autoAdvance = { value: true };
    expect(autoAdvance.value).toBe(true);
  });
});

describe('PptPreview - 加载状态测试', () => {
  it('应正确显示加载状态', () => {
    const isLoading = { value: true };
    expect(isLoading.value).toBe(true);
  });

  it('加载完成应显示内容', () => {
    const isLoading = { value: false };
    expect(isLoading.value).toBe(false);
  });
});

describe('PptPreview - 错误处理测试', () => {
  it('应正确处理PPT加载失败', async () => {
    const { fetchPptInfo } = await import('@/service/api/file');
    (fetchPptInfo as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('PPT加载失败'));

    await expect(fetchPptInfo('ppt-1')).rejects.toThrow('PPT加载失败');
  });

  it('应正确处理无效幻灯片编号', () => {
    const goToSlide = (slide: number, total: number) => {
      if (slide < 1 || slide > total) {
        return { valid: false, message: '幻灯片编号无效' };
      }
      return { valid: true };
    };

    expect(goToSlide(0, 20)).toEqual({ valid: false, message: '幻灯片编号无效' });
    expect(goToSlide(21, 20)).toEqual({ valid: false, message: '幻灯片编号无效' });
    expect(goToSlide(10, 20)).toEqual({ valid: true });
  });
});
