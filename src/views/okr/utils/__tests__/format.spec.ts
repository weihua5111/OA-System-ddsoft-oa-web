/**
 * format.ts · 展示格式化单测
 *
 * 20261010-chenweihua：NaN 不得渲染到界面（PRD §1.4），故对 NaN/零分母分支逐个锁死。
 * 20261106-chenweihua：单位改从 KR 的 `unit` 列取（第三、四组断言因此重写）；
 * 日期断言改用后端 `@JsonFormat` 的真实下发形态（`yyyy-MM-dd HH:mm:ss`，空格分隔，没有 T）。
 */
import { describe, expect, it } from 'vitest';
import {
  PLACEHOLDER,
  confidenceTagColor,
  ellipsis,
  formatDate,
  formatDateTime,
  formatMetricValue,
  formatPercent,
  formatRatio,
  formatScore,
  formatScoreLevel,
  formatSigned,
  formatValueRange,
  formatWeek,
  formatWeight,
  scoreLevelColor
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
  it('单位来自后端 unit 列，前缀拼接；整数不带小数', () => {
    expect(formatMetricValue(68, '%')).toBe('%68');
    expect(formatMetricValue(1200, '¥')).toBe('¥1200');
    expect(formatMetricValue(7, '天')).toBe('天7');
    expect(formatMetricValue(42, '次')).toBe('次42');
  });

  it('🔴 没配单位就只显示数值，不臆造默认单位', () => {
    expect(formatMetricValue(42)).toBe('42');
    expect(formatMetricValue(42, '')).toBe('42');
    expect(formatMetricValue(42, null)).toBe('42');
  });

  it('非整数保留 2 位；非有限数返回占位符', () => {
    expect(formatMetricValue(3.14159, '天')).toBe('天3.14');
    expect(formatMetricValue(Number.POSITIVE_INFINITY, '天')).toBe(PLACEHOLDER);
    expect(formatMetricValue(Number.NaN)).toBe(PLACEHOLDER);
  });
});

describe('formatValueRange', () => {
  it('基线 → 目标，单位只出现一次在数值前', () => {
    expect(formatValueRange(20, 80, '%')).toBe('%20 → %80');
    expect(formatValueRange(20, 80)).toBe('20 → 80');
  });
});

describe('日期类格式化', () => {
  it('日期截断到日；时间取到分钟（后端空格分隔，无 T）', () => {
    expect(formatDate('2026-07-01')).toBe('2026-07-01');
    expect(formatDate('2026-07-01 09:30:00')).toBe('2026-07-01');
    expect(formatDateTime('2026-07-01 09:30:00')).toBe('2026-07-01 09:30');
  });

  it('空值/null 返回占位符', () => {
    expect(formatDate()).toBe(PLACEHOLDER);
    expect(formatDate(null)).toBe(PLACEHOLDER);
    expect(formatDateTime(undefined)).toBe(PLACEHOLDER);
    expect(formatDateTime(null)).toBe(PLACEHOLDER);
  });

  it('周次补零两位', () => {
    expect(formatWeek('2026 Q3', 6)).toBe('2026 Q3-W06');
    expect(formatWeek('2026 Q3', 12)).toBe('2026 Q3-W12');
  });
});

describe('formatWeight', () => {
  it('后端 weight 是 0-100 的百分比数值，直接拼 %', () => {
    expect(formatWeight(25)).toBe('25%');
    expect(formatWeight(33.335)).toBe('33.34%');
  });
});

describe('formatScore / formatScoreLevel', () => {
  it('分数保留 2 位；null/undefined 返回占位符（不是 0.00）', () => {
    expect(formatScore(0.876)).toBe('0.88');
    expect(formatScore(1)).toBe('1.00');
    expect(formatScore(null)).toBe(PLACEHOLDER);
    expect(formatScore(undefined)).toBe(PLACEHOLDER);
    expect(formatScore(Number.NaN)).toBe(PLACEHOLDER);
  });

  it('档位用后端枚举的中文文案', () => {
    expect(formatScoreLevel('excellent')).toBe('达标');
    expect(formatScoreLevel('good')).toBe('基本达标');
    expect(formatScoreLevel('poor')).toBe('未达标');
    expect(formatScoreLevel(null)).toBe(PLACEHOLDER);
  });

  it('档位配色：未知档位与空档位回退中性灰', () => {
    expect(scoreLevelColor('excellent')).not.toBe(scoreLevelColor('poor'));
    expect(scoreLevelColor(null)).toBe('#94A3B8');
  });
});

describe('confidenceTagColor', () => {
  it('三档各有配色，空值回退中性灰', () => {
    expect(confidenceTagColor('on_track')).toBe('#3B82F6');
    expect(confidenceTagColor('off_track')).toBe('#EF4444');
    expect(confidenceTagColor(null)).toBe('#94A3B8');
  });
});

describe('ellipsis', () => {
  it('超长截断补省略号；未超长原样返回', () => {
    expect(ellipsis('一二三四五', 3)).toBe('一二三…');
    expect(ellipsis('短', 10)).toBe('短');
  });
});
