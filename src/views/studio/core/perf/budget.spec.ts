/**
 * 规模阈值成本模型单测。
 *
 * 核心约定：scale=1 时三个阈值必须与 core/constants 的既有常量**逐字相等** ——
 * 这是「本次引入成本模型但不改变任何运行时行为」的保证。一旦有人改了推导公式
 * 或常量值，这条断言会立刻失败，防止零行为变更的承诺被悄悄破坏。
 * 20261006-chenweihua
 */
import { describe, expect, it } from 'vitest';
import { BOOL_WORKER_POINT_LIMIT, SERIALIZE_WORKER_THRESHOLD, VIEWPORT_CULL_THRESHOLD } from '../constants';
import { boolWorkerPointLimit, cullThreshold, overlayRepaintIntervalMs, serializeWorkerThreshold } from './budget';

describe('budget 推导值与既有常量一致（零行为变更承诺）', () => {
  it('scale=1 时逐字相等', () => {
    expect(cullThreshold(1)).toBe(VIEWPORT_CULL_THRESHOLD);
    expect(serializeWorkerThreshold(1)).toBe(SERIALIZE_WORKER_THRESHOLD);
    expect(boolWorkerPointLimit()).toBe(BOOL_WORKER_POINT_LIMIT);
  });
  it('scale 越小阈值越小，且不越界', () => {
    expect(cullThreshold(0.5)).toBeLessThan(cullThreshold(1));
    expect(cullThreshold(0.01)).toBeGreaterThanOrEqual(32);
    expect(serializeWorkerThreshold(0.01)).toBeGreaterThanOrEqual(64);
  });
  it('scale 越大阈值越大', () => {
    expect(cullThreshold(2)).toBeGreaterThan(cullThreshold(1));
  });
  it('覆盖层重绘间隔：单人小文档为 0，随规模与并发递增', () => {
    expect(overlayRepaintIntervalMs(100, 1)).toBe(0);
    expect(overlayRepaintIntervalMs(600, 1)).toBe(33);
    expect(overlayRepaintIntervalMs(100, 6)).toBe(100);
    expect(overlayRepaintIntervalMs(3000, 6)).toBe(100);
  });
});
