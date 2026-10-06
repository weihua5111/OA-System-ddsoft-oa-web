/**
 * 项目封面截图：参数换算与「一律 best-effort」的降级口径。
 *
 * html-to-image 是动态 import 的重库，这里整库 mock —— 用例只验证本模块的契约：
 * 什么时候不调用渲染库、什么时候返回 null、输出尺寸怎么定、视口变换有没有中和、
 * 以及「图片拉不到不能让整次截图失败」的兜底是否传下去。
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { captureCoverFile } from './coverCapture';

const { toBlobMock } = vi.hoisted(() => ({ toBlobMock: vi.fn() }));

vi.mock('html-to-image', () => ({ toBlob: toBlobMock }));

function makeEl(): HTMLElement {
  return document.createElement('div');
}

/** 取本次调用的渲染选项（toBlob(el, options) 的第二个参数） */
function lastOptions(): Record<string, unknown> {
  const call = toBlobMock.mock.calls.at(-1);
  return (call?.[1] ?? {}) as Record<string, unknown>;
}

describe('captureCoverFile', () => {
  afterEach(() => {
    toBlobMock.mockReset();
  });

  it('元素或尺寸非法时直接返回 null，不调用渲染库', async () => {
    expect(await captureCoverFile({ el: null, width: 100, height: 100 })).toBeNull();
    expect(await captureCoverFile({ el: makeEl(), width: 0, height: 100 })).toBeNull();
    expect(await captureCoverFile({ el: makeEl(), width: 100, height: 0 })).toBeNull();
    expect(await captureCoverFile({ el: makeEl(), width: 100, height: 100, targetWidth: 0 })).toBeNull();
    expect(toBlobMock).not.toHaveBeenCalled();
  });

  it('渲染成功时返回 PNG File', async () => {
    toBlobMock.mockResolvedValue(new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' }));

    const file = await captureCoverFile({ el: makeEl(), width: 1600, height: 900, targetWidth: 320 });

    expect(file).toBeInstanceOf(File);
    expect(file?.type).toBe('image/png');
    expect(file?.name).toMatch(/\.png$/);
  });

  it('渲染视口按画布逻辑尺寸定框，输出光栅精确落到目标宽度（不靠 pixelRatio 反推）', async () => {
    toBlobMock.mockResolvedValue(new Blob(['x']));

    await captureCoverFile({ el: makeEl(), width: 1600, height: 900, targetWidth: 320 });

    const options = lastOptions();
    // 渲染视口 = 画布逻辑尺寸
    expect(options.width).toBe(1600);
    expect(options.height).toBe(900);
    // 输出尺寸精确 = 目标宽 + 同比例高；pixelRatio 恒 1
    expect(options.canvasWidth).toBe(320);
    expect(options.canvasHeight).toBe(180);
    expect(options.pixelRatio).toBe(1);
  });

  it('超大画布也精确落到目标宽度（不会被比例下限放大成巨图）', async () => {
    toBlobMock.mockResolvedValue(new Blob(['x']));

    await captureCoverFile({ el: makeEl(), width: 100_000, height: 50_000, targetWidth: 320 });

    const options = lastOptions();
    expect(options.canvasWidth).toBe(320);
    expect(options.canvasHeight).toBe(160);
  });

  it('画布比目标宽度还小时不放大（避免糊 + 白耗带宽）', async () => {
    toBlobMock.mockResolvedValue(new Blob(['x']));

    await captureCoverFile({ el: makeEl(), width: 100, height: 50, targetWidth: 320 });

    expect(lastOptions().canvasWidth).toBe(100);
    expect(lastOptions().canvasHeight).toBe(50);
  });

  it('中和世界层的视口变换，避免截成「当前视口那一块」', async () => {
    toBlobMock.mockResolvedValue(new Blob(['x']));

    await captureCoverFile({ el: makeEl(), width: 800, height: 600 });

    const style = lastOptions().style as Record<string, string>;
    expect(style.transform).toBe('none');
    expect(style.transformOrigin).toBe('0 0');
  });

  it('传下图片兜底，避免单张图拉不到就让整次截图失败', async () => {
    toBlobMock.mockResolvedValue(new Blob(['x']));

    await captureCoverFile({ el: makeEl(), width: 800, height: 600 });

    const options = lastOptions();
    expect(typeof options.imagePlaceholder).toBe('string');
    expect(options.imagePlaceholder).toMatch(/^data:image\//);
    expect(typeof options.onImageErrorHandler).toBe('function');
  });

  it('渲染库返回空 blob 时返回 null', async () => {
    toBlobMock.mockResolvedValue(null);
    expect(await captureCoverFile({ el: makeEl(), width: 100, height: 100 })).toBeNull();

    toBlobMock.mockReset();
    toBlobMock.mockResolvedValue(new Blob([]));
    expect(await captureCoverFile({ el: makeEl(), width: 100, height: 100 })).toBeNull();
  });

  it('渲染库抛错时吞掉异常返回 null（封面失败不能影响保存）', async () => {
    toBlobMock.mockRejectedValue(new Error('boom'));
    expect(await captureCoverFile({ el: makeEl(), width: 100, height: 100 })).toBeNull();
  });

  describe('filter 的元素判定', () => {
    /** 取本次传给 html-to-image 的 filter */
    function lastFilter(): (node: Node) => boolean {
      return lastOptions().filter as (node: Node) => boolean;
    }

    it('文本节点必须放行且不抛错（html-to-image 遍历 childNodes，文本节点也会进 filter）', async () => {
      toBlobMock.mockResolvedValue(new Blob(['x']));
      await captureCoverFile({ el: makeEl(), width: 100, height: 100 });

      const text = document.createTextNode('hello');
      // 关键回归点：此前实现直接读 node.dataset，文本节点上会 TypeError，
      // 异常冒泡导致整次截图失败 —— 表现为「封面永远生成不出来」。
      expect(() => lastFilter()(text)).not.toThrow();
      expect(lastFilter()(text)).toBe(true);
    });

    it('排除显式标记为「不参与截图」的元素，普通元素放行', async () => {
      toBlobMock.mockResolvedValue(new Blob(['x']));
      await captureCoverFile({ el: makeEl(), width: 100, height: 100 });

      const marked = document.createElement('div');
      marked.dataset.studioNoCapture = '1';
      expect(lastFilter()(marked)).toBe(false);
      expect(lastFilter()(document.createElement('div'))).toBe(true);
    });
  });
});
