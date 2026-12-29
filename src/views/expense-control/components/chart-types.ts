// 20261229-chenweihua：费控图表数据契约（传统看板与 AI chart 块共用）。
export interface ExpComboSeries {
  name: string;
  type: 'bar' | 'line';
  values: number[];
  color?: string;
}

export type ExpBarTone = 'default' | 'primary' | 'success' | 'warning' | 'danger' | 'info';

export interface ExpBarItem {
  label: string;
  value: number;
  display?: string;
  tone?: ExpBarTone;
  sub?: string;
}

export interface ExpDonutSlice {
  label: string;
  value: number;
  color?: string;
}
