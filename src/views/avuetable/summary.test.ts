/**
 * 20261003-chenweihua：表格列汇总展示工具（src/views/avuetable/summary.ts）单测。
 *
 * 意图：钉死汇总行构造契约——
 * ①无汇总配置/无 summary 时整行空白，不干扰现有表格；
 * ②首个聚合列不在第一列时，第一列落「合计」标签（el-table 惯例）；
 * ③首列本身就是聚合列时前缀「合计：」避免丢值；
 * ④null/NaN 聚合值展示为空；数字不做千分位，保留库内精度。
 */
import { describe, expect, it } from 'vitest';
import { type SummaryMap, formatSummaryCell, toSummaryRow } from '@/views/avuetable/summary';

describe('formatSummaryCell', () => {
  it('null / undefined 显示为空', () => {
    expect(formatSummaryCell(null)).toBe('');
    expect(formatSummaryCell(undefined)).toBe('');
  });

  it('数字保留原始精度，不做千分位', () => {
    expect(formatSummaryCell(30)).toBe('30');
    expect(formatSummaryCell(30.5)).toBe('30.5');
    expect(formatSummaryCell(1234567.8901)).toBe('1234567.8901');
  });

  it('NaN 视为空', () => {
    expect(formatSummaryCell(Number.NaN)).toBe('');
  });

  it('字符串原样输出', () => {
    expect(formatSummaryCell('30.00')).toBe('30.00');
  });
});

describe('toSummaryRow', () => {
  const cols = [{ property: 'seq' }, { property: 'name' }, { property: 'amount' }];

  it('无 summary 时整行空白', () => {
    expect(toSummaryRow(cols, undefined)).toEqual(['', '', '']);
    expect(toSummaryRow(cols, null)).toEqual(['', '', '']);
  });

  it('summary 为空对象时整行空白', () => {
    expect(toSummaryRow(cols, {})).toEqual(['', '', '']);
  });

  it('聚合列不在首列时，第一列放「合计」标签', () => {
    const summary: SummaryMap = { amount: 300 };
    expect(toSummaryRow(cols, summary)).toEqual(['合计', '', '300']);
  });

  it('首列就是聚合列时前缀「合计：」，值不丢', () => {
    const summary: SummaryMap = { seq: 5, amount: 300 };
    expect(toSummaryRow(cols, summary)).toEqual(['合计：5', '', '300']);
  });

  it('多个聚合列同时展示', () => {
    const summary: SummaryMap = { seq: 2, name: '无', amount: null };
    const row = toSummaryRow(cols, summary);
    expect(row[0]).toBe('合计：2');
    expect(row[2]).toBe('');
  });

  it('无 property 的操作列保持空白', () => {
    const withOp = [{ property: undefined }, { property: 'amount' }];
    expect(toSummaryRow(withOp, { amount: 1.5 })).toEqual(['合计', '1.5']);
  });

  it('只有操作列的表格传空 summary 不越界', () => {
    expect(toSummaryRow([{ property: undefined }], { amount: 1 })).toEqual(['']);
  });
});
