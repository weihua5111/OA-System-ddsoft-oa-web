/**
 * 20261225-chenweihua：内控审计子系统字典与口径。
 * 口径与后端 domain/rule/RiskScoringRule 一致：分值 = 可能性 × 影响（1~5 两维），
 * >=20 重大 / >=12 较大 / >=6 一般 / 其余低；任何页面展示等级一律走 calcLevel，不在页面另写阈值。
 */
export interface Opt {
  value: string;
  label: string;
}

export const DIMENSION_OPTIONS: Opt[] = [
  { value: 'STRATEGY', label: '战略风险' },
  { value: 'FINANCE', label: '财务风险' },
  { value: 'OPERATION', label: '运营风险' },
  { value: 'COMPLIANCE', label: '法律合规风险' },
  { value: 'IT', label: '信息科技风险' },
  { value: 'FRAUD', label: '舞弊风险' },
  { value: 'INTEGRITY', label: '廉洁风险' },
  // 20261227-chenweihua：补充市场、安全环保、声誉三个常用风险维度
  { value: 'MARKET', label: '市场风险' },
  { value: 'HSE', label: '安全环保风险' },
  { value: 'REPUTATION', label: '声誉风险' }
];

export const RISK_LEVEL_OPTIONS: Opt[] = [
  { value: 'CRITICAL', label: '重大' },
  { value: 'HIGH', label: '较大' },
  { value: 'MEDIUM', label: '一般' },
  { value: 'LOW', label: '低' }
];

export const RISK_STATUS_OPTIONS: Opt[] = [
  { value: 'DRAFT', label: '草稿' },
  { value: 'ASSESSED', label: '已评估' },
  { value: 'ACTIVE', label: '生效' },
  { value: 'CLOSED', label: '已关闭' },
  { value: 'CANCELLED', label: '已取消' }
];

export const STRATEGY_OPTIONS: Opt[] = [
  { value: 'AVOID', label: '规避' },
  { value: 'REDUCE', label: '降低' },
  { value: 'TRANSFER', label: '转移' },
  { value: 'ACCEPT', label: '承受' }
];

export const REVIEW_CYCLE_OPTIONS: Opt[] = [
  { value: 'MONTHLY', label: '每月' },
  { value: 'QUARTERLY', label: '每季度' },
  { value: 'SEMI_ANNUAL', label: '每半年' },
  { value: 'YEARLY', label: '每年' }
];

export const CONTROL_TYPE_OPTIONS: Opt[] = [
  { value: 'PREVENT', label: '事前预防' },
  { value: 'DETECT', label: '事中检查' },
  { value: 'CORRECT', label: '事后纠正' }
];

export const CONTROL_MODE_OPTIONS: Opt[] = [
  { value: 'MANUAL', label: '人工' },
  { value: 'AUTO', label: '自动' },
  { value: 'HYBRID', label: '混合' }
];

export const FREQUENCY_OPTIONS: Opt[] = [
  { value: 'EACH', label: '逐笔' },
  { value: 'DAILY', label: '每日' },
  { value: 'WEEKLY', label: '每周' },
  { value: 'MONTHLY', label: '每月' },
  { value: 'QUARTERLY', label: '每季' },
  { value: 'SEMI_ANNUAL', label: '每半年' },
  { value: 'YEARLY', label: '每年' },
  { value: 'ADHOC', label: '不定期' }
];

export const EFFECTIVENESS_OPTIONS: Opt[] = [
  { value: 'NONE', label: '未测试' },
  { value: 'EFFECTIVE', label: '有效' },
  { value: 'PARTIAL', label: '部分有效' },
  { value: 'INEFFECTIVE', label: '无效' }
];

export const CONTROL_STATUS_OPTIONS: Opt[] = [
  { value: 'ACTIVE', label: '生效' },
  { value: 'INACTIVE', label: '停用' },
  { value: 'INVALID', label: '已失效' }
];

export const RCM_STATUS_OPTIONS: Opt[] = [
  { value: 'DRAFT', label: '草稿' },
  { value: 'REVIEWING', label: '评审中' },
  { value: 'APPROVED', label: '已批准' },
  { value: 'PUBLISHED', label: '已发布' },
  { value: 'ARCHIVED', label: '已归档' }
];

export const TEST_METHOD_OPTIONS: Opt[] = [
  { value: 'INSPECTION', label: '检查' },
  { value: 'INQUIRY', label: '询问' },
  { value: 'OBSERVATION', label: '观察' },
  { value: 'RE_PERFORMANCE', label: '重新执行' },
  { value: 'WALKTHROUGH', label: '穿行测试' },
  { value: 'DATA_ANALYSIS', label: '数据分析' }
];

export const LOG_MODULE_OPTIONS: Opt[] = [
  { value: 'RISK', label: '风险' },
  { value: 'CONTROL', label: '控制' },
  { value: 'RCM', label: '矩阵' },
  { value: 'CATEGORY', label: '分类' }
];

function toMap(opts: Opt[]): Record<string, string> {
  const m: Record<string, string> = {};
  for (const o of opts) m[o.value] = o.label;
  return m;
}

export const DIMENSION_MAP = toMap(DIMENSION_OPTIONS);
export const RISK_LEVEL_MAP = toMap(RISK_LEVEL_OPTIONS);
export const RISK_STATUS_MAP = toMap(RISK_STATUS_OPTIONS);
export const STRATEGY_MAP = toMap(STRATEGY_OPTIONS);
export const REVIEW_CYCLE_MAP = toMap(REVIEW_CYCLE_OPTIONS);
export const CONTROL_TYPE_MAP = toMap(CONTROL_TYPE_OPTIONS);
export const CONTROL_MODE_MAP = toMap(CONTROL_MODE_OPTIONS);
export const FREQUENCY_MAP = toMap(FREQUENCY_OPTIONS);
export const EFFECTIVENESS_MAP = toMap(EFFECTIVENESS_OPTIONS);
export const CONTROL_STATUS_MAP = toMap(CONTROL_STATUS_OPTIONS);
export const RCM_STATUS_MAP = toMap(RCM_STATUS_OPTIONS);
export const TEST_METHOD_MAP = toMap(TEST_METHOD_OPTIONS);
export const LOG_MODULE_MAP = toMap(LOG_MODULE_OPTIONS);

/** 分值 = 可能性 × 影响 */
export function calcScore(l: number, i: number): number {
  return (Number(l) || 0) * (Number(i) || 0);
}

/** 等级口径与 RiskScoringRule 一致 */
export function calcLevel(score: number): 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' {
  if (score >= 20) return 'CRITICAL';
  if (score >= 12) return 'HIGH';
  if (score >= 6) return 'MEDIUM';
  return 'LOW';
}

/** 风险等级 → naive-ui Tag type */
export function levelTagType(level: string): 'error' | 'warning' | 'info' | 'default' {
  if (level === 'CRITICAL') return 'error';
  if (level === 'HIGH') return 'warning';
  if (level === 'MEDIUM') return 'info';
  return 'default';
}

/** 按 5×5 分值区间给热力格配色（0 为空格） */
export function heatCellClass(l: number, i: number): string {
  const s = l * i;
  if (s >= 20) return 'lv-critical';
  if (s >= 12) return 'lv-high';
  if (s >= 6) return 'lv-medium';
  return 'lv-low';
}

/** 截断时间字符串到 16 位（yyyy-MM-dd HH:mm） */
export function fmtTime(v?: string | null): string {
  if (!v) return '-';
  return String(v).replace('T', ' ').slice(0, 16);
}

export function fmtDate(v?: string | null): string {
  if (!v) return '-';
  return String(v).replace('T', ' ').slice(0, 10);
}