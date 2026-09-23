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
