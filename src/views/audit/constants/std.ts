/**
 * 20261225-chenweihua：W26 标准库字典与中文映射（口径与契约 w26-std.md §0.1 枚举一致）。
 * 页面展示状态 / 来源一律走这里的中文映射，不在组件内直出枚举值。
 */

export interface StdOpt {
  value: string;
  label: string;
}

/** 业务领域节点启停 */
export const BIZ_DOMAIN_STATUS_OPTIONS: StdOpt[] = [
  { value: 'ENABLE', label: '启用' },
  { value: 'DISABLE', label: '停用' }
];

/** 手册 / 条目状态 */
export const HANDBOOK_STATUS_OPTIONS: StdOpt[] = [
  { value: 'DRAFT', label: '草稿' },
  { value: 'REVIEWING', label: '审核中' },
  { value: 'PUBLISHED', label: '已发布' },
  { value: 'OBSOLETE', label: '已废止' }
];

/** 风险地图节点状态 */
export const RISK_MAP_STATUS_OPTIONS: StdOpt[] = [
  { value: 'DRAFT', label: '草稿' },
  { value: 'ACTIVE', label: '启用' },
  { value: 'OBSOLETE', label: '已废止' }
];

/** 风险来源 */
export const RISK_SOURCE_OPTIONS: StdOpt[] = [
  { value: 'POLICY', label: '制度' },
  { value: 'DIVISION', label: '分工方案' },
  { value: 'DEFECT', label: '内控缺陷' },
  { value: 'HANDBOOK', label: '内控手册' },
  { value: 'RISK_LIST', label: '历史风险清单' },
  { value: 'UNIT_SUPPLEMENT', label: '单位补充' },
  { value: 'OTHER', label: '其他' }
];

/** 条目外部关联类型 */
export const REL_TYPE_OPTIONS: StdOpt[] = [
  { value: 'POLICY', label: '制度' },
  { value: 'CONTROL', label: '控制' },
  { value: 'COMPLIANCE', label: '合规义务' },
  { value: 'RISK', label: '风险' }
];

function toMap(opts: StdOpt[]): Record<string, string> {
  const m: Record<string, string> = {};
  for (const o of opts) m[o.value] = o.label;
  return m;
}

export const BIZ_DOMAIN_STATUS_MAP = toMap(BIZ_DOMAIN_STATUS_OPTIONS);
export const HANDBOOK_STATUS_MAP = toMap(HANDBOOK_STATUS_OPTIONS);
export const RISK_MAP_STATUS_MAP = toMap(RISK_MAP_STATUS_OPTIONS);
export const RISK_SOURCE_MAP = toMap(RISK_SOURCE_OPTIONS);
export const REL_TYPE_MAP = toMap(REL_TYPE_OPTIONS);

/** 手册状态 → naive-ui Tag 类型 */
export function handbookStatusTagType(status: string): 'success' | 'warning' | 'info' | 'default' {
  if (status === 'PUBLISHED') return 'success';
  if (status === 'REVIEWING') return 'info';
  if (status === 'OBSOLETE') return 'default';
  return 'warning';
}

/** 风险地图状态 → naive-ui Tag 类型 */
export function riskMapStatusTagType(status: string): 'success' | 'warning' | 'info' | 'default' {
  if (status === 'ACTIVE') return 'success';
  if (status === 'OBSOLETE') return 'default';
  return 'warning';
}
