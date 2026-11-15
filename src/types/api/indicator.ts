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
