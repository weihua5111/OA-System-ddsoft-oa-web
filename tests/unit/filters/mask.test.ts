/**
 * Mask Filter 单元测试
 * 测试 src/views/design/extension/filters/mask.ts 中的 Mask 滤镜类
 * @author chenweihua
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * ==================== 导入被测模块 ====================
 */

import { Mask, isWebGLPipelineState } from '@/views/design/extension/filters/mask';

/**
 * ==================== Mock Fabric 模块 ====================
 */

// Mock fabric 模块
vi.mock('fabric', () => ({
  filters: {
    BaseFilter: class BaseFilter {
      type = 'BaseFilter';
      constructor(_options: Record<string, any> = {}) {}
    }
  },
  TWebGLPipelineState: {},
  T2DPipelineState: {},
  util: {
    createCanvasElement: () => {
      const canvas = {
        width: 0,
        height: 0,
        getContext: () => ({
          drawImage: vi.fn(),
          getImageData: vi.fn(() => ({ data: new Uint8ClampedArray(4) })),
          putImageData: vi.fn(),
          clearRect: vi.fn()
        })
      };
      return canvas;
    }
  },
  classRegistry: {
    setClass: vi.fn()
  }
}));

/**
 * ==================== 测试数据 ====================
 */

interface TWebGLPipelineState {
  webgl: Record<string, any>;
  sourceWidth?: number;
  sourceHeight?: number;
  passes?: number;
}

interface T2DPipelineState {
  canvasEl: HTMLCanvasElement;
  ctx?: CanvasRenderingContext2D;
  imageData?: ImageData;
}

interface MockMaskOptions {
  mask?: {
    _originalElement?: HTMLImageElement;
    width?: number;
    height?: number;
  };
  channel?: number;
}

/**
 * ==================== 辅助函数 ====================
 */

/**
 * 创建模拟的 Canvas Element
 */
function createMockCanvasElement(
  width: number = 100,
  height: number = 100,
  mockContext: boolean = true
): HTMLCanvasElement & { _mockContext?: any; _imageData?: Uint8ClampedArray } {
  const imageData = new Uint8ClampedArray(width * height * 4);
  const mockCtx = {
    drawImage: vi.fn(),
    getImageData: vi.fn(() => ({ data: imageData })),
    putImageData: vi.fn(),
    clearRect: vi.fn()
  };

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  (canvas as any)._mockContext = mockCtx;
  (canvas as any)._imageData = imageData;

  if (mockContext) {
    vi.spyOn(canvas, 'getContext').mockReturnValue(mockCtx as any);
  }

  return canvas as HTMLCanvasElement & { _mockContext?: any; _imageData?: Uint8ClampedArray };
}

/**
 * 创建模拟的 Mask 元素
 */
function createMockMaskElement(width: number = 100, height: number = 100, channelData?: number[]): HTMLImageElement {
  const img = document.createElement('img');
  img.width = width;
  img.height = height;
  (img as any)._channelData = channelData || Array(width * height * 4).fill(255);
  return img;
}

/**
 * ==================== isWebGLPipelineState 测试 ====================
 */
describe('isWebGLPipelineState', () => {
  it('应该正确识别 WebGL 状态对象', () => {
    const webglState = { webgl: { context: {} } } as any;
    expect(isWebGLPipelineState(webglState)).toBe(true);
  });

  it('应该正确识别非 WebGL 状态对象', () => {
    const canvasState = { canvasEl: document.createElement('canvas') } as any;
    expect(isWebGLPipelineState(canvasState)).toBe(false);
  });

  it('应该正确处理空对象', () => {
    const emptyState = {} as any;
    expect(isWebGLPipelineState(emptyState)).toBe(false);
  });

  it('应该正确处理带有 webgl 为 undefined 的对象', () => {
    const stateWithUndefined = { webgl: undefined } as any;
    expect(isWebGLPipelineState(stateWithUndefined)).toBe(false);
  });

  it('应该正确处理带有 webgl 为 null 的对象', () => {
    // 实际代码只检查 undefined，所以 null 被认为是有效的 webgl 对象
    const stateWithNull = { webgl: null } as any;
    expect(isWebGLPipelineState(stateWithNull)).toBe(true);
  });

  it('应该正确处理带有额外属性的 WebGL 状态', () => {
    const webglState = {
      webgl: { context: {} },
      sourceWidth: 800,
      sourceHeight: 600,
      passes: 1
    } as any;
    expect(isWebGLPipelineState(webglState)).toBe(true);
  });

  it('应该正确处理只有 canvasEl 属性的对象', () => {
    const canvasState = {
      canvasEl: document.createElement('canvas'),
      ctx: {}
    } as any;
    expect(isWebGLPipelineState(canvasState)).toBe(false);
  });
});

/**
 * ==================== Mask 构造函数测试 ====================
 */
describe('Mask 构造函数', () => {
  it('应该正确创建 Mask 实例', () => {
    const options: MockMaskOptions = {
      mask: createMockMaskElement(100, 100),
      channel: 0
    };
    const mask = new Mask(options);
    expect(mask).toBeInstanceOf(Mask);
    // 验证实例属性
    expect(mask.mask).toBeDefined();
    expect(mask.channel).toBe(0);
  });

  it('应该正确设置 mask 属性', () => {
    const mockMask = createMockMaskElement(100, 100);
    const options: MockMaskOptions = { mask: mockMask };
    const mask = new Mask(options);
    expect(mask.mask).toBe(mockMask);
  });

  it('应该正确设置 channel 属性 - 有效值', () => {
    const validChannels = [0, 1, 2, 4];
    validChannels.forEach(channel => {
      const mask = new Mask({ channel });
      expect(mask.channel).toBe(channel);
    });
  });

  it('应该正确设置 channel 属性 - 无效值时默认为 0', () => {
    const invalidChannels = [-1, 3, 5, 10, 100];
    invalidChannels.forEach(channel => {
      const mask = new Mask({ channel });
      expect(mask.channel).toBe(0);
    });
  });

  it('应该正确处理没有 channel 参数的情况', () => {
    const mask = new Mask({});
    expect(mask.channel).toBe(0);
  });

  it('应该正确处理 mask 为 undefined 的情况', () => {
    const mask = new Mask({});
    expect(mask.mask).toBeUndefined();
  });
});

/**
 * ==================== Mask.applyTo 2D 渲染测试 ====================
 */
describe('Mask.applyTo 2D 渲染', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应该正确处理没有 mask 的情况', () => {
    const mask = new Mask({});
    const canvas = createMockCanvasElement(100, 100);
    const state: T2DPipelineState = { canvasEl: canvas };

    mask.applyTo(state as any);

    // 没有 mask 时应该直接返回，不进行任何操作
    expect(canvas.getContext('2d')?.getImageData).not.toHaveBeenCalled();
  });

  it('应该正确处理没有 canvasEl 的情况', () => {
    const mockMask = createMockMaskElement(100, 100);
    const mask = new Mask({ mask: mockMask });
    const state = {} as T2DPipelineState;

    // 实际代码会尝试访问 canvasEl.getContext，canvasEl 为 undefined 时会抛出错误
    expect(() => mask.applyTo(state)).toThrow();
  });

  it('应该正确处理 canvas.getContext 返回 null 的情况', () => {
    const mockMask = createMockMaskElement(100, 100);
    const mask = new Mask({ mask: mockMask });
    const canvas = document.createElement('canvas') as HTMLCanvasElement & {
      _mockContext?: any;
    };
    canvas.width = 100;
    canvas.height = 100;
    vi.spyOn(canvas, 'getContext').mockReturnValue(null);
    const state: T2DPipelineState = { canvasEl: canvas };

    // 不应该抛出错误
    expect(() => mask.applyTo(state)).not.toThrow();
  });

  it('应该正确应用不同通道的 mask', () => {
    // 创建带有特定通道数据的 mask
    const channelData = Array.from({ length: 100 * 100 * 4 }).fill(0);
    // 设置红色通道为 128
    for (let i = 0; i < channelData.length; i += 4) {
      channelData[i] = 128; // R 通道
      channelData[i + 1] = 64; // G 通道
      channelData[i + 2] = 32; // B 通道
      channelData[i + 3] = 255; // A 通道
    }

    const mockMask = createMockMaskElement(100, 100, channelData);
    const mask = new Mask({ mask: mockMask, channel: 0 }); // R 通道

    const canvas = createMockCanvasElement(100, 100);
    const state: T2DPipelineState = { canvasEl: canvas };

    mask.applyTo(state as any);

    // 验证 putImageData 被调用
    expect(canvas._mockContext.putImageData).toHaveBeenCalled();
  });

  it('应该正确处理通道 1 (G 通道)', () => {
    const channelData = Array.from({ length: 100 * 100 * 4 }).fill(0);
    for (let i = 0; i < channelData.length; i += 4) {
      channelData[i] = 50;
      channelData[i + 1] = 200;
      channelData[i + 2] = 100;
      channelData[i + 3] = 255;
    }

    const mockMask = createMockMaskElement(100, 100, channelData);
    const mask = new Mask({ mask: mockMask, channel: 1 }); // G 通道

    const canvas = createMockCanvasElement(100, 100);
    const state: T2DPipelineState = { canvasEl: canvas };

    mask.applyTo(state as any);
    expect(canvas._mockContext.putImageData).toHaveBeenCalled();
  });

  it('应该正确处理通道 2 (B 通道)', () => {
    const channelData = Array.from({ length: 100 * 100 * 4 }).fill(0);
    for (let i = 0; i < channelData.length; i += 4) {
      channelData[i] = 50;
      channelData[i + 1] = 100;
      channelData[i + 2] = 200;
      channelData[i + 3] = 255;
    }

    const mockMask = createMockMaskElement(100, 100, channelData);
    const mask = new Mask({ mask: mockMask, channel: 2 }); // B 通道

    const canvas = createMockCanvasElement(100, 100);
    const state: T2DPipelineState = { canvasEl: canvas };

    mask.applyTo(state as any);
    expect(canvas._mockContext.putImageData).toHaveBeenCalled();
  });

  it('应该正确处理通道 4 (A 通道)', () => {
    const channelData = Array.from({ length: 100 * 100 * 4 }).fill(0);
    for (let i = 0; i < channelData.length; i += 4) {
      channelData[i] = 50;
      channelData[i + 1] = 100;
      channelData[i + 2] = 150;
      channelData[i + 3] = 200;
    }

    const mockMask = createMockMaskElement(100, 100, channelData);
    const mask = new Mask({ mask: mockMask, channel: 4 }); // A 通道

    const canvas = createMockCanvasElement(100, 100);
    const state: T2DPipelineState = { canvasEl: canvas };

    mask.applyTo(state as any);
    expect(canvas._mockContext.putImageData).toHaveBeenCalled();
  });
});

/**
 * ==================== Mask WebGL 渲染测试 ====================
 */
describe('Mask.applyTo WebGL 渲染', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应该正确处理 WebGL 状态对象', () => {
    const mockMask = createMockMaskElement(100, 100);
    const mask = new Mask({ mask: mockMask });
    const state: TWebGLPipelineState = { webgl: {} };

    // WebGL 状态下应该不报错执行
    expect(() => mask.applyTo(state as any)).not.toThrow();
  });

  it('应该正确处理带完整属性的 WebGL 状态', () => {
    const mockMask = createMockMaskElement(100, 100);
    const mask = new Mask({ mask: mockMask });
    const state: TWebGLPipelineState = {
      webgl: { context: {} },
      sourceWidth: 800,
      sourceHeight: 600,
      passes: 0
    };

    expect(() => mask.applyTo(state as any)).not.toThrow();
  });

  it('没有 mask 时 WebGL 状态应该直接返回', () => {
    const mask = new Mask({});
    const state: TWebGLPipelineState = { webgl: {} };

    // 没有 mask 时不报错
    expect(() => mask.applyTo(state as any)).not.toThrow();
  });
});

/**
 * ==================== Mask 边界条件测试 ====================
 */
describe('Mask 边界条件', () => {
  it('应该处理极大尺寸的 canvas', () => {
    const mockMask = createMockMaskElement(1000, 1000);
    const mask = new Mask({ mask: mockMask });
    const canvas = createMockCanvasElement(1000, 1000);
    const state: T2DPipelineState = { canvasEl: canvas };

    expect(() => mask.applyTo(state as any)).not.toThrow();
  });

  it('应该处理极小尺寸的 canvas', () => {
    const mockMask = createMockMaskElement(1, 1);
    const mask = new Mask({ mask: mockMask });
    const canvas = createMockCanvasElement(1, 1);
    const state: T2DPipelineState = { canvasEl: canvas };

    expect(() => mask.applyTo(state as any)).not.toThrow();
  });

  it('应该处理 mask 尺寸与 canvas 尺寸不匹配的情况', () => {
    const mockMask = createMockMaskElement(50, 50);
    const mask = new Mask({ mask: mockMask });
    const canvas = createMockCanvasElement(100, 100);
    const state: T2DPipelineState = { canvasEl: canvas };

    // 应该自动处理尺寸不匹配
    expect(() => mask.applyTo(state as any)).not.toThrow();
  });

  it('应该处理 mask 没有 _originalElement 的情况', () => {
    const mockMask = { width: 100, height: 100 } as any;
    const mask = new Mask({ mask: mockMask });
    const canvas = createMockCanvasElement(100, 100);
    const state: T2DPipelineState = { canvasEl: canvas };

    expect(() => mask.applyTo(state as any)).not.toThrow();
  });
});
