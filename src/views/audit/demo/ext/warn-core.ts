/**
 * 20261225-chenweihua：W28 预警指标字典 + 预警规则配置演示内存库（reactive，模块级单例）。
 * 演示态新增 / 编辑 / 启停 / 试运行实时改写本内存库，resetWarnCoreDemo() 复位；
 * 返回形状与契约一致（分页 { rows, total, pageNum, pageSize }）。
 * 口径对齐后端 WarnIndicator / WarnRule：指标口径、阈值区间、数据来源、当前值/预警值、趋势序列；
 * 规则 8 类类型（阈值突破 / 同比环比 / 波动率 / 连续超限 / 趋势偏离 / 组合条件 / 区间越界 / 自定义表达式）。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';
import type { PageData } from '../../types';

// ---------------- 类型定义 ----------------

export type WarnCategory = 'FINANCE' | 'OPERATION' | 'COMPLIANCE' | 'STRATEGY' | 'MARKET' | 'RISK';

export type IndicatorStatus = 'ENABLE' | 'DISABLE';

export interface IndicatorVersion {
  version: string;
  changedAt: string;
  changedBy: string;
  note: string;
}

export interface WarnIndicator {
  id: string;
  code: string;
  name: string;
  category: WarnCategory;
  kind: 'KRI' | 'KCI' | 'KPI';
  caliber: string;
  unit: string;
  thresholdMin: number | null;
  thresholdMax: number | null;
  warnValue: number;
  currentValue: number;
  trend: number[];
  dataSource: string;
  freq: string;
  ownerName: string;
  status: IndicatorStatus;
  version: string;
  updatedAt: string;
  history: IndicatorVersion[];
}

export type RuleType =
  | 'THRESHOLD'
  | 'YOY_MOM'
  | 'VOLATILITY'
  | 'CONSECUTIVE'
  | 'TREND_DEVIATE'
  | 'COMBINED'
  | 'RANGE_BREACH'
  | 'CUSTOM_EXPR';

export type RuleSeverity = 'RED' | 'ORANGE' | 'YELLOW';

export type RuleStatus = 'ENABLE' | 'DISABLE';

export interface WarnRule {
  id: string;
  code: string;
  name: string;
  indicatorId: string;
  ruleType: RuleType;
  conditionExpr: string;
  severity: RuleSeverity;
  status: RuleStatus;
  ownerName: string;
  effectiveFrom: string;
  effectiveTo: string;
  dedupWindowMinutes: number;
  description: string;
  createdAt: string;
}

export interface RuleTestResult {
  hit: boolean;
  matchedRows: number;
  sample: string[];
  note: string;
}

export interface IndicatorCmd {
  name: string;
  category: WarnCategory;
  kind: 'KRI' | 'KCI' | 'KPI';
  caliber: string;
  unit: string;
  thresholdMin: number | null;
  thresholdMax: number | null;
  warnValue: number;
  dataSource: string;
  freq: string;
  ownerName: string;
}

export interface RuleCmd {
  name: string;
  indicatorId: string;
  ruleType: RuleType;
  conditionExpr: string;
  severity: RuleSeverity;
  ownerName: string;
  effectiveFrom: string;
  effectiveTo: string;
  dedupWindowMinutes: number;
  description: string;
}

// ---------------- 枚举映射（页面直接复用，避免英文枚举直出） ----------------

export const WARN_CATEGORY_MAP: Record<WarnCategory, string> = {
  FINANCE: '财务',
  OPERATION: '运营',
  COMPLIANCE: '合规',
  STRATEGY: '战略',
  MARKET: '市场',
  RISK: '风险'
};

export const WARN_CATEGORY_OPTIONS = (Object.keys(WARN_CATEGORY_MAP) as WarnCategory[]).map(k => ({
  label: WARN_CATEGORY_MAP[k],
  value: k
}));

export const RULE_TYPE_MAP: Record<RuleType, string> = {
  THRESHOLD: '阈值突破',
  YOY_MOM: '同比环比',
  VOLATILITY: '波动率',
  CONSECUTIVE: '连续超限',
  TREND_DEVIATE: '趋势偏离',
  COMBINED: '组合条件',
  RANGE_BREACH: '区间越界',
  CUSTOM_EXPR: '自定义表达式'
};

export const RULE_TYPE_OPTIONS = (Object.keys(RULE_TYPE_MAP) as RuleType[]).map(k => ({
  label: RULE_TYPE_MAP[k],
  value: k
}));

export const RULE_SEVERITY_MAP: Record<RuleSeverity, string> = {
  RED: '红色预警',
  ORANGE: '橙色预警',
  YELLOW: '黄色预警'
};

export const RULE_SEVERITY_OPTIONS = (Object.keys(RULE_SEVERITY_MAP) as RuleSeverity[]).map(k => ({
  label: RULE_SEVERITY_MAP[k],
  value: k
}));

export const INDICATOR_STATUS_MAP: Record<IndicatorStatus, string> = {
  ENABLE: '启用',
  DISABLE: '停用'
};

export const RULE_STATUS_MAP: Record<RuleStatus, string> = {
  ENABLE: '启用',
  DISABLE: '停用'
};

// ---------------- 种子数据 ----------------

function trendSeed(base: number, spread: number, drift: number): number[] {
  const out: number[] = [];
  const n = 12;
  for (let i = 0; i < n; i += 1) {
    const v = base + Math.round((Math.sin(i * 1.7) * spread + drift * i) * 10) / 10;
    out.push(v);
  }
  return out;
}

const seedIndicators: WarnIndicator[] = [
  {
    id: 'WARN-IND-001',
    code: 'WARN-IND-001',
    name: '应收账款逾期率',
    category: 'FINANCE',
    kind: 'KRI',
    caliber: '逾期 90 天以上应收账款余额 / 应收账款总额，按月度账龄表口径统计',
    unit: '%',
    thresholdMin: null,
    thresholdMax: 12,
    warnValue: 12,
    currentValue: 14.6,
    trend: trendSeed(11.2, 1.6, 0.2),
    dataSource: 'ERP 应收模块 · 月度账龄表',
    freq: '月度',
    ownerName: '财务部-王敏',
    status: 'ENABLE',
    version: 'V1.3',
    updatedAt: '2026-12-20 09:30',
    history: [
      { version: 'V1.3', changedAt: '2026-12-20 09:30', changedBy: '王敏', note: '阈值上限由 10% 调整为 12%' },
      { version: 'V1.2', changedAt: '2026-11-18 14:05', changedBy: '王敏', note: '补充账龄口径说明' },
      { version: 'V1.1', changedAt: '2026-10-09 11:20', changedBy: '系统管理员', note: '指标口径与数据源对齐' }
    ]
  },
  {
    id: 'WARN-IND-002',
    code: 'WARN-IND-002',
    name: '经营性现金流净额/净利润',
    category: 'FINANCE',
    kind: 'KRI',
    caliber: '经营活动现金流量净额 / 净利润，按季度合并报表口径计算',
    unit: '倍',
    thresholdMin: 0.8,
    thresholdMax: null,
    warnValue: 0.8,
    currentValue: 0.72,
    trend: trendSeed(0.95, 0.12, -0.02),
    dataSource: '合并报表 · 现金流量表',
    freq: '季度',
    ownerName: '财务部-李慧',
    status: 'ENABLE',
    version: 'V1.0',
    updatedAt: '2026-12-18 16:10',
    history: [{ version: 'V1.0', changedAt: '2026-12-18 16:10', changedBy: '李慧', note: '指标建档' }]
  },
  {
    id: 'WARN-IND-003',
    code: 'WARN-IND-003',
    name: '存货周转天数',
    category: 'OPERATION',
    kind: 'KPI',
    caliber: '平均存货 / 营业成本 × 365，按季度供应链报表口径',
    unit: '天',
    thresholdMin: null,
    thresholdMax: 95,
    warnValue: 95,
    currentValue: 88.4,
    trend: trendSeed(78, 6, 0.6),
    dataSource: '供应链系统 · 存货模块',
    freq: '季度',
    ownerName: '供应链部-赵强',
    status: 'ENABLE',
    version: 'V1.1',
    updatedAt: '2026-12-15 10:42',
    history: [
      { version: 'V1.1', changedAt: '2026-12-15 10:42', changedBy: '赵强', note: '纳入呆滞存货口径' },
      { version: 'V1.0', changedAt: '2026-10-22 08:55', changedBy: '系统管理员', note: '指标建档' }
    ]
  },
  {
    id: 'WARN-IND-004',
    code: 'WARN-IND-004',
    name: '采购订单三单匹配率',
    category: 'OPERATION',
    kind: 'KCI',
    caliber: '采购订单、入库单、发票三单自动匹配一致笔数 / 采购订单总笔数，按月统计',
    unit: '%',
    thresholdMin: 96,
    thresholdMax: null,
    warnValue: 96,
    currentValue: 94.8,
    trend: trendSeed(97.5, 1.4, -0.1),
    dataSource: 'SRM · 三单匹配引擎',
    freq: '月度',
    ownerName: '采购部-陈静',
    status: 'ENABLE',
    version: 'V1.2',
    updatedAt: '2026-12-19 13:26',
    history: [
      { version: 'V1.2', changedAt: '2026-12-19 13:26', changedBy: '陈静', note: '匹配率下限口径复核' },
      { version: 'V1.1', changedAt: '2026-11-05 09:12', changedBy: '陈静', note: '补充自动匹配例外场景' }
    ]
  },
  {
    id: 'WARN-IND-005',
    code: 'WARN-IND-005',
    name: '合同合规审查覆盖率',
    category: 'COMPLIANCE',
    kind: 'KCI',
    caliber: '经法务/合规审查的新签合同数 / 新签合同总数，按季度合同台账口径',
    unit: '%',
    thresholdMin: 98,
    thresholdMax: null,
    warnValue: 98,
    currentValue: 97.2,
    trend: trendSeed(99, 0.8, -0.05),
    dataSource: '合同管理系统 · 审查台账',
    freq: '季度',
    ownerName: '法务合规部-周琳',
    status: 'ENABLE',
    version: 'V1.0',
    updatedAt: '2026-12-12 15:48',
    history: [{ version: 'V1.0', changedAt: '2026-12-12 15:48', changedBy: '周琳', note: '指标建档' }]
  },
  {
    id: 'WARN-IND-006',
    code: 'WARN-IND-006',
    name: '重大行政处罚事项数',
    category: 'COMPLIANCE',
    kind: 'KRI',
    caliber: '报告期内受到监管机构重大行政处罚的事项笔数，按合规事件台账口径',
    unit: '件',
    thresholdMin: null,
    thresholdMax: 0,
    warnValue: 1,
    currentValue: 0,
    trend: trendSeed(0.4, 0.3, 0),
    dataSource: '合规事件台账 · 监管公告',
    freq: '月度',
    ownerName: '法务合规部-吴刚',
    status: 'ENABLE',
    version: 'V1.0',
    updatedAt: '2026-12-10 10:05',
    history: [{ version: 'V1.0', changedAt: '2026-12-10 10:05', changedBy: '吴刚', note: '指标建档' }]
  },
  {
    id: 'WARN-IND-007',
    code: 'WARN-IND-007',
    name: '重大投资项目进度偏差率',
    category: 'STRATEGY',
    kind: 'KRI',
    caliber: '(实际进度节点 - 计划进度节点) / 计划进度节点，按年度投资项目台账口径',
    unit: '%',
    thresholdMin: null,
    thresholdMax: 15,
    warnValue: 15,
    currentValue: 11.3,
    trend: trendSeed(8, 2.2, 0.3),
    dataSource: '投资项目台账 · 里程碑计划',
    freq: '季度',
    ownerName: '战略投资部-郑凯',
    status: 'DISABLE',
    version: 'V1.0',
    updatedAt: '2026-12-08 17:30',
    history: [{ version: 'V1.0', changedAt: '2026-12-08 17:30', changedBy: '郑凯', note: '指标建档，待数据打通后启用' }]
  },
  {
    id: 'WARN-IND-008',
    code: 'WARN-IND-008',
    name: '研发投入占营业收入比',
    category: 'STRATEGY',
    kind: 'KPI',
    caliber: '研发投入金额 / 营业收入，按年度财务报表口径',
    unit: '%',
    thresholdMin: 6,
    thresholdMax: null,
    warnValue: 6,
    currentValue: 7.4,
    trend: trendSeed(5.8, 0.5, 0.12),
    dataSource: '合并报表 · 研发费用台账',
    freq: '年度',
    ownerName: '战略发展部-黄涛',
    status: 'ENABLE',
    version: 'V1.1',
    updatedAt: '2026-12-11 11:20',
    history: [
      { version: 'V1.1', changedAt: '2026-12-11 11:20', changedBy: '黄涛', note: '下限阈值按战略规划更新' },
      { version: 'V1.0', changedAt: '2026-10-30 14:40', changedBy: '系统管理员', note: '指标建档' }
    ]
  },
  {
    id: 'WARN-IND-009',
    code: 'WARN-IND-009',
    name: '重点客户流失率',
    category: 'MARKET',
    kind: 'KRI',
    caliber: '本期流失重点客户数 / 期初重点客户数，按季度 CRM 口径',
    unit: '%',
    thresholdMin: null,
    thresholdMax: 8,
    warnValue: 8,
    currentValue: 6.9,
    trend: trendSeed(5.2, 1.1, 0.15),
    dataSource: 'CRM · 客户分级台账',
    freq: '季度',
    ownerName: '市场部-林芳',
    status: 'ENABLE',
    version: 'V1.0',
    updatedAt: '2026-12-16 09:55',
    history: [{ version: 'V1.0', changedAt: '2026-12-16 09:55', changedBy: '林芳', note: '指标建档' }]
  },
  {
    id: 'WARN-IND-010',
    code: 'WARN-IND-010',
    name: '市场价格指数偏离度',
    category: 'MARKET',
    kind: 'KRI',
    caliber: '产品成交均价相对行业价格指数的偏离幅度，按周度行情数据口径',
    unit: '%',
    thresholdMin: -10,
    thresholdMax: 10,
    warnValue: 10,
    currentValue: 12.1,
    trend: trendSeed(3, 3.2, 0.4),
    dataSource: '行情采集 · 行业价格指数',
    freq: '周度',
    ownerName: '市场部-许斌',
    status: 'ENABLE',
    version: 'V1.0',
    updatedAt: '2026-12-17 18:02',
    history: [{ version: 'V1.0', changedAt: '2026-12-17 18:02', changedBy: '许斌', note: '指标建档' }]
  },
  {
    id: 'WARN-IND-011',
    code: 'WARN-IND-011',
    name: '重大风险事项闭环率',
    category: 'RISK',
    kind: 'KCI',
    caliber: '已闭环重大风险事项数 / 已立项重大风险事项数，按季度风险台账口径',
    unit: '%',
    thresholdMin: 85,
    thresholdMax: null,
    warnValue: 85,
    currentValue: 82.6,
    trend: trendSeed(88, 2.4, -0.2),
    dataSource: '风险台账 · 整改跟踪表',
    freq: '季度',
    ownerName: '风险管理部-何勇',
    status: 'ENABLE',
    version: 'V1.1',
    updatedAt: '2026-12-14 14:36',
    history: [
      { version: 'V1.1', changedAt: '2026-12-14 14:36', changedBy: '何勇', note: '闭环口径补充延期事项' },
      { version: 'V1.0', changedAt: '2026-11-11 10:18', changedBy: '系统管理员', note: '指标建档' }
    ]
  },
  {
    id: 'WARN-IND-012',
    code: 'WARN-IND-012',
    name: '内控缺陷整改超期率',
    category: 'RISK',
    kind: 'KCI',
    caliber: '超期未整改缺陷数 / 已立项缺陷数，按月度缺陷台账口径',
    unit: '%',
    thresholdMin: null,
    thresholdMax: 10,
    warnValue: 10,
    currentValue: 12.8,
    trend: trendSeed(7.6, 1.8, 0.25),
    dataSource: '缺陷台账 · 整改跟踪表',
    freq: '月度',
    ownerName: '内控审计部-罗静',
    status: 'ENABLE',
    version: 'V1.0',
    updatedAt: '2026-12-13 16:50',
    history: [{ version: 'V1.0', changedAt: '2026-12-13 16:50', changedBy: '罗静', note: '指标建档' }]
  }
];

const seedRules: WarnRule[] = [
  {
    id: 'WARN-RULE-001',
    code: 'WARN-RULE-001',
    name: '应收账款逾期率超阈值',
    indicatorId: 'WARN-IND-001',
    ruleType: 'THRESHOLD',
    conditionExpr: 'current > 12',
    severity: 'RED',
    status: 'ENABLE',
    ownerName: '财务部-王敏',
    effectiveFrom: '2026-01-01',
    effectiveTo: '2026-12-31',
    dedupWindowMinutes: 1440,
    description: '逾期率超过 12% 触发红色预警，推送财务负责人核查账龄与回款计划',
    createdAt: '2026-01-05 10:20'
  },
  {
    id: 'WARN-RULE-002',
    code: 'WARN-RULE-002',
    name: '现金流保障倍数同比下滑',
    indicatorId: 'WARN-IND-002',
    ruleType: 'YOY_MOM',
    conditionExpr: 'yoy < -15% AND current < 0.8',
    severity: 'ORANGE',
    status: 'ENABLE',
    ownerName: '财务部-李慧',
    effectiveFrom: '2026-01-01',
    effectiveTo: '2026-12-31',
    dedupWindowMinutes: 4320,
    description: '同比下滑超过 15% 且保障倍数低于 0.8 触发橙色预警',
    createdAt: '2026-01-08 09:12'
  },
  {
    id: 'WARN-RULE-003',
    code: 'WARN-RULE-003',
    name: '存货周转天数波动率异常',
    indicatorId: 'WARN-IND-003',
    ruleType: 'VOLATILITY',
    conditionExpr: 'abs((current - avg) / avg) > 20%',
    severity: 'YELLOW',
    status: 'ENABLE',
    ownerName: '供应链部-赵强',
    effectiveFrom: '2026-02-01',
    effectiveTo: '2026-12-31',
    dedupWindowMinutes: 4320,
    description: '周转天数偏离近 12 期均值超过 20% 触发黄色关注',
    createdAt: '2026-02-03 15:40'
  },
  {
    id: 'WARN-RULE-004',
    code: 'WARN-RULE-004',
    name: '三单匹配率连续两期低于下限',
    indicatorId: 'WARN-IND-004',
    ruleType: 'CONSECUTIVE',
    conditionExpr: 'current < 96 FOR 2 PERIODS',
    severity: 'ORANGE',
    status: 'ENABLE',
    ownerName: '采购部-陈静',
    effectiveFrom: '2026-01-15',
    effectiveTo: '2026-12-31',
    dedupWindowMinutes: 1440,
    description: '连续两期匹配率低于 96% 触发橙色预警，排查例外放行单据',
    createdAt: '2026-01-16 11:05'
  },
  {
    id: 'WARN-RULE-005',
    code: 'WARN-RULE-005',
    name: '合同审查覆盖率趋势下行',
    indicatorId: 'WARN-IND-005',
    ruleType: 'TREND_DEVIATE',
    conditionExpr: 'slope < 0 AND current < 98',
    severity: 'YELLOW',
    status: 'ENABLE',
    ownerName: '法务合规部-周琳',
    effectiveFrom: '2026-03-01',
    effectiveTo: '2026-12-31',
    dedupWindowMinutes: 4320,
    description: '覆盖率趋势向下且低于 98% 触发黄色关注',
    createdAt: '2026-03-02 14:22'
  },
  {
    id: 'WARN-RULE-006',
    code: 'WARN-RULE-006',
    name: '行政处罚零容忍',
    indicatorId: 'WARN-IND-006',
    ruleType: 'RANGE_BREACH',
    conditionExpr: 'current > 0',
    severity: 'RED',
    status: 'ENABLE',
    ownerName: '法务合规部-吴刚',
    effectiveFrom: '2026-01-01',
    effectiveTo: '2026-12-31',
    dedupWindowMinutes: 60,
    description: '出现任意重大行政处罚事项立即触发红色预警',
    createdAt: '2026-01-10 08:48'
  },
  {
    id: 'WARN-RULE-007',
    code: 'WARN-RULE-007',
    name: '投资偏差与现金流组合预警',
    indicatorId: 'WARN-IND-007',
    ruleType: 'COMBINED',
    conditionExpr: 'risk.deviation > 15 AND finance.cashFlow < 0.8',
    severity: 'RED',
    status: 'DISABLE',
    ownerName: '战略投资部-郑凯',
    effectiveFrom: '2026-04-01',
    effectiveTo: '2026-12-31',
    dedupWindowMinutes: 10080,
    description: '投资进度偏差超 15% 且现金流保障倍数低于 0.8 时组合触发红色预警',
    createdAt: '2026-03-28 17:14'
  },
  {
    id: 'WARN-RULE-008',
    code: 'WARN-RULE-008',
    name: '研发投入占比低于战略下限',
    indicatorId: 'WARN-IND-008',
    ruleType: 'THRESHOLD',
    conditionExpr: 'current < 6',
    severity: 'ORANGE',
    status: 'ENABLE',
    ownerName: '战略发展部-黄涛',
    effectiveFrom: '2026-01-01',
    effectiveTo: '2026-12-31',
    dedupWindowMinutes: 10080,
    description: '研发投入占比低于 6% 触发橙色预警',
    createdAt: '2026-01-12 10:30'
  },
  {
    id: 'WARN-RULE-009',
    code: 'WARN-RULE-009',
    name: '重点客户流失率区间越界',
    indicatorId: 'WARN-IND-009',
    ruleType: 'RANGE_BREACH',
    conditionExpr: 'current < 0 OR current > 8',
    severity: 'ORANGE',
    status: 'ENABLE',
    ownerName: '市场部-林芳',
    effectiveFrom: '2026-05-01',
    effectiveTo: '2026-12-31',
    dedupWindowMinutes: 4320,
    description: '流失率超出 [0, 8%] 区间触发橙色预警',
    createdAt: '2026-04-26 09:58'
  },
  {
    id: 'WARN-RULE-010',
    code: 'WARN-RULE-010',
    name: '价格偏离度自定义表达式',
    indicatorId: 'WARN-IND-010',
    ruleType: 'CUSTOM_EXPR',
    conditionExpr: 'abs(current - benchmark) / benchmark > 10% AND volume > 0',
    severity: 'YELLOW',
    status: 'ENABLE',
    ownerName: '市场部-许斌',
    effectiveFrom: '2026-06-01',
    effectiveTo: '2026-12-31',
    dedupWindowMinutes: 10080,
    description: '偏离行业指数超过 10% 且有成交记录时触发黄色关注',
    createdAt: '2026-05-30 16:26'
  }
];

// ---------------- 内存状态 ----------------

export const warnCoreState = reactive({
  indicators: [] as WarnIndicator[],
  rules: [] as WarnRule[]
});

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

export function resetWarnCoreDemo(): void {
  warnCoreState.indicators = clone(seedIndicators);
  warnCoreState.rules = clone(seedRules);
}

resetWarnCoreDemo();

// ---------------- 工具 ----------------

function kw(v?: string | null): string {
  return (v || '').trim().toLowerCase();
}

function paginate<T>(list: T[], pageNum = 1, pageSize = 20): PageData<T> {
  const p = Math.max(1, Number(pageNum) || 1);
  const s = Math.max(1, Number(pageSize) || 20);
  const start = (p - 1) * s;
  return { rows: list.slice(start, start + s), total: list.length, pageNum: p, pageSize: s };
}

function now(): string {
  return dayjs().format('YYYY-MM-DD HH:mm');
}

let seq = 100;
function nextId(prefix: string): string {
  seq += 1;
  return `${prefix}-d${seq}`;
}

// ---------------- 指标 ----------------

export function indicatorPage(params: {
  category?: WarnCategory | null;
  keyword?: string;
  status?: IndicatorStatus | null;
  pageNum?: number;
  pageSize?: number;
}): PageData<WarnIndicator> {
  const text = kw(params.keyword);
  const list = warnCoreState.indicators.filter(i => {
    if (params.category && i.category !== params.category) return false;
    if (params.status && i.status !== params.status) return false;
    if (text && ![i.name, i.code, i.caliber, i.ownerName].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function indicatorDetail(id: string): WarnIndicator {
  const item = warnCoreState.indicators.find(i => i.id === id);
  if (!item) throw new Error('AUD-WARN-404 预警指标不存在');
  return clone(item);
}

function validateIndicator(cmd: IndicatorCmd): void {
  if (!cmd.name.trim()) throw new Error('AUD-WARN-400 指标名称不能为空');
  if (!cmd.category) throw new Error('AUD-WARN-400 请选择指标分类');
  if (cmd.thresholdMin !== null && cmd.thresholdMax !== null && Number(cmd.thresholdMin) > Number(cmd.thresholdMax)) {
    throw new Error('AUD-WARN-422 阈值下限不能大于上限');
  }
}

export function indicatorCreate(cmd: IndicatorCmd): string {
  validateIndicator(cmd);
  if (warnCoreState.indicators.some(i => i.name === cmd.name.trim())) {
    throw new Error('AUD-WARN-409 同名指标已存在');
  }
  const id = nextId('WARN-IND');
  const code = id;
  const item: WarnIndicator = {
    id,
    code,
    name: cmd.name.trim(),
    category: cmd.category,
    kind: cmd.kind,
    caliber: cmd.caliber || '',
    unit: cmd.unit || '',
    thresholdMin: cmd.thresholdMin,
    thresholdMax: cmd.thresholdMax,
    warnValue: Number(cmd.warnValue) || 0,
    currentValue: 0,
    trend: trendSeed(0, 1, 0),
    dataSource: cmd.dataSource || '',
    freq: cmd.freq || '月度',
    ownerName: cmd.ownerName || '',
    status: 'ENABLE',
    version: 'V1.0',
    updatedAt: now(),
    history: [{ version: 'V1.0', changedAt: now(), changedBy: cmd.ownerName || '系统管理员', note: '指标建档' }]
  };
  warnCoreState.indicators.unshift(item);
  return id;
}

export function indicatorUpdate(id: string, cmd: IndicatorCmd): void {
  const item = warnCoreState.indicators.find(i => i.id === id);
  if (!item) throw new Error('AUD-WARN-404 预警指标不存在');
  validateIndicator(cmd);
  if (warnCoreState.indicators.some(x => x.id !== id && x.name === cmd.name.trim())) {
    throw new Error('AUD-WARN-409 同名指标已存在');
  }
  item.name = cmd.name.trim();
  item.category = cmd.category;
  item.kind = cmd.kind;
  item.caliber = cmd.caliber;
  item.unit = cmd.unit;
  item.thresholdMin = cmd.thresholdMin;
  item.thresholdMax = cmd.thresholdMax;
  item.warnValue = Number(cmd.warnValue) || 0;
  item.dataSource = cmd.dataSource;
  item.freq = cmd.freq;
  item.ownerName = cmd.ownerName;
  const ver = Number((item.version.match(/V(\d+)/) || [0, 0])[1]) + 1;
  item.version = `V${ver}.0`;
  item.updatedAt = now();
  item.history.push({
    version: item.version,
    changedAt: now(),
    changedBy: cmd.ownerName || '系统管理员',
    note: '指标口径/阈值更新'
  });
}

export function indicatorStatus(id: string, status: IndicatorStatus): void {
  const item = warnCoreState.indicators.find(i => i.id === id);
  if (!item) throw new Error('AUD-WARN-404 预警指标不存在');
  if (status !== 'ENABLE' && status !== 'DISABLE') throw new Error('AUD-WARN-400 状态取值非法');
  item.status = status;
  item.updatedAt = now();
}

// ---------------- 规则 ----------------

export function rulePage(params: {
  indicatorId?: string;
  ruleType?: RuleType | null;
  severity?: RuleSeverity | null;
  status?: RuleStatus | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<WarnRule> {
  const text = kw(params.keyword);
  const list = warnCoreState.rules.filter(r => {
    if (params.indicatorId && r.indicatorId !== params.indicatorId) return false;
    if (params.ruleType && r.ruleType !== params.ruleType) return false;
    if (params.severity && r.severity !== params.severity) return false;
    if (params.status && r.status !== params.status) return false;
    if (text && ![r.name, r.code, r.conditionExpr, r.ownerName].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function ruleDetail(id: string): WarnRule {
  const item = warnCoreState.rules.find(r => r.id === id);
  if (!item) throw new Error('AUD-WARN-404 预警规则不存在');
  return clone(item);
}

/** 条件表达式轻量校验：非空 + 括号配平 + 必须含比较符 */
function validateExpr(expr: string, ruleType: RuleType): string {
  const text = (expr || '').trim();
  if (!text) throw new Error('AUD-WARN-400 条件表达式不能为空');
  if ((text.match(/\(/g) || []).length !== (text.match(/\)/g) || []).length) {
    throw new Error('AUD-WARN-422 条件表达式括号未配平');
  }
  if (!/[<>=!]|FOR|AND|OR|avg|benchmark|current/i.test(text)) {
    throw new Error('AUD-WARN-422 条件表达式缺少比较条件或聚合变量');
  }
  if (ruleType === 'COMBINED' && !/AND|OR/i.test(text)) {
    throw new Error('AUD-WARN-422 组合条件规则须使用 AND / OR 连接多指标条件');
  }
  return text;
}

function validateRule(cmd: RuleCmd, existingId?: string): void {
  if (!cmd.name.trim()) throw new Error('AUD-WARN-400 规则名称不能为空');
  if (!cmd.indicatorId) throw new Error('AUD-WARN-400 请选择关联指标');
  if (!warnCoreState.indicators.some(i => i.id === cmd.indicatorId)) {
    throw new Error('AUD-WARN-404 关联指标不存在');
  }
  validateExpr(cmd.conditionExpr, cmd.ruleType);
  if (warnCoreState.rules.some(x => x.id !== existingId && x.name === cmd.name.trim())) {
    throw new Error('AUD-WARN-409 同名规则已存在');
  }
}

export function ruleCreate(cmd: RuleCmd): string {
  validateRule(cmd);
  const id = nextId('WARN-RULE');
  const item: WarnRule = {
    id,
    code: id,
    name: cmd.name.trim(),
    indicatorId: cmd.indicatorId,
    ruleType: cmd.ruleType,
    conditionExpr: cmd.conditionExpr.trim(),
    severity: cmd.severity,
    status: 'ENABLE',
    ownerName: cmd.ownerName || '',
    effectiveFrom: cmd.effectiveFrom,
    effectiveTo: cmd.effectiveTo,
    dedupWindowMinutes: Number(cmd.dedupWindowMinutes) || 1440,
    description: cmd.description || '',
    createdAt: now()
  };
  warnCoreState.rules.unshift(item);
  return id;
}

export function ruleUpdate(id: string, cmd: RuleCmd): void {
  const item = warnCoreState.rules.find(r => r.id === id);
  if (!item) throw new Error('AUD-WARN-404 预警规则不存在');
  validateRule(cmd, id);
  item.name = cmd.name.trim();
  item.indicatorId = cmd.indicatorId;
  item.ruleType = cmd.ruleType;
  item.conditionExpr = cmd.conditionExpr.trim();
  item.severity = cmd.severity;
  item.ownerName = cmd.ownerName;
  item.effectiveFrom = cmd.effectiveFrom;
  item.effectiveTo = cmd.effectiveTo;
  item.dedupWindowMinutes = Number(cmd.dedupWindowMinutes) || 1440;
  item.description = cmd.description;
}

export function ruleStatus(id: string, status: RuleStatus): void {
  const item = warnCoreState.rules.find(r => r.id === id);
  if (!item) throw new Error('AUD-WARN-404 预警规则不存在');
  if (status !== 'ENABLE' && status !== 'DISABLE') throw new Error('AUD-WARN-400 状态取值非法');
  item.status = status;
}

/** 试运行：仅在内存中模拟近 12 期命中情况，不写入事件库 */
export function ruleTestRun(id: string): RuleTestResult {
  const rule = warnCoreState.rules.find(r => r.id === id);
  if (!rule) throw new Error('AUD-WARN-404 预警规则不存在');
  const indicator = warnCoreState.indicators.find(i => i.id === rule.indicatorId);
  const trend = indicator?.trend || [];
  const hitCount = trend.filter(v => v >= (indicator?.warnValue ?? 0)).length;
  const matched = hitCount > 0;
  const sample = trend.slice(0, 6).map((v, idx) => `第 ${idx + 1} 期 ${v}${indicator?.unit || ''}`);
  return {
    hit: matched,
    matchedRows: hitCount,
    sample,
    note: '试运行仅在当前数据快照上模拟匹配，不产生预警事件，也不写入预警事件库。'
  };
}

// ---------------- C08 深度补齐：删除（演示内存态，刷新复位） ----------------

/** 删除预警指标：被规则引用时阻断，避免规则悬挂 */
export function indicatorRemove(id: string): void {
  const idx = warnCoreState.indicators.findIndex(i => i.id === id);
  if (idx < 0) throw new Error('AUD-WARN-404 预警指标不存在');
  const used = warnCoreState.rules.filter(r => r.indicatorId === id);
  if (used.length) {
    throw new Error(`AUD-WARN-409 该指标被 ${used.length} 条预警规则引用，请先删除或改挂规则后再删除指标`);
  }
  warnCoreState.indicators.splice(idx, 1);
}

/** 删除预警规则（仅允许删除停用规则，启用中规则须先停用，防止误删在运行规则） */
export function ruleRemove(id: string): void {
  const idx = warnCoreState.rules.findIndex(r => r.id === id);
  if (idx < 0) throw new Error('AUD-WARN-404 预警规则不存在');
  const rule = warnCoreState.rules[idx];
  if (rule.status === 'ENABLE') {
    throw new Error('AUD-WARN-409 启用中的规则不可删除，请先停用后再删除');
  }
  warnCoreState.rules.splice(idx, 1);
}
