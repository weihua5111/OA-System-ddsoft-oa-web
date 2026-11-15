/**
 * 指标在线动态监测 — 确定性演示数据
 *
 * 依赖：@/types/api/indicator
 * 被依赖：data/service.ts（唯一消费方，视图不直接读本层）
 * 约束：后端未开工，本层是模块唯一数据来源。固定种子保证任何机器数据一致；
 *       接口落地后整层删除，service.ts 的 readers/writers 与降级分支一并移除。
 */
import type {
  AlertResult,
  AlertRule,
  AssessRow,
  BenchmarkRow,
  HomeSummary,
  Indicator,
  IndicatorDerive,
  IndicatorKind,
  IndicatorSeries,
  LampKey,
  MetaLog,
  MetaUser,
  NoticeItem,
  OpsIngestRow,
  OpsTraceRow,
  Org,
  QualityIssue,
  QualityLamp,
  QualityRow,
  QualityRule,
  RealtimeItem,
  RuleTemplate,
  Scene,
  Supervision,
  Ticket,
  TodoItem
} from '@/types/api/indicator';
import { DOMAINS, QUALITY_NATURES, SUP_STATUS } from '../constants';

/* ==================== 确定性伪随机 ==================== */

/**
 * Park–Miller 最小标准随机数发生器。
 * 20261115-chenweihua：原原型用 mulberry32（位运算），本仓 ESLint 全局禁位运算，
 * 改用纯算术 LCG——同样固定种子、同样跨机器一致，不引入规则例外。
 */
function seededRandom(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const rnd = seededRandom(20261115);

export function rf(min: number, max: number) {
  return min + rnd() * (max - min);
}

export function ri(min: number, max: number) {
  return Math.floor(rf(min, max + 1));
}

export function pick<T>(arr: T[]): T {
  return arr[ri(0, arr.length - 1)];
}

export function round(v: number, d = 2) {
  const p = 10 ** d;
  return Math.round(v * p) / p;
}

/** 率指标同比取百分点差，量指标取百分比；去年同期为 0 时不做除法 */
export function yoyOf(cum: number, cumLast: number, kind: IndicatorKind) {
  if (kind === 'rate') return round(cum - cumLast, 2);
  if (cumLast === 0) return 0;
  return round(((cum - cumLast) / cumLast) * 100, 2);
}

/* ==================== 组织树 ==================== */

export const ORGS: Org[] = [
  {
    id: 'HQ',
    name: '集团总部',
    level: 1,
    children: [
      {
        id: 'GD',
        name: '广东电网',
        level: 2,
        children: [
          { id: 'GD01', name: '广州供电局', level: 3 },
          { id: 'GD02', name: '珠海供电局', level: 3 },
          { id: 'GD03', name: '佛山供电局', level: 3 },
          { id: 'GD04', name: '东莞供电局', level: 3 }
        ]
      },
      {
        id: 'GX',
        name: '广西电网',
        level: 2,
        children: [
          { id: 'GX01', name: '南宁供电局', level: 3 },
          { id: 'GX02', name: '柳州供电局', level: 3 },
          { id: 'GX03', name: '桂林供电局', level: 3 }
        ]
      },
      {
        id: 'YN',
        name: '云南电网',
        level: 2,
        children: [
          { id: 'YN01', name: '昆明供电局', level: 3 },
          { id: 'YN02', name: '曲靖供电局', level: 3 },
          { id: 'YN03', name: '大理供电局', level: 3 }
        ]
      },
      {
        id: 'GZ',
        name: '贵州电网',
        level: 2,
        children: [
          { id: 'GZ01', name: '贵阳供电局', level: 3 },
          { id: 'GZ02', name: '遵义供电局', level: 3 },
          { id: 'GZ03', name: '六盘水供电局', level: 3 }
        ]
      },
      {
        id: 'SZ',
        name: '深圳供电',
        level: 2,
        children: [
          { id: 'SZ01', name: '福田供电局', level: 3 },
          { id: 'SZ02', name: '南山供电局', level: 3 },
          { id: 'SZ03', name: '宝安供电局', level: 3 }
        ]
      }
    ]
  }
];

function flattenOrgs(list: Org[]): Org[] {
  return list.flatMap(o => [o, ...(o.children ? flattenOrgs(o.children) : [])]);
}

export const ORG_FLAT: Org[] = flattenOrgs(ORGS);

export const SECONDARY: Org[] = ORGS[0].children ?? [];

export function orgById(id: string) {
  return ORG_FLAT.find(o => o.id === id) ?? null;
}

/* ==================== 指标字典 ==================== */

type IndicatorSeed = Pick<
  Indicator,
  'id' | 'code' | 'name' | 'domain' | 'unit' | 'kind' | 'dir' | 'dept' | 'base' | 'target' | 'source' | 'cycle'
>;

const INDICATOR_SEEDS: IndicatorSeed[] = [
  {
    id: 'I01',
    code: 'YW-001',
    name: '营业收入',
    domain: '业务指标',
    unit: '亿元',
    kind: 'amount',
    dir: 1,
    dept: '财务部',
    base: 480,
    target: 5600,
    source: '接口直采',
    cycle: '月'
  },
  {
    id: 'I02',
    code: 'YW-002',
    name: '利润总额',
    domain: '业务指标',
    unit: '亿元',
    kind: 'amount',
    dir: 1,
    dept: '财务部',
    base: 42,
    target: 500,
    source: '接口直采',
    cycle: '月'
  },
  {
    id: 'I03',
    code: 'YW-003',
    name: '净利润',
    domain: '业务指标',
    unit: '亿元',
    kind: 'amount',
    dir: 1,
    dept: '财务部',
    base: 33,
    target: 400,
    source: '接口直采',
    cycle: '月'
  },
  {
    id: 'I04',
    code: 'YW-004',
    name: '经济增加值(EVA)',
    domain: '业务指标',
    unit: '亿元',
    kind: 'amount',
    dir: 1,
    dept: '财务部',
    base: 18,
    target: 220,
    source: '动态获取',
    cycle: '月'
  },
  {
    id: 'I05',
    code: 'YW-005',
    name: '备付金率',
    domain: '业务指标',
    unit: '%',
    kind: 'rate',
    dir: 1,
    dept: '财务部',
    base: 8.6,
    target: 9.0,
    source: '接口直采',
    cycle: '月'
  },
  {
    id: 'I06',
    code: 'SC-001',
    name: '有损线损率',
    domain: '生产指标',
    unit: '%',
    kind: 'rate',
    dir: -1,
    dept: '生产技术部',
    base: 5.8,
    target: 5.5,
    source: '接口直采',
    cycle: '月'
  },
  {
    id: 'I07',
    code: 'SC-002',
    name: '10千伏及以下线损率',
    domain: '生产指标',
    unit: '%',
    kind: 'rate',
    dir: -1,
    dept: '生产技术部',
    base: 6.4,
    target: 6.0,
    source: '接口直采',
    cycle: '月'
  },
  {
    id: 'I08',
    code: 'SC-003',
    name: 'A类电压合格率',
    domain: '生产指标',
    unit: '%',
    kind: 'rate',
    dir: 1,
    dept: '生产技术部',
    base: 99.2,
    target: 99.5,
    source: '接口直采',
    cycle: '月'
  },
  {
    id: 'I09',
    code: 'SC-004',
    name: '用户平均故障停电时间(中压)',
    domain: '生产指标',
    unit: '小时',
    kind: 'amount',
    dir: -1,
    dept: '生产技术部',
    base: 3.2,
    target: 2.8,
    source: '接口直采',
    cycle: '月'
  },
  {
    id: 'I10',
    code: 'SC-005',
    name: '紧急缺陷消缺及时率',
    domain: '生产指标',
    unit: '%',
    kind: 'rate',
    dir: 1,
    dept: '生产技术部',
    base: 96.5,
    target: 98.0,
    source: '接口直采',
    cycle: '月'
  },
  {
    id: 'I11',
    code: 'JY-001',
    name: '库存周转率',
    domain: '经营指标',
    unit: '次',
    kind: 'rate',
    dir: 1,
    dept: '供应链部',
    base: 4.2,
    target: 4.6,
    source: '动态获取',
    cycle: '月'
  },
  {
    id: 'I12',
    code: 'JY-002',
    name: '公开采购率',
    domain: '经营指标',
    unit: '%',
    kind: 'rate',
    dir: 1,
    dept: '供应链部',
    base: 92.0,
    target: 95.0,
    source: '接口直采',
    cycle: '月'
  },
  {
    id: 'I13',
    code: 'JY-003',
    name: '合同签订及时率',
    domain: '经营指标',
    unit: '%',
    kind: 'rate',
    dir: 1,
    dept: '法规部',
    base: 94.0,
    target: 97.0,
    source: '接口直采',
    cycle: '月'
  },
  {
    id: 'I14',
    code: 'JY-004',
    name: '公文处理时效',
    domain: '经营指标',
    unit: '天',
    kind: 'amount',
    dir: -1,
    dept: '办公室',
    base: 2.6,
    target: 2.0,
    source: '接口直采',
    cycle: '月'
  },
  {
    id: 'I15',
    code: 'JY-005',
    name: '全员劳动生产率',
    domain: '经营指标',
    unit: '万元/人',
    kind: 'amount',
    dir: 1,
    dept: '人力资源部',
    base: 38,
    target: 42,
    source: '动态获取',
    cycle: '月'
  },
  {
    id: 'I16',
    code: 'ZL-001',
    name: '国际化经营指数',
    domain: '战略指标',
    unit: '指数',
    kind: 'rate',
    dir: 1,
    dept: '战略部',
    base: 72,
    target: 80,
    source: '动态获取',
    cycle: '月'
  },
  {
    id: 'I17',
    code: 'ZL-002',
    name: '改革三年行动任务完成率',
    domain: '战略指标',
    unit: '%',
    kind: 'rate',
    dir: 1,
    dept: '战略部',
    base: 88,
    target: 100,
    source: '人工填报',
    cycle: '月'
  },
  {
    id: 'I18',
    code: 'ZL-003',
    name: '新增发明专利授权数完成率',
    domain: '战略指标',
    unit: '%',
    kind: 'rate',
    dir: 1,
    dept: '科技部',
    base: 76,
    target: 100,
    source: '人工填报',
    cycle: '月'
  },
  {
    id: 'I19',
    code: 'ZL-004',
    name: '世界一流对标综合指数',
    domain: '战略指标',
    unit: '指数',
    kind: 'rate',
    dir: 1,
    dept: '战略部',
    base: 81,
    target: 88,
    source: '数据采集',
    cycle: '月'
  },
  {
    id: 'I20',
    code: 'FY-001',
    name: '成本费用占营业收入比重',
    domain: '费用指标',
    unit: '%',
    kind: 'rate',
    dir: -1,
    dept: '财务部',
    base: 86.5,
    target: 85.0,
    source: '接口直采',
    cycle: '月'
  },
  {
    id: 'I21',
    code: 'FY-002',
    name: '带息负债融资成本率',
    domain: '费用指标',
    unit: '%',
    kind: 'rate',
    dir: -1,
    dept: '财务部',
    base: 3.9,
    target: 3.6,
    source: '接口直采',
    cycle: '月'
  },
  {
    id: 'I22',
    code: 'FY-003',
    name: '研究开发费投入强度',
    domain: '费用指标',
    unit: '%',
    kind: 'rate',
    dir: 1,
    dept: '科技部',
    base: 2.4,
    target: 2.8,
    source: '接口直采',
    cycle: '月'
  },
  {
    id: 'I23',
    code: 'FY-004',
    name: '人事费用率',
    domain: '费用指标',
    unit: '%',
    kind: 'rate',
    dir: -1,
    dept: '人力资源部',
    base: 12.8,
    target: 12.2,
    source: '动态获取',
    cycle: '月'
  },
  {
    id: 'I24',
    code: 'KH-001',
    name: '用电办理满意度',
    domain: '客户满意度',
    unit: '%',
    kind: 'rate',
    dir: 1,
    dept: '市场营销部',
    base: 94.6,
    target: 96.0,
    source: '人工填报',
    cycle: '月'
  },
  {
    id: 'I25',
    code: 'KH-002',
    name: '停电处理满意度',
    domain: '客户满意度',
    unit: '%',
    kind: 'rate',
    dir: 1,
    dept: '市场营销部',
    base: 92.8,
    target: 95.0,
    source: '人工填报',
    cycle: '月'
  },
  {
    id: 'I26',
    code: 'KH-003',
    name: '12398投诉举报(有责)',
    domain: '客户满意度',
    unit: '件',
    kind: 'amount',
    dir: -1,
    dept: '市场营销部',
    base: 6,
    target: 4,
    source: '接口直采',
    cycle: '月'
  }
];

const SRC_SYSTEMS = ['财务管理系统', '电网管理平台', '营销管理系统', '调度自动化系统', '合同管理应用'];

/**
 * 数据新鲜度：按采集周期给出应有的更新节奏，
 * 少量指标刻意滞后，用来演示「数据已 N 天未更新」的 stale 标记。
 */
function staleDaysOf(idx: number, cycle: string): number {
  if (idx % 17 === 9) return 95;
  if (idx % 13 === 5) return 40;
  if (idx % 11 === 3) return 9;
  return cycle === '日' ? 1 : 2;
}

function daysAgoText(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  const p = (n: number) => `${n}`.padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} 08:30`;
}

function buildIndicator(seed: IndicatorSeed, idx: number): Indicator {
  return {
    ...seed,
    dataUpdatedAt: daysAgoText(staleDaysOf(idx, seed.cycle)),
    definition: `${seed.name}是反映${seed.domain.replace('指标', '')}领域的核心度量指标，纳入集团指标字典统一管理。`,
    formula: seed.kind === 'rate' ? '分子数据项 / 分母数据项 × 100%' : '∑ 各源端系统当期发生额',
    precision: seed.unit === '亿元' ? 1 : 2,
    boards: ['管制', '新兴', '国际', '金融', '共享'],
    levels: '网/省/地/县/所',
    firstOut: '每月 5 日前',
    status: idx % 9 === 8 ? '停用' : '启用',
    monitorStatus: idx % 7 === 6 ? '未纳入监测' : '监测中',
    ingestStatus: idx % 6 === 5 ? '未接入' : '已接入',
    calibers: [
      { name: '默认口径', isDefault: true, enabled: true, ingested: true, note: '集团统一统计口径' },
      {
        name: '快报口径',
        isDefault: false,
        enabled: idx % 3 !== 0,
        ingested: idx % 4 !== 0,
        note: '统计快报口径，范围略有差异'
      }
    ],
    tech: {
      platformCode: `PLT-${seed.code}`,
      attr: seed.kind === 'rate' ? '率指标' : '量指标',
      personal: idx % 5 === 0 ? '是' : '否',
      yoyFormula: '(本年累计 - 去年同期累计) / 去年同期累计 × 100%',
      momFormula: '(本期 - 上期) / 上期 × 100%',
      devFormula: '(实际值 - 目标值) / 目标值 × 100%',
      valueType: seed.kind === 'rate' ? '相对数' : '绝对数',
      monitorCycle: seed.cycle,
      minCycle: seed.cycle,
      srcSystem: pick(SRC_SYSTEMS),
      srcUnit: seed.unit,
      sourceWay: seed.source,
      refreshRange: 'T-1 月',
      dispatchFreq: seed.cycle === '月' ? '每月 5 日' : '每日'
    }
  };
}

export const INDICATORS: Indicator[] = INDICATOR_SEEDS.map(buildIndicator);

export function indById(id: string) {
  return INDICATORS.find(i => i.id === id) ?? null;
}

/* ==================== 月度序列与派生值 ==================== */

export const MONTHS: string[] = [
  ...Array.from({ length: 12 }, (_, i) => `2025-${String(i + 1).padStart(2, '0')}`),
  ...Array.from({ length: 12 }, (_, i) => `2026-${String(i + 1).padStart(2, '0')}`)
];

/** 2026-10：本年 1~10 月有数，11/12 月为空 */
export const CURRENT_MONTH_IDX = 21;

export const SERIES: Record<string, IndicatorSeries> = {};

function buildSeries(ind: Indicator): IndicatorSeries {
  const lastYear: number[] = [];
  const thisYear: (number | null)[] = [];
  const plan: number[] = [];
  const seasonAmp = ind.kind === 'rate' ? 0.015 : 0.12;
  for (let m = 0; m < 12; m += 1) {
    const season = 1 + seasonAmp * Math.sin((m / 12) * Math.PI * 2 + (ind.dir > 0 ? 0 : Math.PI));
    let ly = ind.base * season * rf(0.94, 1.06);
    const growth = ind.dir > 0 ? rf(1.02, 1.1) : rf(0.9, 0.98);
    let ty = ly * growth * rf(0.97, 1.03);
    if (ind.kind === 'rate') {
      ly = Math.min(99.9, Math.max(0.1, ly));
      ty = Math.min(99.9, Math.max(0.1, ty));
    }
    lastYear.push(round(ly, ind.precision));
    thisYear.push(m < 10 ? round(ty, ind.precision) : null);
    const monthPlan = (ind.target / 12) * (ind.kind === 'rate' ? 1 : season);
    plan.push(round(ind.kind === 'rate' ? ind.target : monthPlan, ind.precision));
  }
  return { lastYear, thisYear, plan };
}

export const DERIVE: Record<string, IndicatorDerive> = {};

export function derive(ind: Indicator): IndicatorDerive {
  const s = SERIES[ind.id];
  const cur = s.thisYear[9] ?? 0;
  const prev = s.thisYear[8] ?? 0;
  let cumLY = 0;
  let cumTY = 0;
  let n = 0;
  for (let i = 0; i < 10; i += 1) {
    cumLY += s.lastYear[i];
    const v = s.thisYear[i];
    if (typeof v === 'number') {
      cumTY += v;
      n += 1;
    }
  }
  const cum = ind.kind === 'rate' ? round(cumTY / n, ind.precision) : round(cumTY, ind.precision);
  const cumLast = ind.kind === 'rate' ? round(cumLY / 10, ind.precision) : round(cumLY, ind.precision);
  const yoyDelta = ind.kind === 'rate' ? round(cum - cumLast, 2) : round(cum - cumLast, ind.precision);
  const yoy = yoyOf(cum, cumLast, ind.kind);
  return {
    cur,
    prev,
    cum,
    cumLast,
    yoy,
    yoyDelta,
    mom: prev ? round(((cur - prev) / prev) * 100, 2) : 0,
    momDelta: round(cur - prev, ind.precision),
    yearRate: ind.target ? round((cum / ind.target) * 100, 1) : 0
  };
}

INDICATORS.forEach(ind => {
  SERIES[ind.id] = buildSeries(ind);
  DERIVE[ind.id] = derive(ind);
});

/** 字典新增指标时补齐序列与派生值，否则详情页取数为空 */
export function registerIndicator(ind: Indicator) {
  INDICATORS.push(ind);
  const lastYear: number[] = [];
  const thisYear: (number | null)[] = [];
  const plan: number[] = [];
  for (let m = 0; m < 12; m += 1) {
    const v = ind.base * rf(0.95, 1.05);
    lastYear.push(round(v, ind.precision));
    thisYear.push(m < 10 ? round(v * 1.04, ind.precision) : null);
    plan.push(round(ind.kind === 'rate' ? ind.target : ind.target / 12, ind.precision));
  }
  SERIES[ind.id] = { lastYear, thisYear, plan };
  DERIVE[ind.id] = derive(ind);
}

/* ==================== 预警规则与结果 ==================== */

export const RULE_TEMPLATES: RuleTemplate[] = [
  { id: 1, type: '阈值型', name: '完成率阈值（正向量指标默认）' },
  { id: 2, type: '阈值型', name: '完成率阈值（负向量指标默认）' },
  { id: 3, type: '阈值型', name: '完成值阈值（正向率指标默认）' },
  { id: 4, type: '阈值型', name: '完成值阈值（负向率指标默认）' },
  { id: 5, type: '偏差型', name: '目标值偏差阈值1' },
  { id: 6, type: '偏差型', name: '目标值偏差阈值3' },
  { id: 7, type: '偏差型', name: '目标值偏差阈值2' },
  { id: 8, type: '偏差型', name: '目标值偏差阈值4' },
  { id: 9, type: '比较型', name: '量指标年度目标值年度规则（正向）' },
  { id: 10, type: '比较型', name: '量指标年度目标值年度规则（负向）' },
  { id: 11, type: '偏差型', name: '率指标年度目标值1' },
  { id: 12, type: '偏差型', name: '率指标年度目标值2' },
  { id: 13, type: '关联型', name: '关联指标预警规则' },
  { id: 14, type: '组合型', name: '多条件预警规则' }
];

const RULE_SCENES = ['经营业绩考核', '计划预算监控', '运营监控'];

function defaultTemplateId(ind: Indicator) {
  if (ind.kind === 'rate') return ind.dir > 0 ? 3 : 4;
  return ind.dir > 0 ? 1 : 2;
}

export const RULES: AlertRule[] = INDICATORS.flatMap((ind, idx) => {
  if (ind.monitorStatus !== '监测中') return [];
  const tplId = idx % 5 === 0 ? 5 : defaultTemplateId(ind);
  return [
    {
      id: `R${ind.id}`,
      indicatorId: ind.id,
      indicatorName: ind.name,
      caliber: '默认口径',
      scene: pick(RULE_SCENES),
      level: '网/省/地',
      cycle: ind.cycle,
      effective: '2026-01-01',
      valid: '长期有效',
      templateId: tplId,
      templateName: RULE_TEMPLATES[tplId - 1].name,
      enabled: true,
      monitorItem: '累计值',
      thresholds: { good: 1.5, normal: 0.5, watch: -0.5, warn: -1.5 },
      levels: 4
    }
  ];
});

/** 偏差 → 灯色：正向指标偏差越大越好，负向反之 */
export function devToLevel(dev: number, dir: number): LampKey {
  const d = dev * (dir > 0 ? 1 : -1);
  if (d >= 1.5) return 'good';
  if (d >= -0.5) return 'normal';
  if (d >= -1.5) return 'watch';
  return 'warn';
}

/** 连续预警期数：只有关注/预警两级会累积，正常与完成较好归零 */
function streakOf(level: LampKey) {
  if (level === 'warn') return ri(1, 4);
  if (level === 'watch') return ri(0, 2);
  return 0;
}

/**
 * 演示告警结果覆盖近三期（8/9/10 月）：
 * 只有一期的话，元监控只能拿一期去评价检测器，准确率/覆盖率都会失真。
 */
const ALERT_CYCLES = ['2026-08', '2026-09', '2026-10'];

export const ALERT_RESULTS: AlertResult[] = INDICATORS.flatMap(ind => {
  if (ind.monitorStatus !== '监测中') return [];
  return ALERT_CYCLES.flatMap((cycle, ci) => {
    return SECONDARY.map(org => {
      const dev = round(rf(-2.5, 2.5) * (ind.dir > 0 ? 1 : -1), 2);
      const level = devToLevel(dev, ind.dir);
      const streak = streakOf(level);
      return {
        id: `AR-${ind.id}-${org.id}-${cycle}`,
        indicatorId: ind.id,
        indicatorName: ind.name,
        unitId: org.id,
        unitName: org.name,
        cycle,
        value: round(DERIVE[ind.id].cur * ((ci + 8) / 10), ind.precision),
        target: ind.target,
        dev,
        level,
        streak,
        ruleId: `R${ind.id}`,
        precision: ind.precision,
        dir: ind.dir
      };
    });
  });
});

/* ==================== 数据质量 ==================== */

function qualityLamp(r: number): QualityLamp {
  if (r < 0.72) return 'green';
  if (r < 0.86) return 'yellow';
  if (r < 0.95) return 'red';
  return 'gray';
}

export const QUALITY: QualityRow[] = INDICATORS.flatMap(ind =>
  SECONDARY.map(org => ({
    indicatorId: ind.id,
    indicatorName: ind.name,
    unitId: org.id,
    unitName: org.name,
    cells: Object.fromEntries(QUALITY_NATURES.map(nat => [nat, qualityLamp(rnd())])) as Record<string, QualityLamp>
  }))
);

const ISSUE_DESCS = ['出数逾期', '数据项缺失', '三端数值不一致', '累计值越限', '同比波动超阈值'];
const ISSUE_STATUS = ['待处理', '处理中', '已闭环'];

let issueSeq = 0;

export const QUALITY_ISSUES: QualityIssue[] = QUALITY.flatMap(q =>
  QUALITY_NATURES.flatMap(nat => {
    const lamp = q.cells[nat];
    const hit = lamp === 'red' || (lamp === 'yellow' && rnd() < 0.3);
    if (!hit) return [];
    issueSeq += 1;
    return [
      {
        id: `QI${issueSeq}`,
        indicatorId: q.indicatorId,
        indicatorName: q.indicatorName,
        unitId: q.unitId,
        unitName: q.unitName,
        nature: nat,
        level: lamp,
        desc: `${nat}异常：${pick(ISSUE_DESCS)}`,
        foundAt: `2026-10-${ri(1, 28)}`,
        days: ri(1, 12),
        status: pick(ISSUE_STATUS)
      }
    ];
  })
);

export const QUALITY_RULES: QualityRule[] = [
  { nature: '及时性', rule: '出数逾期>1天=红；逾期1天=黄；按时/提前=绿；未出数=灰', item: '首次出数时间（每月5日前）' },
  { nature: '完整性', rule: '本级出数不完整=红；下级不完整=黄；全部完整=绿；未出数=灰', item: '数据项完整率' },
  {
    nature: '合理性',
    rule: '7种判别：按率/按值/阈值/对标指标/对标倍率/对标线性函数/对标算数公式',
    item: '当期值/累计值/同比/环比'
  },
  { nature: '一致性', rule: '源系统—数据中心—运管平台三端一致；本级不一致=红，下级=黄', item: '三端数值比对' }
];

/* ==================== 工单与督办 ==================== */

function ticketFlow(status: string, at: string): Ticket['flow'] {
  return [
    { step: '运监发起', actor: '张运监', time: `${at} 09:00`, done: true },
    { step: '运监主管审批', actor: '王主管', time: `${at} 14:00`, done: status !== '待处理' },
    { step: '责任人处理反馈', actor: '陈责任', time: `${at} 10:00`, done: status === '处理完成' },
    { step: '运监确认', actor: '张运监', time: `${at} 16:00`, done: status === '处理完成' }
  ];
}

const ALERT_TICKETS: Ticket[] = ALERT_RESULTS.filter(a => a.level === 'warn')
  .slice(0, 8)
  .map((a, i) => {
    const type = i % 3 === 2 ? '数据质量工单' : '指标预警通知单';
    const status = pick(['待处理', '处理中', '处理完成']);
    const at = `2026-10-${String(ri(1, 25)).padStart(2, '0')}`;
    return {
      id: `WO2026${1001 + i}`,
      type,
      indicatorId: a.indicatorId,
      indicatorName: a.indicatorName,
      unitId: a.unitId,
      unitName: a.unitName,
      title: `${a.indicatorName}预警处置`,
      initiator: type === '数据质量工单' ? '质量引擎(自动)' : pick(['张运监', '李运监']),
      createdAt: at,
      status,
      level: a.level,
      flow: ticketFlow(status, at),
      feedback: status === '处理完成' ? '已完成整改，指标回归正常区间。' : ''
    };
  });

const QUALITY_TICKETS: Ticket[] = QUALITY_ISSUES.slice(0, 4).map((q, i) => ({
  id: `WO2026${1009 + i}`,
  type: '数据质量预警通知单',
  indicatorId: q.indicatorId,
  indicatorName: q.indicatorName,
  unitId: q.unitId,
  unitName: q.unitName,
  title: `${q.indicatorName}数据质量处置`,
  initiator: '质量引擎(自动)',
  createdAt: q.foundAt,
  status: pick(['待处理', '处理中']),
  level: q.level === 'red' ? 'warn' : 'watch',
  flow: [
    { step: '运监发起', actor: '质量引擎', time: `${q.foundAt} 08:00`, done: true },
    { step: '运监主管审批', actor: '王主管', time: '', done: false },
    { step: '责任人处理反馈', actor: '陈责任', time: '', done: false },
    { step: '运监确认', actor: '张运监', time: '', done: false }
  ],
  feedback: ''
}));

export const TICKETS: Ticket[] = [...ALERT_TICKETS, ...QUALITY_TICKETS];

const SUP_CONTENTS = [
  '线损率专项整改',
  '电费回收攻坚',
  '客户满意度提升',
  '研发投入达标',
  '采购合规专项',
  '停电时间压降'
];
const SUP_DEPTS = ['生产技术部', '市场营销部', '财务部', '科技部', '供应链部'];
const SUP_TYPES = ['年度重点', '专项督办', '整改督办'];

export const SUPERVISION: Supervision[] = Array.from({ length: 12 }, (_, i) => {
  const status = pick(SUP_STATUS);
  return {
    id: `SUP${101 + i}`,
    content: `${pick(SUP_CONTENTS)}任务${i + 1}`,
    dept: pick(SUP_DEPTS),
    unitId: pick(SECONDARY).id,
    planDate: `2026-${ri(10, 12)}-${ri(1, 28)}`,
    status,
    progress: status === '已办结' ? 100 : ri(15, 90),
    type: pick(SUP_TYPES)
  };
});

/* ==================== 场景 / 实时 / 待办 / 资讯 ==================== */

export const SCENES: Scene[] = [
  {
    id: 'SC01',
    name: '经营业绩考核监测',
    domain: '业务指标',
    cat: '管制',
    level: '网/省/地',
    visits: 1286,
    applies: 42,
    favorites: 98,
    followed: true,
    perm: true
  },
  {
    id: 'SC02',
    name: '计划预算执行监控',
    domain: '费用指标',
    cat: '管制',
    level: '网/省',
    visits: 964,
    applies: 31,
    favorites: 76,
    followed: true,
    perm: true
  },
  {
    id: 'SC03',
    name: '线损精益管理',
    domain: '生产指标',
    cat: '管制',
    level: '网/省/地/县',
    visits: 822,
    applies: 25,
    favorites: 61,
    followed: false,
    perm: true
  },
  {
    id: 'SC04',
    name: '客户满意度全景',
    domain: '客户满意度',
    cat: '管制',
    level: '网/省/地',
    visits: 712,
    applies: 19,
    favorites: 55,
    followed: false,
    perm: true
  },
  {
    id: 'SC05',
    name: '世界一流对标',
    domain: '战略指标',
    cat: '共性',
    level: '网/省',
    visits: 655,
    applies: 22,
    favorites: 48,
    followed: true,
    perm: true
  },
  {
    id: 'SC06',
    name: '供应链合规监控',
    domain: '经营指标',
    cat: '管制',
    level: '网/省/地',
    visits: 540,
    applies: 15,
    favorites: 38,
    followed: false,
    perm: true
  },
  {
    id: 'SC07',
    name: '研发投入强度监测',
    domain: '费用指标',
    cat: '个性',
    level: '网/省',
    visits: 431,
    applies: 12,
    favorites: 29,
    followed: false,
    perm: true
  },
  {
    id: 'SC08',
    name: '改革任务跟踪',
    domain: '战略指标',
    cat: '共性',
    level: '网/省',
    visits: 388,
    applies: 9,
    favorites: 24,
    followed: false,
    perm: true
  },
  {
    id: 'SC09',
    name: '产业金融驾驶舱',
    domain: '业务指标',
    cat: '非管制',
    level: '网',
    visits: 302,
    applies: 7,
    favorites: 18,
    followed: false,
    perm: false
  },
  {
    id: 'SC10',
    name: '国际化经营监测',
    domain: '战略指标',
    cat: '非管制',
    level: '网',
    visits: 256,
    applies: 5,
    favorites: 12,
    followed: false,
    perm: false
  }
];

export const REALTIME: RealtimeItem[] = [
  { id: 'RT01', name: '今日直采数据量', unit: '万条', value: 128.6, yoy: 12.4 },
  { id: 'RT02', name: '实时采集成功率', unit: '%', value: 99.2, yoy: 0.6 },
  { id: 'RT03', name: '在线监测指标数', unit: '个', value: 308, yoy: 8.1 },
  { id: 'RT04', name: '当前待处理工单', unit: '张', value: 7, yoy: -12.5 },
  { id: 'RT05', name: '今日新增预警', unit: '条', value: 12, yoy: -8.3 }
].map(rt => ({ ...rt, curve: Array.from({ length: 24 }, () => round(rt.value * rf(0.7, 1.15), 1)) }));

export const TODOS: TodoItem[] = [
  { type: '消息通知待办', count: 3, route: '/indicator/ticket' },
  {
    type: '指标预警工单待办',
    count: TICKETS.filter(t => t.type === '指标预警通知单' && t.status !== '处理完成').length,
    route: '/indicator/ticket'
  },
  { type: '数据预警工单待办', count: 2, route: '/indicator/ticket' },
  {
    type: '数据质量工单待办',
    count: TICKETS.filter(t => t.type === '数据质量工单' && t.status !== '处理完成').length,
    route: '/indicator/ticket'
  },
  { type: '数据修正工单待办', count: 1, route: '/indicator/ticket' },
  { type: '指标信息修改工单待办', count: 1, route: '/indicator/dict' }
];

export const NOTICES: NoticeItem[] = [
  { type: '版本更新', text: 'V2.1 发布：首页调整为六大模块，新增数据源一键切换', date: '2026-11-15' },
  { type: '运营公告', text: '11 月指标出数窗口：请各单位每月 5 日前完成首次出数', date: '2026-11-01' },
  { type: '运营公告', text: '数据质量月度通报：本期问题闭环率 96.2%，达标', date: '2026-11-03' },
  { type: '版本更新', text: '预警规则模板库新增关联型/组合型两类模板', date: '2026-11-10' }
];

/* ==================== 首页统计 / 考核 / 运营 ==================== */

export const HOME_SUMMARY: HomeSummary = {
  total: 1872,
  ingested: 1155,
  rate: 61.7,
  direct: 908,
  manual: 247,
  monitored: 308,
  demoCount: INDICATORS.length,
  deptStats: DOMAINS.map(d => ({
    dept: d,
    warn: ri(1, 6),
    watch: ri(2, 8),
    ingested: ri(120, 260),
    monitored: ri(30, 70),
    qRed: ri(0, 4),
    qYellow: ri(1, 6)
  })),
  unitIngest: SECONDARY.map(o => {
    const total = ri(320, 520);
    const ingested = Math.round(total * rf(0.5, 0.8));
    return {
      unitId: o.id,
      unitName: o.name,
      total,
      ingested,
      direct: Math.round(ingested * rf(0.6, 0.9)),
      rate: round((ingested / total) * 100, 1)
    };
  })
};

export const ASSESS: AssessRow[] = SECONDARY.map(o => {
  const eff = round(rf(78, 96), 1);
  const qual = round(rf(80, 98), 1);
  return {
    unitId: o.id,
    unitName: o.name,
    eff,
    qual,
    coef: round(rf(0.9, 1.1), 2),
    total: round(eff * 0.6 + qual * 0.4, 1),
    leaderScore: null,
    rank: 0
  };
})
  .sort((a, b) => b.total - a.total)
  .map((a, i) => ({ ...a, rank: i + 1 }));

export const BENCHMARK: BenchmarkRow[] = INDICATORS.slice(0, 8).map(ind => {
  const d = DERIVE[ind.id];
  const risk = round(ind.target * 0.9, 2);
  return {
    indicatorId: ind.id,
    indicatorName: ind.name,
    unit: ind.unit,
    vsTarget: { value: d.cum, target: ind.target, dev: round(((d.cum - ind.target) / ind.target) * 100, 2) },
    vsHistory: { value: d.cum, last: d.cumLast, yoy: d.yoy },
    vsRisk: { value: d.cum, risk, margin: round(((d.cum - ind.target * 0.9) / (ind.target * 0.9)) * 100, 2) }
  };
});

export const OPS_INGEST: OpsIngestRow[] = [
  { system: '财务管理系统', indicators: 6, direct: 6, rate: 100, freq: '月(T+1)', status: '正常' },
  { system: '电网管理平台', indicators: 8, direct: 7, rate: 87.5, freq: '日', status: '正常' },
  { system: '营销管理系统', indicators: 5, direct: 4, rate: 80, freq: '日', status: '正常' },
  { system: '调度自动化系统', indicators: 3, direct: 3, rate: 100, freq: '实时', status: '正常' },
  { system: '合同管理应用', indicators: 2, direct: 2, rate: 100, freq: '实时', status: '正常' },
  { system: '人工填报平台', indicators: 4, direct: 0, rate: 0, freq: '月', status: '正常' }
];

export const OPS_TRACE: OpsTraceRow[] = INDICATORS.slice(0, 10).map((ind, i) => ({
  indicatorId: ind.id,
  indicatorName: ind.name,
  srcSystem: ind.tech.srcSystem,
  realSrc: i % 3 === 0 ? '数据中心(过渡加工)' : ind.tech.srcSystem,
  table: `TWB_${ind.code.replace('-', '_')}`,
  field: `VALUE_${ind.id}`,
  way: ind.source,
  freq: ind.cycle,
  status: i % 4 === 3 ? '待补溯' : '已完成',
  chain: { src: 'green', dc: i % 4 === 3 ? 'yellow' : 'green', platform: 'green' }
}));

export const META_USERS: MetaUser[] = [
  { name: '张明', role: '集团运监人员', unit: '集团总部', lastLogin: '2026-11-15 08:55' },
  { name: '王强', role: '运监主管', unit: '集团总部', lastLogin: '2026-11-15 09:10' },
  { name: '陈莉', role: '指标责任人', unit: '财务部', lastLogin: '2026-11-14 17:40' },
  { name: '刘洋', role: '省级运监人员', unit: '广东电网', lastLogin: '2026-11-15 08:30' },
  { name: '赵敏', role: '领导', unit: '集团总部', lastLogin: '2026-11-13 10:20' }
];

export const META_LOGS: MetaLog[] = [
  { time: '2026-11-15 08:55', user: '张明', action: '登录', ip: '10.20.1.15' },
  { time: '2026-11-15 09:02', user: '张明', action: '查看单指标页·利润总额', ip: '10.20.1.15' },
  { time: '2026-11-15 09:10', user: '王强', action: '审批工单 WO20261002', ip: '10.20.1.22' },
  { time: '2026-11-15 09:12', user: '刘洋', action: '切换视角·广东电网', ip: '10.21.3.8' }
];
