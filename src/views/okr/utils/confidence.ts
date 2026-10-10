/**
 * OKR · 信心度辅助映射
 *
 * 20261010-chenweihua:信心度只用于风险识别与干预触发，不参与评分（v3.1 §M4），
 * 所以这里只给「文案 + 颜色 + 是否高风险」，不给任何算分函数。
 */
import { CONFIDENCE_COLOR, CONFIDENCE_LABEL } from '@/types/api/okr';
import type { Confidence } from '@/types/api/okr';

/** 「不惩罚」说明文案，ConfidenceTag 与打卡表单共用，避免两处措辞漂移 */
export const CONFIDENCE_NO_PENALTY_HINT = '信心度不参与评分，仅用于风险识别与干预触发';

/** 信心度枚举列表（选项渲染遍历用） */
export const CONFIDENCE_OPTIONS: Confidence[] = ['HIGH', 'MEDIUM', 'LOW', 'AT_RISK'];

/** 查文案，未知值回退原值 */
export function confidenceLabel(confidence: string): string {
  return CONFIDENCE_LABEL[confidence as Confidence] ?? confidence;
}

/** 查颜色，未知值回退中性灰（与 StatusBadge 的未知状态同策略） */
export function confidenceColor(confidence: string): string {
  return CONFIDENCE_COLOR[confidence as Confidence] ?? '#94A3B8';
}

/** 是否为需干预的高风险信心度 */
export function isRiskConfidence(confidence: string): boolean {
  return confidence === 'LOW' || confidence === 'AT_RISK';
}
