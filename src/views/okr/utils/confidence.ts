/**
 * OKR · 信心度辅助映射
 *
 * 20261106-chenweihua：档位改成后端 `ConfidenceEnum` 的 3 档（on_track / at_risk / off_track）。
 * 前端原先自造 4 档（HIGH/MEDIUM/LOW/AT_RISK），后端只有一个 `confidence` 列 ——
 * 界面上能选「HIGH」而存进去变成别的值，属于数据口径错误，不是样式差异。
 *
 * 信心度只用于风险识别与干预触发，不参与评分（v3.1 §M4），
 * 所以这里只给「文案 + 颜色 + 是否高风险」，不给任何算分函数。
 */
import { CONFIDENCE_COLOR, CONFIDENCE_LABEL } from '@/types/api/okr';
import type { Confidence } from '@/types/api/okr';

/** 「不惩罚」说明文案，ConfidenceTag 与打卡表单共用，避免两处措辞漂移 */
export const CONFIDENCE_NO_PENALTY_HINT = '信心度不参与评分，仅用于风险识别与干预触发';

/** 信心度枚举列表（选项渲染遍历用），顺序即「由好到坏」 */
export const CONFIDENCE_OPTIONS: Confidence[] = ['on_track', 'at_risk', 'off_track'];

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
  return confidence === 'at_risk' || confidence === 'off_track';
}
