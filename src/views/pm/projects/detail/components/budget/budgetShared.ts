/**
 * 预算/费用簇共享口径（20261127-chenweihua）
 * 科目字典与后端 PmMetaApplicationService.enums.costSubjects 对齐；
 * 金额展示统一千分位；EVM 出参补 correctiveSuggestion（前端 types 未含，契约缺口已报告）。
 */
import type { PmEvmSummary } from '@/types/api/pm';

export const SUBJECT_OPTIONS = [
  { label: '人工', value: 'labor' },
  { label: '材料', value: 'material' },
  { label: '外包', value: 'outsource' },
  { label: '差旅', value: 'travel' },
  { label: '其他', value: 'other' }
];

export function subjectName(v?: string | null): string {
  return SUBJECT_OPTIONS.find(o => o.value === v)?.label || v || '其他';
}

/** 金额千分位（保留至多 2 位小数），负数原样带负号 */
export function fmtAmount(n?: number | null): string {
  return Number(n ?? 0).toLocaleString('zh-CN', { maximumFractionDigits: 2 });
}

export function fmtMoney(n?: number | null): string {
  return `¥${fmtAmount(n)}`;
}

/** summary 实际出参比 PmEvmSummary 多 correctiveSuggestion（后端 Map 出参） */
export interface EvmSummaryExt extends PmEvmSummary {
  correctiveSuggestion?: string | null;
}

export const COST_SOURCE_META: Record<string, { label: string; type: 'default' | 'info' }> = {
  manual: { label: '手工录入', type: 'default' },
  worklog: { label: '工时归集', type: 'info' }
};

export function costSourceMeta(v?: string | null): { label: string; type: 'default' | 'info' } {
  return COST_SOURCE_META[v || 'manual'] || { label: String(v), type: 'default' };
}
