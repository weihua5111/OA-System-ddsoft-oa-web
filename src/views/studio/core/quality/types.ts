/**
 * 质量检查问题统一模型（P2-T37-01 / §7.14 16.11）。
 * 20260923-chenweihua
 */

export type QualityRuleId =
  | 'naming'
  | 'text-overflow'
  | 'contrast'
  | 'touch-target'
  | 'text-size'
  | 'zero-size';

export type QualitySeverity = 'error' | 'warn';

export interface QualityRuleSettings {
  enabled: boolean;
  weight: number;
}

export type QualitySettings = Record<QualityRuleId, QualityRuleSettings>;

export const DEFAULT_QUALITY_SETTINGS: QualitySettings = {
  naming: { enabled: true, weight: 1 },
  'text-overflow': { enabled: true, weight: 3 },
  contrast: { enabled: true, weight: 3 },
  'touch-target': { enabled: true, weight: 2 },
  'text-size': { enabled: true, weight: 2 },
  'zero-size': { enabled: true, weight: 3 }
};

/**
 * 按启用规则权重计算百分制分数；权重表达规则重要性，错误计 1 点、警告计 0.5 点。
 * 每条规则最多按 10 个问题点扣满，避免问题数量无限放大单条规则的影响。
 */
export function scoreQuality(
  issues: readonly QualityIssue[],
  value: unknown = DEFAULT_QUALITY_SETTINGS
): number {
  const settings = normalizeQualitySettings(value);
  const enabledRules = (Object.keys(DEFAULT_QUALITY_SETTINGS) as QualityRuleId[])
    .map(id => ({ id, ...settings[id] }))
    .filter(rule => rule.enabled && rule.weight > 0);
  const maximumWeight = enabledRules.reduce((sum, rule) => sum + rule.weight, 0);
  if (maximumWeight === 0) return 100;

  const weights = new Map(enabledRules.map(rule => [rule.id, rule.weight]));
  let penalty = 0;
  for (const issue of issues) {
    const weight = weights.get(issue.rule);
    if (weight === undefined) continue;
    penalty += weight * (issue.severity === 'error' ? 1 : 0.5);
  }
  return Math.max(0, Math.round((1 - Math.min(1, penalty / (maximumWeight * 10))) * 100));
}

export function normalizeQualitySettings(value: unknown): QualitySettings {
  if (typeof value !== 'object' || value === null) {
    return Object.fromEntries(
      (Object.keys(DEFAULT_QUALITY_SETTINGS) as QualityRuleId[]).map(id => [id, { ...DEFAULT_QUALITY_SETTINGS[id] }])
    ) as QualitySettings;
  }
  const source = value as Partial<Record<QualityRuleId, Partial<QualityRuleSettings>>>;
  return Object.fromEntries(
    (Object.keys(DEFAULT_QUALITY_SETTINGS) as QualityRuleId[]).map(id => {
      const candidate = source[id];
      if (typeof candidate?.enabled !== 'boolean' && typeof candidate?.weight !== 'number') {
        return [id, { ...DEFAULT_QUALITY_SETTINGS[id] }];
      }
      return [id, {
        enabled: typeof candidate.enabled === 'boolean' ? candidate.enabled : DEFAULT_QUALITY_SETTINGS[id].enabled,
        weight: typeof candidate.weight === 'number' && Number.isFinite(candidate.weight)
          ? Math.min(10, Math.max(0, candidate.weight))
          : DEFAULT_QUALITY_SETTINGS[id].weight
      }];
    })
  ) as QualitySettings;
}

export interface QualityIssue {
  /** 稳定键：rule:pageId:nodeId[:suffix] */
  key: string;
  rule: QualityRuleId;
  severity: QualitySeverity;
  pageId: string;
  pageName: string;
  nodeId: string;
  type: string;
  name: string;
  message: string;
  left: number;
  top: number;
  width: number;
  height: number;
}

export const QUALITY_RULE_LABEL: Record<QualityRuleId, string> = {
  naming: '命名',
  'text-overflow': '文字溢出',
  contrast: '对比度',
  'touch-target': '触控目标',
  'text-size': '字号过小',
  'zero-size': '异常尺寸'
};

/** 扫描入参：页 + 节点最小字段（与 lint 扫描对齐） */
export interface QualityScanNode {
  id: string;
  type: string;
  name?: string;
  left: number;
  top: number;
  width: number;
  height: number;
  parentId?: string | null;
  hidden?: boolean;
  sizeH?: string | null;
  sizeV?: string | null;
  style?: {
    color?: string;
    fontSize?: number;
    fontWeight?: number | string;
    fill?: { type: string; color?: string };
    textOverflow?: string;
  };
  props?: Record<string, unknown>;
}

export interface QualityScanPage {
  id: string;
  name: string;
  background?: { type: string; color?: string; bg?: string } | null;
  components: readonly QualityScanNode[];
}
