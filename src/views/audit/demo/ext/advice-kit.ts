/**
 * 20261227：页内 AI 建议预设共享构造器（r3 深度补齐）。
 * 供 depth-advice-C01..C12.ts 复用，避免 12 个分区各自复制同一份 pa() 包装。
 * 口径：仅建议、不改业务事实；confidence 为演示态规则置信度（50–95）；basis 写明结论依据的数据口径。
 */
import type { AiAdviceData } from '../../types-grc';

export function pa(
  title: string,
  text: string,
  basis: string[],
  confidence: number,
  mode = '指标口径 + 规则引擎'
): AiAdviceData {
  return { title, text, basis, confidence, mode, actionLabel: '采纳为人工备注' };
}