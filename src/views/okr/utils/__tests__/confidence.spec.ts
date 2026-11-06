/**
 * confidence.ts · 信心度映射单测
 *
 * 20261106-chenweihua：取值域改为后端 `ConfidenceEnum` 的三档小写 code
 * （on_track / at_risk / off_track）。旧的 HIGH/MEDIUM/LOW/AT_RISK 四档是前端自造的，
 * 后端只有一个 confidence 列、打卡与健康检查共用这套三档词表。
 * 仍锁住「未知值回退」分支：脏数据不能把裸 key 或 undefined 渲染到界面。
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
  it('三档中文文案与后端枚举 label 一致', () => {
    expect(confidenceLabel('on_track')).toBe('正常');
    expect(confidenceLabel('at_risk')).toBe('有风险');
    expect(confidenceLabel('off_track')).toBe('已偏航');
  });

  it('未知值回退原值，不渲染空白', () => {
    expect(confidenceLabel('WHATEVER')).toBe('WHATEVER');
  });
});

describe('confidenceColor', () => {
  it('三档色值', () => {
    expect(confidenceColor('on_track')).toBe('#3B82F6');
    expect(confidenceColor('at_risk')).toBe('#F59E0B');
    expect(confidenceColor('off_track')).toBe('#EF4444');
  });

  it('未知值回退中性灰', () => {
    expect(confidenceColor('NOPE')).toBe('#94A3B8');
  });
});

describe('isRiskConfidence', () => {
  it('at_risk 与 off_track 判为需干预，on_track 不判', () => {
    expect(isRiskConfidence('at_risk')).toBe(true);
    expect(isRiskConfidence('off_track')).toBe(true);
    expect(isRiskConfidence('on_track')).toBe(false);
    expect(isRiskConfidence('历史遗留的四档值')).toBe(false);
  });
});

describe('常量', () => {
  it('提示语明确「不参与评分」', () => {
    expect(CONFIDENCE_NO_PENALTY_HINT).toContain('不参与评分');
  });

  it('选项顺序固定为 正常→有风险→已偏航', () => {
    expect(CONFIDENCE_OPTIONS).toEqual(['on_track', 'at_risk', 'off_track']);
  });
});
