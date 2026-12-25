/** AI 工作台展示辅助函数。20261228-chenweihua：仅做格式化与分布聚合，不含业务判断。 */
import type { AiRun, AiUsageRow } from '@/types/api/ai';
import { fmtTime, formatNumber, triggerLabel } from '../shared';

export interface ChartDatum {
  label: string;
  value: number;
}

export function dist(rows: AiUsageRow[] | undefined): ChartDatum[] {
  const list = [...(rows ?? [])].filter(row => row.calls > 0).sort((a, b) => b.calls - a.calls);
  const top = list.slice(0, 5).map(row => ({ label: row.name || '未命名', value: row.calls }));
  const rest = list.slice(5).reduce((total, row) => total + row.calls, 0);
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
