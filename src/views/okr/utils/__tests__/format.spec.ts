/**
 * format.ts · 展示格式化单测
 * 20261010-chenweihua:NaN 不得渲染到界面（PRD §1.4），故对NaN/零分母分支逐个锁死。
 */
import { describe, expect, it } from 'vitest';
import {
  PLACEHOLDER,
  ellipsis,
  formatDate,
  formatDateTime,
  formatMetricValue,
  formatPercent,
  formatRatio,
  formatSigned,
  formatWeek,
  formatWeight
} from '../format';

describe('formatRatio', () => {
  it('正常比率保留 1 位小数', () => {
    expect(formatRatio(1, 4)).toBe('25.0%');
    expect(formatRatio(3, 4, '分')).toBe('75.0分');
  });

  it('分母为 0 返回占位符而非 NaN', () => {
    expect(formatRatio(1, 0)).toBe(PLACEHOLDER);
  });
});

describe('formatPercent', () => {
  it('0-1 转百分比，可控小数位', () => {
    expect(formatPercent(0.876)).toBe('88%');
    expect(formatPercent(0.8764, 1)).toBe('87.6%');
  });

  it('NaN 返回占位符', () => {
    expect(formatPercent(Number.NaN)).toBe(PLACEHOLDER);
  });
});

describe('formatSigned', () => {
  it('正数带 +，负数保留符号，0 不加号', () => {
    expect(formatSigned(6.24)).toBe('+6.2%');
    expect(formatSigned(-3.5)).toBe('-3.5%');
    expect(formatSigned(0)).toBe('0.0%');
  });
});

describe('formatMetricValue', () => {
  it('按指标类型拼单位；整数不带小数', () => {
    expect(formatMetricValue(68, 'PERCENT')).toBe('%68');
    expect(formatMetricValue(1200, 'CURRENCY')).toBe('¥1200');
    expect(formatMetricValue(7, 'DURATION')).toBe('天7');
    expect(formatMetricValue(42, 'NUMBER')).toBe('42');
  });

  it('非整数保留 2 位；非有限数返回占位符', () => {
    expect(formatMetricValue(3.14159, 'NUMBER')).toBe('3.14');
    expect(formatMetricValue(Number.POSITIVE_INFINITY, 'NUMBER')).toBe(PLACEHOLDER);
  });
});

describe('日期类格式化', () => {
  it('日期截断到日；时间为分钟级并把 T 换成空格', () => {
    expect(formatDate('2026-07-01T09:30:00')).toBe('2026-07-01');
    expect(formatDateTime('2026-07-01T09:30:00')).toBe('2026-07-01 09:30');
  });

  it('空值返回占位符', () => {
    expect(formatDate()).toBe(PLACEHOLDER);
    expect(formatDateTime(undefined)).toBe(PLACEHOLDER);
  });

  it('周次补零两位', () => {
    expect(formatWeek('2026 Q3', 6)).toBe('2026 Q3-W06');
    expect(formatWeek('2026 Q3', 12)).toBe('2026 Q3-W12');
  });
});

describe('formatWeight', () => {
  it('权重拼 % ', () => {
    expect(formatWeight(25)).toBe('25%');
  });
});

describe('ellipsis', () => {
  it('超长截断补省略号；未超长原样返回', () => {
    expect(ellipsis('一二三四五', 3)).toBe('一二三…');
    expect(ellipsis('短', 10)).toBe('短');
  });
});
