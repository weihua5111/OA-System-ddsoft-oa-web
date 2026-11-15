/**
 * 指标在线动态监测 — 治理与订阅域演示种子数据
 *
 * 依赖：data/demo.ts（指标、组织、溯源台账、场景）
 * 被依赖：data/service.ts
 * 约束：① 确定性生成，刷新不跳数；② 演示态可写，写操作覆盖层另存；
 *       ③ 这里的"语义层/血缘/订阅/告警治理"是需求书未写全但专业系统必备的部分，
 *          接口落地后由后端按同名键供给，本文件随 demo/overrides 一并删除。
 */
import type {
  AlertInhibition,
  AlertRoute,
  AlertSilence,
  IndicatorRelation,
  LineageEdge,
  LineageGraph,
  LineageImpact,
  LineageNode,
  NotifyChannel,
  SemanticEntity,
  Subscription,
  UnitConversion
} from '@/types/api/indicator';
import { INDICATORS, OPS_TRACE, round } from './demo';

/* ==================== 语义层 ==================== */

/** 语义维度池：按指标域给出可分组维度 */
const DIMENSION_POOL: Record<string, { name: string; code: string; type: string }[]> = {
  业务指标: [
    { name: '业务板块', code: 'board', type: '枚举' },
    { name: '时间', code: 'month', type: '日期' },
    { name: '单位', code: 'unit', type: '组织' }
  ],
  生产指标: [
    { name: '电压等级', code: 'voltage', type: '枚举' },
    { name: '设备类别', code: 'device', type: '枚举' },
    { name: '时间', code: 'month', type: '日期' }
  ],
  经营指标: [
    { name: '成本中心', code: 'cost_center', type: '组织' },
    { name: '产品线', code: 'product', type: '枚举' },
    { name: '时间', code: 'month', type: '日期' }
  ],
  战略指标: [
    { name: '战略主题', code: 'theme', type: '枚举' },
    { name: '时间', code: 'month', type: '日期' }
  ],
  费用指标: [
    { name: '费用科目', code: 'subject', type: '枚举' },
    { name: '单位', code: 'unit', type: '组织' },
    { name: '时间', code: 'month', type: '日期' }
  ],
  客户满意度: [
    { name: '客户等级', code: 'customer_tier', type: '枚举' },
    { name: '服务渠道', code: 'channel', type: '枚举' },
    { name: '时间', code: 'month', type: '日期' }
  ]
};

const ENTITY_BY_DOMAIN: Record<string, { entity: string; grain: string }> = {
  业务指标: { entity: '业务单据', grain: '一笔业务单据' },
  生产指标: { entity: '设备运行记录', grain: '一台设备一个采集周期' },
  经营指标: { entity: '经营台账', grain: '一个核算主体一个会计期间' },
  战略指标: { entity: '战略任务', grain: '一项战略任务一个考核周期' },
  费用指标: { entity: '费用凭证', grain: '一张凭证一行分录' },
  客户满意度: { entity: '客户工单', grain: '一次客户诉求一次回访' }
};

const OWNERS_BIZ = ['计划经营部', '生产运行部', '财务资产部', '战略发展部', '安全监察部', '客户服务中心'];
const OWNERS_DATA = ['数据中心', '数据治理组', '数据平台组', '数据治理组', '数据中心', '数据平台组'];

function measureOf(kind: 'amount' | 'rate', formula: string) {
  if (kind === 'rate') {
    return { measure: formula || 'SUM(分子) / SUM(分母)', measureType: 'ratio' as const };
  }
  return { measure: 'SUM(数值)', measureType: 'sum' as const };
}

/** 语义层定义：实体 → 维度 → 度量 → 指标，业务限定条件按指标域给出 */
export const SEMANTICS: Record<string, SemanticEntity> = {};
INDICATORS.forEach((ind, i) => {
  const base = ENTITY_BY_DOMAIN[ind.domain] ?? ENTITY_BY_DOMAIN['业务指标'];
  const m = measureOf(ind.kind, ind.formula);
  SEMANTICS[ind.id] = {
    entity: base.entity,
    grain: base.grain,
    measure: m.measure,
    measureType: m.measureType,
    filters: [
      ind.kind === 'rate' ? '剔除未出数周期' : '含税口径，剔除作废单据',
      `统计范围：${ind.levels}`,
      `数据来源：${ind.tech.srcSystem}`
    ],
    additive: ind.kind === 'rate' ? 'non-additive' : 'additive',
    dimensions: DIMENSION_POOL[ind.domain] ?? DIMENSION_POOL['业务指标'],
    srcSystem: ind.tech.srcSystem,
    table: `MM_SD_ZBTX_${ind.code}_K`,
    ownerBiz: OWNERS_BIZ[i % OWNERS_BIZ.length],
    ownerData: OWNERS_DATA[i % OWNERS_DATA.length]
  };
});

/* ==================== 口径版本 ==================== */

export const CALIBER_VERSIONS: Record<
  string,
  {
    name: string;
    versions: { version: string; effectiveFrom: string; effectiveTo: string; note: string; operator: string }[];
  }[]
> = {};

INDICATORS.forEach(ind => {
  const base = ind.calibers[0]?.name ?? '默认口径';
  CALIBER_VERSIONS[ind.id] = [
    {
      name: base,
      versions: [
        {
          version: 'v1.0',
          effectiveFrom: '2024-01-01',
          effectiveTo: '2025-12-31',
          note: '初始口径：按统计快报口径。',
          operator: '张明'
        },
        {
          version: 'v1.1',
          effectiveFrom: '2026-01-01',
          effectiveTo: '',
          note: '口径细化：剔除未出数周期，补充跨层级单位换算。',
          operator: '李伟'
        }
      ]
    }
  ];
});

/* ==================== 单位换算 ==================== */

export const UNIT_CONVERSIONS: UnitConversion[] = [
  { from: '亿元', to: '万元', factor: 10000, levels: '网/省/地市' },
  { from: '万元', to: '元', factor: 1, levels: '地市/县/所' },
  { from: '万千瓦', to: '兆瓦', factor: 10, levels: '全层级' },
  { from: '万千瓦时', to: '兆瓦时', factor: 10, levels: '全层级' },
  { from: '亿千瓦时', to: '万千瓦时', factor: 10000, levels: '全层级' }
];

/* ==================== 指标关系 ==================== */

export const RELATIONS: Record<string, IndicatorRelation[]> = {};

INDICATORS.forEach((ind, i) => {
  const next = INDICATORS[(i + 1) % INDICATORS.length];
  const same = INDICATORS.find(x => x.domain === ind.domain && x.id !== ind.id);
  const rows: IndicatorRelation[] = [];
  if (same) {
    rows.push({
      id: `REL-${ind.id}-1`,
      type: '关联',
      targetId: same.id,
      targetName: same.name,
      note: `同属「${ind.domain}」，业务上强关联`
    });
  }
  if (next.id !== ind.id) {
    rows.push({
      id: `REL-${ind.id}-2`,
      type: '构成',
      targetId: next.id,
      targetName: next.name,
      weight: round(10 + (i % 5) * 5, 1),
      note: '构成上级合计的一部分'
    });
  }
  RELATIONS[ind.id] = rows;
});

/* ==================== 血缘 ==================== */

const CONSUMER_KINDS = [
  { kind: '看板', name: '监测首页 · 关键指标区', owner: '运监中心' },
  { kind: '看板', name: '经营业绩考核看板', owner: '计划经营部' },
  { kind: '订阅', name: '每日 08:00 指标日报', owner: '张明' },
  { kind: '报告', name: '月度经营分析报告', owner: '李伟' },
  { kind: 'API', name: '指标服务开放接口', owner: '数据中心' }
];

/** 构造某指标的三类血缘：来源（系统→表→字段→指标）/ 衍生（指标→指标）/ 消费（指标→消费端） */
export function lineageOf(indicatorId: string): LineageGraph {
  const ind = INDICATORS.find(i => i.id === indicatorId);
  const trace = OPS_TRACE.find(t => t.indicatorId === indicatorId);
  const nodes: LineageNode[] = [];
  const edges: LineageEdge[] = [];

  const sysId = `SYS-${trace?.srcSystem ?? '未知系统'}`;
  const tableId = `TBL-${indicatorId}`;
  const fieldId = `FLD-${indicatorId}`;
  const indId = `IND-${indicatorId}`;

  nodes.push({ id: sysId, name: trace?.srcSystem ?? '待溯源', kind: '系统', level: 0 });
  nodes.push({ id: tableId, name: trace?.table ?? `MM_SD_ZBTX_${indicatorId}_K`, kind: '表', level: 1 });
  nodes.push({ id: fieldId, name: trace?.field ?? 'VALUE', kind: '字段', level: 2 });
  nodes.push({ id: indId, name: ind?.name ?? indicatorId, kind: '指标', level: 3 });
  edges.push({ from: sysId, to: tableId, rel: '来源', label: '采集' });
  edges.push({ from: tableId, to: fieldId, rel: '来源', label: '取数' });
  edges.push({ from: fieldId, to: indId, rel: '来源', label: '映射' });

  const rels = RELATIONS[indicatorId] ?? [];
  rels.forEach(rel => {
    const targetId = `IND-${rel.targetId}`;
    if (!nodes.some(n => n.id === targetId)) {
      nodes.push({ id: targetId, name: rel.targetName, kind: '指标', level: 3 });
    }
    edges.push({
      from: indId,
      to: targetId,
      rel: '衍生',
      label: rel.type === '构成' ? `构成 ${rel.weight ?? 0}%` : rel.type
    });
  });

  CONSUMER_KINDS.forEach((c, i) => {
    const cid = `CON-${indicatorId}-${i}`;
    nodes.push({ id: cid, name: c.name, kind: c.kind as LineageNode['kind'], level: 4 });
    edges.push({ from: indId, to: cid, rel: '消费', label: c.kind });
  });

  return { nodes, edges };
}

/** 变更影响面：改口径/停用该指标会波及谁 */
export function lineageImpactOf(indicatorId: string): LineageImpact {
  const ind = INDICATORS.find(i => i.id === indicatorId);
  const rels = RELATIONS[indicatorId] ?? [];
  const downstream = rels.filter(r => r.type === '构成').map(r => r.targetId);
  const consumers = CONSUMER_KINDS.map((c, i) => ({
    id: `CON-${indicatorId}-${i}`,
    name: c.name,
    kind: c.kind,
    owner: c.owner
  }));
  const indicators = downstream
    .map(id => INDICATORS.find(i => i.id === id))
    .filter((i): i is NonNullable<typeof i> => Boolean(i))
    .map(i => ({ id: i.id, name: i.name }));
  const risk = riskOf(indicators.length);
  return {
    consumers,
    indicators,
    risk,
    note: `口径或状态变更将影响 ${indicators.length} 个衍生指标、${consumers.length} 个消费端（${ind?.name ?? indicatorId}）`
  };
}

/* ==================== 订阅与通知渠道 ==================== */

/** 受影响衍生指标越多，变更风险越高 */
function riskOf(count: number): '高' | '中' | '低' {
  if (count >= 2) return '高';
  if (count === 1) return '中';
  return '低';
}

/** 订阅条件：按序号交替给出两种触发口径 */
function conditionOf(index: number) {
  return index % 2 === 0 ? '亮灯为「预警」或「关注」时立即推送' : '亮灯为「预警」时立即推送';
}

/** 订阅频率：按序号轮换三种节奏 */
function frequencyOf(index: number) {
  const cycle = index % 3;
  if (cycle === 0) return '实时';
  if (cycle === 1) return '每日 08:00';
  return '每周一 09:00';
}

export const NOTIFY_CHANNELS: NotifyChannel[] = [
  { key: 'inbox', name: '站内消息', available: true, desc: '写入待办中心与消息中心' },
  { key: 'todo', name: '待办中心', available: true, desc: '生成待办事项，走四步流转' },
  { key: 'email', name: '邮件', available: false, desc: '需后端配置 SMTP，未接通' },
  { key: 'sms', name: '短信', available: false, desc: '需后端对接短信网关，未接通' },
  { key: 'wechat', name: '企业微信', available: false, desc: '需后端配置应用凭证，未接通' },
  { key: 'webhook', name: 'Webhook', available: true, desc: '推送到外部系统（流程引擎等）' },
  { key: 'flow', name: '第三方流程引擎', available: false, desc: '需后端对接流程平台，未接通' }
];

export const SUBSCRIPTIONS: Subscription[] = INDICATORS.slice(0, 6).map((ind, i) => ({
  id: `SUB${1000 + i}`,
  name: `${ind.name} · 异常推送`,
  targetType: '指标' as const,
  targetId: ind.id,
  targetName: ind.name,
  condition: conditionOf(i),
  frequency: frequencyOf(i),
  channels: i % 2 === 0 ? ['inbox', 'todo'] : ['inbox'],
  receivers: i % 2 === 0 ? ['运监中心值班', '指标责任人'] : ['张明'],
  enabled: i !== 5,
  lastSentAt: i === 5 ? '' : '2026-10-28 08:00',
  nextAt: i === 5 ? '' : '2026-10-29 08:00'
}));

/* ==================== 告警治理 ==================== */

export const ALERT_SILENCES: AlertSilence[] = [
  {
    id: 'SIL001',
    name: '年度决算数据窗口',
    scope: '全指标 · 生产指标域',
    reason: '12 月决算期间源端系统停机维护',
    from: '2026-12-25 00:00',
    to: '2027-01-05 00:00',
    enabled: true
  },
  {
    id: 'SIL002',
    name: '节假日值班静默',
    scope: '全指标 · 级别=关注',
    reason: '节假日期间仅保留红色预警',
    from: '2026-01-01 00:00',
    to: '2026-12-31 00:00',
    enabled: false
  }
];

export const ALERT_INHIBITIONS: AlertInhibition[] = [
  {
    id: 'INH001',
    name: '上级已告警时抑制下级',
    scope: '集团 → 各二级单位',
    reason: '上级单位告警时，同指标下级单位不重复推送',
    source: 'HQ',
    target: '全部二级单位',
    enabled: true
  }
];

export const ALERT_ROUTES: AlertRoute[] = [
  {
    id: 'RTE001',
    level: 'warn',
    scope: '全指标',
    receivers: ['运监中心值班', '指标责任人', '分管领导'],
    channel: 'todo',
    escalateAfter: '2 小时',
    escalation: '升级至分管领导并生成处置工单',
    enabled: true
  },
  {
    id: 'RTE002',
    level: 'watch',
    scope: '经营指标域',
    receivers: ['运监中心值班'],
    channel: 'inbox',
    escalateAfter: '24 小时',
    escalation: '升级为提醒并纳入日报',
    enabled: true
  },
  {
    id: 'RTE003',
    level: 'normal',
    scope: '全指标',
    receivers: ['数据治理组'],
    channel: 'inbox',
    escalateAfter: '—',
    escalation: '不升级',
    enabled: true
  }
];
