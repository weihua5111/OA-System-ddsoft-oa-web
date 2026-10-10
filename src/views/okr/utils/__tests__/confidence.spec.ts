/**
 * confidence.ts · 信心度映射单测
 * 20261010-chenweihua:锁住「未知枚举回退」分支，避免脏数据把裸 key 渲染到界面。
 */
import { describe, expect, it } from 'vitest';
import {
  CONFIDENCE_NO_PENALTY_HINT,
  CONFIDENCE_OPTIONS,
  confidenceColor,
  confidenceLabel,
  isRiskConfidence
} from '../confidence';

describe('confidenceLabel', () => {
  it('四档中文文案', () => {
    expect(confidenceLabel('HIGH')).toBe('信心高');
    expect(confidenceLabel('MEDIUM')).toBe('信心中');
    expect(confidenceLabel('LOW')).toBe('信心低');
    expect(confidenceLabel('AT_RISK')).toBe('有风险');
  });

  it('未知值回退原值', () => {
    expect(confidenceLabel('WHATEVER')).toBe('WHATEVER');
  });
});

describe('confidenceColor', () => {
  it('四档色值', () => {
    expect(confidenceColor('HIGH')).toBe('#3B82F6');
    expect(confidenceColor('MEDIUM')).toBe('#8B5CF6');
    expect(confidenceColor('LOW')).toBe('#F59E0B');
    expect(confidenceColor('AT_RISK')).toBe('#EF4444');
  });

  it('未知值回退中性灰', () => {
    expect(confidenceColor('NOPE')).toBe('#94A3B8');
  });
});

describe('isRiskConfidence', () => {
  it('LOW 与 AT_RISK 判为需干预', () => {
    expect(isRiskConfidence('LOW')).toBe(true);
    expect(isRiskConfidence('AT_RISK')).toBe(true);
    expect(isRiskConfidence('HIGH')).toBe(false);
    expect(isRiskConfidence('MEDIUM')).toBe(false);
  });
});

describe('常量', () => {
  it('提示语明确「不参与评分」', () => {
    expect(CONFIDENCE_NO_PENALTY_HINT).toContain('不参与评分');
  });

  it('选项顺序固定为 高→中→低→风险', () => {
    expect(CONFIDENCE_OPTIONS).toEqual(['HIGH', 'MEDIUM', 'LOW', 'AT_RISK']);
  });
});
