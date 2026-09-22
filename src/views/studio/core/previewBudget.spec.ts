/**
 * 预览预算与基准场景单测（P1-T27-03）。
 * 20260922-chenweihua
 */

import { describe, expect, it } from 'vitest';
import type { ComponentSchema } from '../types/schema';
import { listFrameSlides } from '../utils/preview';
import {
  PREVIEW_BUDGET,
  PREVIEW_SCENARIOS,
  previewBudgetDigest,
  previewScenarioById
} from './previewBudget';
import { FRAME_BUDGET_MS } from './constants';

function synthNodes(total: number, frames: number): ComponentSchema[] {
  const out: ComponentSchema[] = [];
  for (let i = 0; i < total; i += 1) {
    const isFrame = i < frames;
    out.push({
      id: `n${i}`,
      type: isFrame ? 'frame' : 'rect',
      left: (i % 40) * 20,
      top: Math.floor(i / 40) * 20,
      width: 100,
      height: 80,
      rotate: 0,
      name: `n${i}`,
      zIndex: i,
      locked: false,
      hidden: false,
      groupId: null,
      parentId: null,
      style: {},
      radius: 0,
      opacity: 1,
      props: {}
    });
  }
  return out;
}

describe('previewBudget', () => {
  it('与文档 12 L9/L0/L4 及帧预算对齐', () => {
    expect(PREVIEW_BUDGET.firstInteractiveMs).toBe(1500);
    expect(PREVIEW_BUDGET.slideChangeMs).toBeLessThanOrEqual(Math.ceil(FRAME_BUDGET_MS));
    expect(PREVIEW_BUDGET.steadyFps).toBe(55);
    expect(PREVIEW_BUDGET.concurrentTabsSoft).toBe(8);
    expect(previewBudgetDigest()).toContain('L9≤1500ms');
  });

  it('三档基准场景可查', () => {
    expect(PREVIEW_SCENARIOS).toHaveLength(3);
    expect(previewScenarioById('S-medium').nodeCount).toBe(300);
  });

  it.each(PREVIEW_SCENARIOS.map(s => [s.id, s] as const))(
    '场景 %s：listFrameSlides 在预算内',
    (_id, scenario) => {
      const nodes = synthNodes(scenario.nodeCount, scenario.frameCount);
      const t0 = performance.now();
      let lastLen = 0;
      // 多轮压稳：避免单次噪声误伤
      for (let round = 0; round < 5; round += 1) {
        lastLen = listFrameSlides(nodes).length;
      }
      const elapsed = performance.now() - t0;
      expect(lastLen).toBe(scenario.frameCount);
      expect(elapsed).toBeLessThanOrEqual(scenario.listSlidesBudgetMs * 5 + 20);
    }
  );
});
