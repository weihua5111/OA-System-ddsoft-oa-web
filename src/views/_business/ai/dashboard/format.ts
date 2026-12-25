/** AI 工作台展示辅助函数。20261228-chenweihua：仅做格式化与分布聚合，不含业务判断。 */
import type { AiRun, AiUsageRow } from '@/types/api/ai';
import { fmtTime, formatNumber, triggerLabel } from '../shared';

export interface ChartDatum {
  label: string;
  value: number;
}

// 20261229-chenweihua：后端长整型 calls 会以字符串下发，先转数值再聚合，避免图表里的数值参与字符串拼接后显示为 0
export function dist(rows: AiUsageRow[] | undefined): ChartDatum[] {
  const list = [...(rows ?? [])]
    .map(row => ({ label: row.name || '未命名', value: Number(row.calls) || 0 }))
    .filter(row => row.value > 0)
    .sort((a, b) => b.value - a.value);
  const top = list.slice(0, 5);
  const rest = list.slice(5).reduce((total, row) => total + row.value, 0);
  if (rest > 0) top.push({ label: '其他', value: rest });
  return top;
}

export function shortTime(value?: string | null): string {
  const text = fmtTime(value);
  return text.length > 16 ? text.slice(5, 16) : text;
}

export function runTitle(run: AiRun): string {
  const input = (run.inputText ?? '').trim();
  if (input) return input.length > 32 ? `${input.slice(0, 32)}…` : input;
  return run.agentId ? '智能体对话' : triggerLabel(run.triggerType);
}

export function runSub(run: AiRun): string {
  return `${shortTime(run.createTime)} · ${formatNumber(run.totalTokens)} Token`;
}
