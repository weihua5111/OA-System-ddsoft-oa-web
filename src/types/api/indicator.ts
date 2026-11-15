/**
 * 指标在线动态监测 — 领域模型
 *
 * 依赖：无
 * 被依赖：src/views/indicator/data/*、模块全部视图
 * 约束：后端未开工，字段以《需求规格说明书 V2.1》17.5 契约为准；
 *       接口落地后本文件即前后端契约的唯一前端权威，不得在视图里另造同义字段。
 */

/** 四级亮灯 + 未出数（FR-EXEC-02） */
export type LampKey = 'good' | 'normal' | 'watch' | 'warn' | 'none';

/** 质量四性单元格灯色 */
export type QualityLamp = 'green' | 'yellow' | 'red' | 'gray';

export type IndicatorKind = 'amount' | 'rate';

/** 可加性：完全可加 / 半可加 / 不可加（比率类不可跨维度相加） */
export type Additive = 'additive' | 'semi' | 'non-additive';

export interface Org {
  id: string;
  name: string;
  level: number;
  children?: Org[];
}

export interface IndicatorCaliber {
  name: string;
  isDefault: boolean;
  enabled: boolean;
  ingested: boolean;
  note: string;
  /** 口径版本号（口径变更留痕） */
  version?: string;
  /** 生效起止，空串表示长期有效 */
  effectiveFrom?: string;
  effectiveTo?: string;
  /** 口径责任人 */
  owner?: string;
  /** 可加性：金额可加、比率不可加 */
  additive?: Additive;
}

export interface IndicatorTech {
  platformCode: string;
  attr: string;
  personal: string;
  yoyFormula: string;
  momFormula: string;
  devFormula: string;
  valueType: string;
  monitorCycle: string;
  minCycle: string;
  srcSystem: string;
  srcUnit: string;
  sourceWay: string;
  refreshRange: string;
  dispatchFreq: string;
}

export interface Indicator {
  id: string;
  code: string;
  name: string;
  domain: string;
  unit: string;
  kind: IndicatorKind;
  /** 1=正向（越大越好）／-1=负向（越小越好） */
  dir: number;
  dept: string;
  base: number;
  target: number;
  source: string;
  cycle: string;
  definition: string;
  formula: string;
  precision: number;
  boards: string[];
  levels: string;
  firstOut: string;
  status: string;
  monitorStatus: string;
  ingestStatus: string;
  calibers: IndicatorCaliber[];
  tech: IndicatorTech;
  /** 业务责任人（口径与业务解释） */
  ownerBiz?: string;
  /** 数据责任人（采集与质量） */
  ownerData?: string;
  /** 指标分层：一级=企业级结果指标／二级=部门过程指标／三级=岗位行为指标 */
  level?: string;
  /** 语义层定义（实体/维度/度量/指标四层） */
  semantics?: SemanticEntity;
  /** 指标关系：构成 / 关联 / 层级 */
  relations?: IndicatorRelation[];
  /** 最近一次数据更新时间（YYYY-MM-DD HH:mm）；缺失表示从未出数 */
  dataUpdatedAt?: string;
}

/* ==================== 语义层 ==================== */

/** 语义层四层：实体 Entity → 维度 Dimension → 度量 Measure → 指标 Metric */
export interface SemanticEntity {
  /** 实体（决定粒度来源） */
  entity: string;
  /** 粒度描述，如「一笔结算单」 */
  grain: string;
  /** 度量：聚合算法，如 SUM(amount) */
  measure: string;
  measureType: 'sum' | 'avg' | 'count' | 'distinct' | 'ratio';
  /** 业务限定条件 */
  filters: string[];
  /** 可加性 */
  additive: Additive;
  /** 允许的分组维度 */
  dimensions: { name: string; code: string; type: string }[];
  /** 源端业务系统 */
  srcSystem: string;
  /** 物理表 */
  table: string;
  /** 业务责任人 */
  ownerBiz: string;
  /** 数据责任人 */
  ownerData: string;
}

/** 口径版本记录 */
export interface CaliberVersion {
  version: string;
  effectiveFrom: string;
  effectiveTo: string;
  note: string;
  operator: string;
}

/** 单位换算关系（层级间换算，如 亿元 → 万元） */
export interface UnitConversion {
  from: string;
  to: string;
  /** 目标单位 = 原单位 × factor */
  factor: number;
  /** 适用层级 */
  levels: string;
}

/** 指标关系 */
export type RelationType = '构成' | '关联' | '层级';

export interface IndicatorRelation {
  id: string;
  type: RelationType;
  targetId: string;
  targetName: string;
  /** 构成权重 %（关联型可空） */
  weight?: number;
  note: string;
}

/* ==================== 血缘 ==================== */

export type LineageRel = '来源' | '衍生' | '消费';

export interface LineageNode {
  id: string;
  name: string;
  kind: '系统' | '表' | '字段' | '指标' | '看板' | '订阅' | '报告' | 'API';
  level: number;
}

export interface LineageEdge {
  from: string;
  to: string;
  rel: LineageRel;
  label: string;
}

export interface LineageGraph {
  nodes: LineageNode[];
  edges: LineageEdge[];
}

/** 变更影响面 */
export interface LineageImpact {
  consumers: { id: string; name: string; kind: string; owner: string }[];
  indicators: { id: string; name: string }[];
  risk: '高' | '中' | '低';
  note: string;
}

/* ==================== 订阅与通知 ==================== */

export interface Subscription {
  id: string;
  name: string;
  targetType: '指标' | '场景' | '分类';
  targetId: string;
  targetName: string;
  /** 触发条件（人话描述） */
  condition: string;
  /** 推送频率 */
  frequency: string;
  /** 渠道 key 列表 */
  channels: string[];
  /** 接收人 */
  receivers: string[];
  enabled: boolean;
  lastSentAt: string;
  nextAt: string;
}

export interface NotifyChannel {
  key: string;
  name: string;
  /** 后端未接通时置灰 */
  available: boolean;
  desc: string;
}

/* ==================== 告警治理 ==================== */

export interface AlertSilence {
  id: string;
  name: string;
  /** 生效范围 */
  scope: string;
  reason: string;
  from: string;
  to: string;
  enabled: boolean;
}

export interface AlertInhibition {
  id: string;
  name: string;
  /** 抑制源（上级单位） */
  source: string;
  /** 被抑制目标（下级单位） */
  target: string;
  /** 被抑制范围说明（如：全部二级单位） */
  scope: string;
  /** 抑制原因说明 */
  reason: string;
  enabled: boolean;
}

export interface AlertRoute {
  id: string;
  level: LampKey;
  /** 适用范围 */
  scope: string;
  receivers: string[];
  channel: string;
  /** 超时未处置时长 */
  escalateAfter: string;
  /** 升级至 */
  escalation: string;
  enabled: boolean;
}

/* ==================== 智能分析 ==================== */

export type AnomalyKind = '点异常' | '上下文异常' | '集体异常';

export interface AnomalyPoint {
  index: number;
  label: string;
  value: number;
  baseline: number;
  /** 偏离基线的标准差倍数 */
  score: number;
  kind: AnomalyKind;
  /** 1=高于基线 / -1=低于基线 */
  dir: 1 | -1;
}

/** 预测值与置信带 */
export interface ForecastBand {
  labels: string[];
  value: (number | null)[];
  lower: (number | null)[];
  upper: (number | null)[];
}

/** 贡献度分解 */
export interface ContributionRow {
  name: string;
  value: number;
  /** 对总偏离的贡献量 */
  contribution: number;
  /** 占总偏离比重 % */
  share: number;
  level: LampKey;
}

/** 一句话诊断卡 */
export interface DiagnosisCard {
  summary: string;
  evidences: string[];
  actions: string[];
  severity: LampKey;
}

/** 12 个月原始序列：本年未出数月份为 null，趋势图据此自然断点 */
export interface IndicatorSeries {
  lastYear: number[];
  thisYear: (number | null)[];
  plan: number[];
}

export interface IndicatorDerive {
  cur: number;
  prev: number;
  cum: number;
  cumLast: number;
  yoy: number;
  yoyDelta: number;
  mom: number;
  momDelta: number;
  yearRate: number;
}

/** 列表项与详情统一附带派生值与月度序列，前端不再回查字典 */
export type IndicatorRow = Indicator & { derive: IndicatorDerive; month: IndicatorSeries };

export interface RuleTemplate {
  id: number;
  type: string;
  name: string;
}

export interface AlertLevelDef {
  key: LampKey;
  name: string;
  color: string;
}

export interface AlertRule {
  id: string;
  indicatorId: string;
  indicatorName: string;
  caliber: string;
  scene: string;
  level: string;
  cycle: string;
  effective: string;
  valid: string;
  templateId: number;
  templateName: string;
  enabled: boolean;
  monitorItem: string;
  thresholds: Record<'good' | 'normal' | 'watch' | 'warn', number>;
  /** 预警等级个数，业务限制 2~4 */
  levels: number;
  /** 告警分组：同指标+单位+周期聚合成一条 */
  grouping?: boolean;
  /** 静默策略命中的静默窗口 id */
  silence?: string;
  /** 抑制策略命中的抑制规则 id */
  inhibit?: string;
  /** 等待期：条件需持续 N 个周期才触发（防抖动） */
  pending?: number;
  /** 升级策略 id */
  escalation?: string;
}

export interface AlertResult {
  id: string;
  indicatorId: string;
  indicatorName: string;
  unitId: string;
  unitName: string;
  cycle: string;
  value: number;
  target: number;
  dev: number;
  level: LampKey;
  streak: number;
  ruleId: string;
  precision: number;
  dir: number;
  /** 分组键：同组的结果合并推送 */
  groupId?: string;
  /** 是否被静默窗口抑制 */
  silenced?: boolean;
  /** 是否被上级告警抑制 */
  inhibited?: boolean;
  /** 首次出现时间 */
  firstSeen?: string;
  /** 处置指引（runbook） */
  runbook?: string;
}

export interface QualityRow {
  indicatorId: string;
  indicatorName: string;
  unitId: string;
  unitName: string;
  cells: Record<string, QualityLamp>;
}

export interface QualityIssue {
  id: string;
  indicatorId: string;
  indicatorName: string;
  unitId: string;
  unitName: string;
  nature: string;
  level: QualityLamp;
  desc: string;
  foundAt: string;
  days: number;
  status: string;
}

export interface QualityRule {
  nature: string;
  rule: string;
  item: string;
}

export interface QualitySummary {
  counts: Record<string, Record<QualityLamp, number>>;
  matrix: QualityRow[];
  totalIssues: number;
  closed: number;
  closeRate: number;
  newToday: number;
}

export interface TicketFlow {
  step: string;
  actor: string;
  time: string;
  done: boolean;
}

export interface Ticket {
  id: string;
  type: string;
  indicatorId: string;
  indicatorName: string;
  unitId: string;
  unitName: string;
  title: string;
  initiator: string;
  createdAt: string;
  status: string;
  level: LampKey;
  flow: TicketFlow[];
  feedback: string;
  /** 责任人已反馈、等待运监确认；决定「确认/退回」按钮是否出现 */
  awaitConfirm?: boolean;
}

export interface Supervision {
  id: string;
  content: string;
  dept: string;
  unitId: string;
  planDate: string;
  status: string;
  progress: number;
  type: string;
  urged?: number;
}

export interface Scene {
  id: string;
  name: string;
  domain: string;
  cat: string;
  level: string;
  visits: number;
  applies: number;
  favorites: number;
  followed: boolean;
  perm: boolean;
  indicators?: string[];
}

export interface RealtimeItem {
  id: string;
  name: string;
  unit: string;
  value: number;
  yoy: number;
  curve: number[];
}

export interface TodoItem {
  type: string;
  count: number;
  route: string;
}

export interface NoticeItem {
  type: string;
  text: string;
  date: string;
}

export interface DeptStat {
  dept: string;
  warn: number;
  watch: number;
  ingested: number;
  monitored: number;
  qRed: number;
  qYellow: number;
}

export interface UnitIngest {
  unitId: string;
  unitName: string;
  total: number;
  ingested: number;
  direct: number;
  rate: number;
}

export interface HomeSummary {
  total: number;
  ingested: number;
  rate: number;
  direct: number;
  manual: number;
  monitored: number;
  demoCount: number;
  deptStats: DeptStat[];
  unitIngest: UnitIngest[];
}

export interface AssessRow {
  unitId: string;
  unitName: string;
  eff: number;
  qual: number;
  coef: number;
  total: number;
  leaderScore: number | null;
  /** 领导评价意见（选填），与评分一起留痕；未评价时为空串 */
  leaderRemark?: string;
  rank: number;
}

export interface BenchmarkRow {
  indicatorId: string;
  indicatorName: string;
  unit: string;
  vsTarget: { value: number; target: number; dev: number };
  vsHistory: { value: number; last: number; yoy: number };
  vsRisk: { value: number; risk: number; margin: number };
}

export interface OpsIngestRow {
  system: string;
  indicators: number;
  direct: number;
  rate: number;
  freq: string;
  status: string;
}

export interface OpsTraceRow {
  indicatorId: string;
  indicatorName: string;
  srcSystem: string;
  realSrc: string;
  table: string;
  field: string;
  way: string;
  freq: string;
  status: string;
  chain: { src: QualityLamp; dc: QualityLamp; platform: QualityLamp };
}

export interface UnitValueRow {
  unitId: string;
  unitName: string;
  cur: number;
  cum: number;
  yoy: number;
  yearRate: number;
  level: LampKey;
  hasChildren: boolean;
}

export interface ComposeData {
  type: string;
  note: string;
  items: { name: string; value: number; ratio: number }[];
}

export interface TrendSeries {
  labels: string[];
  lastYear: number[];
  cum: (number | null)[];
  plan: number[];
  yoy: (number | null)[];
  unit: string;
  kind: IndicatorKind;
  period: string;
  /** 预测值与置信带（前端算法层产出，接口态由后端给） */
  forecast?: ForecastBand;
  /** 异常点标注 */
  anomalies?: AnomalyPoint[];
  /** 去年同期累计序列（季节基线用；接口态可缺省，前端回退滚动基线） */
  lastCum?: number[];
}

export interface TargetRow {
  indicatorId: string;
  name: string;
  unit: string;
  target: number;
  plan: number[];
  cycle: string;
  precision: number;
  kind: IndicatorKind;
  dir: number;
  derive: IndicatorDerive;
  /** 季度分解（4 项） */
  quarterPlan?: number[];
  /** 目标方案：多套并存时对比 */
  scenarios?: { name: string; target: number; note: string }[];
  /** 滚动预测：按近 N 期波动推的期末可达值 */
  rollingForecast?: number;
}

export interface MetaUser {
  name: string;
  role: string;
  unit: string;
  lastLogin: string;
}

export interface MetaLog {
  time: string;
  user: string;
  action: string;
  ip: string;
}

export interface Paged<T> {
  list: T[];
  total: number;
}

/** 字典新建表单提交体：只含用户可填字段，其余由后端/演示层补默认值 */
export interface IndicatorDraft {
  code: string;
  name: string;
  domain: string;
  unit: string;
  kind: IndicatorKind;
  dir: number;
  dept: string;
  base?: number;
  target?: number;
  source?: string;
  cycle?: string;
  srcSystem?: string;
  definition?: string;
  formula?: string;
  precision?: number;
  levels?: string;
  firstOut?: string;
}

export interface TicketDraft {
  type: string;
  indicatorId: string;
  indicatorName: string;
  unitId: string;
  unitName: string;
  title: string;
  initiator: string;
  level: LampKey;
}

/** 工单状态机动作（FR-TICKET-03） */
export type TicketAction = 'approve' | 'reject' | 'feedback' | 'confirm' | 'return';

export type SupervisionAction = 'urge' | 'complete' | 'delay';
