/**
 * 质量检查总扫描：聚合命名 / 溢出 / 对比度 / 结构（P2-T37-01）。
 * 20260923-chenweihua
 */

import { NAMING_REASON_LABEL, scanNaming } from '../namingLint';
import { TEXT_OVERFLOW_REASON_LABEL, scanTextOverflow } from '../textOverflowLint';
import { scanContrast } from './scanContrast';
import { scanStructure } from './scanStructure';
import type { QualityIssue, QualityRuleId, QualityScanPage, QualitySettings } from './types';
import { normalizeQualitySettings } from './types';

export type { QualityIssue, QualityRuleId, QualityScanPage, QualityScanNode, QualitySettings } from './types';
export { DEFAULT_QUALITY_SETTINGS, normalizeQualitySettings, scoreQuality } from './types';
export { QUALITY_RULE_LABEL } from './types';
export { COLOR_BLIND_OPTIONS, COLOR_BLIND_SVG_DEFS, colorBlindCssFilter, type ColorBlindMode } from './colorBlind';
export { TOUCH_MIN_PX, TEXT_MIN_PX } from './scanStructure';

/** 全规则扫描；页序稳定，同页内按规则固定顺序拼接。 */
export function scanQuality(
  pages: readonly QualityScanPage[],
  options?: Partial<QualitySettings> | unknown
): QualityIssue[] {
  const settings = normalizeQualitySettings(options);
  const enabled = (rule: QualityRuleId) => settings[rule].enabled;
  const naming = enabled('naming')
    ? scanNaming(pages).map((item): QualityIssue => ({
        key: `naming:${item.pageId}:${item.nodeId}`,
        rule: 'naming',
        severity: 'warn',
        pageId: item.pageId,
        pageName: item.pageName,
        nodeId: item.nodeId,
        type: item.type,
        name: item.name.trim() || item.type,
        message: NAMING_REASON_LABEL[item.reason],
        left: item.left,
        top: item.top,
        width: item.width,
        height: item.height
      }))
    : [];

  const overflow = enabled('text-overflow')
    ? scanTextOverflow(pages).map((item): QualityIssue => ({
        key: `text-overflow:${item.pageId}:${item.nodeId}`,
        rule: 'text-overflow',
        severity: item.reason === 'overflow-visible' ? 'warn' : 'error',
        pageId: item.pageId,
        pageName: item.pageName,
        nodeId: item.nodeId,
        type: item.type,
        name: item.name.trim() || item.type,
        message: TEXT_OVERFLOW_REASON_LABEL[item.reason],
        left: item.left,
        top: item.top,
        width: item.width,
        height: item.height
      }))
    : [];

  return [
    ...naming,
    ...overflow,
    ...(enabled('contrast') ? scanContrast(pages) : []),
    ...(enabled('touch-target') || enabled('text-size') || enabled('zero-size')
      ? scanStructure(pages).filter(issue => enabled(issue.rule))
      : [])
  ];
}

/** 按规则过滤；rule 为空或 all 返回全部 */
export function filterQualityIssues(issues: readonly QualityIssue[], rule: QualityRuleId | 'all'): QualityIssue[] {
  if (rule === 'all') return [...issues];
  return issues.filter(item => item.rule === rule);
}

/** 各规则计数 */
export function countByRule(issues: readonly QualityIssue[]): Record<QualityRuleId | 'all', number> {
  const out: Record<QualityRuleId | 'all', number> = {
    all: issues.length,
    naming: 0,
    'text-overflow': 0,
    contrast: 0,
    'touch-target': 0,
    'text-size': 0,
    'zero-size': 0
  };
  for (const item of issues) out[item.rule] += 1;
  return out;
}
