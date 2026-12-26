/**
 * 指标在线动态监测 — 接口契约（需求 17.5）
 *
 * 依赖：@/types/api/indicator（纯类型）
 * 被依赖：data/service.ts、data/demoReaders.ts、data/demoWriters.ts
 * 约束：本文件只放「路径与形状」，不放任何实现；
 *       后端按 PATHS 的路径与 ReadResult/WriteOutcomeMap 的形状供给即可无缝切换接口态。
 */
import type {
  Additive,
  AlertInhibition,
  AlertResult,
  AlertRoute,
  AlertRule,
  AlertSilence,
  AnomalyPoint,
  AssessRow,
  BenchmarkRow,
  CaliberVersion,
  ComposeData,
  ContributionRow,
  ForecastBand,
  HomeSummary,
  Indicator,
  IndicatorCaliber,
  IndicatorDraft,
  IndicatorRelation,
  IndicatorRow,
  LineageGraph,
  LineageImpact,
  MetaLog,
  MetaUser,
  NoticeItem,
  NotifyChannel,
  OpsIngestRow,
  OpsTraceRow,
  Org,
  Paged,
  QualityIssue,
  QualityRule,
  QualitySummary,
  RealtimeItem,
  RuleTemplate,
  Scene,
  SemanticEntity,
  Subscription,
  Supervision,
  SupervisionAction,
  TargetRow,
  Ticket,
  TicketAction,
  TicketDraft,
  TodoItem,
  TrendSeries,
  UnitConversion,
  UnitValueRow
} from '@/types/api/indicator';

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';

export const PATHS = {
  orgs: { m: 'GET', p: '/api/meta/orgs' },
  homeSummary: { m: 'GET', p: '/api/home/summary' },
  notices: { m: 'GET', p: '/api/notices' },
  todos: { m: 'GET', p: '/api/todos' },
  indicators: { m: 'GET', p: '/api/indicators' },
  indicatorCreate: { m: 'POST', p: '/api/indicators' },
  indicatorUpdate: { m: 'PUT', p: '/api/indicators/{id}' },
  indicatorDelete: { m: 'DELETE', p: '/api/indicators/{id}' },
  indicatorToggle: { m: 'PUT', p: '/api/indicators/{id}/status' },
  indicatorDetail: { m: 'GET', p: '/api/indicators/{id}' },
  indicatorSeries: { m: 'GET', p: '/api/indicators/{id}/series' },
  indicatorUnits: { m: 'GET', p: '/api/indicators/{id}/units' },
  indicatorCompose: { m: 'GET', p: '/api/indicators/{id}/compose' },
  hintSave: { m: 'PUT', p: '/api/indicators/{id}/hint' },
  alertRules: { m: 'GET', p: '/api/alert/rules' },
  ruleTemplates: { m: 'GET', p: '/api/alert/rule-templates' },
  alertRuleSave: { m: 'POST', p: '/api/alert/rules' },
  alertRuleToggle: { m: 'PUT', p: '/api/alert/rules/{id}/status' },
  alertResults: { m: 'GET', p: '/api/alert/results' },
  targets: { m: 'GET', p: '/api/targets' },
  targetSave: { m: 'PUT', p: '/api/targets/{id}' },
  qualitySummary: { m: 'GET', p: '/api/quality/summary' },
  qualityIssues: { m: 'GET', p: '/api/quality/issues' },
  qualityRules: { m: 'GET', p: '/api/quality/rules' },
  tickets: { m: 'GET', p: '/api/tickets' },
  ticketCreate: { m: 'POST', p: '/api/tickets' },
  ticketAction: { m: 'POST', p: '/api/tickets/{id}/action' },
  supervision: { m: 'GET', p: '/api/supervision/tasks' },
  supervisionAction: { m: 'POST', p: '/api/supervision/tasks/{id}/action' },
  assessScores: { m: 'GET', p: '/api/assess/scores' },
  assessScoreSave: { m: 'POST', p: '/api/assess/scores' },
  benchmark: { m: 'GET', p: '/api/assess/benchmark' },
  scenes: { m: 'GET', p: '/api/scenes' },
  sceneFollow: { m: 'POST', p: '/api/scenes/{id}/follow' },
  favoriteToggle: { m: 'POST', p: '/api/favorites' },
  realtime: { m: 'GET', p: '/api/realtime/values' },
  opsIngest: { m: 'GET', p: '/api/ops/ingest' },
  opsTrace: { m: 'GET', p: '/api/ops/trace' },
  users: { m: 'GET', p: '/api/meta/users' },
  logs: { m: 'GET', p: '/api/meta/logs' },
  health: { m: 'GET', p: '/api/health' },
  /* 专业能力：语义层 / 口径 / 关系 / 血缘（规划文档 FE-P0-01~05） */
  indicatorSemantics: { m: 'GET', p: '/api/indicators/{id}/semantics' },
  caliberList: { m: 'GET', p: '/api/indicators/{id}/calibers' },
  caliberSave: { m: 'POST', p: '/api/indicators/{id}/calibers' },
  caliberVersions: { m: 'GET', p: '/api/indicators/{id}/calibers/{cid}/versions' },
  unitConversions: { m: 'GET', p: '/api/meta/unit-conversions' },
  indicatorRelations: { m: 'GET', p: '/api/indicators/{id}/relations' },
  relationSave: { m: 'POST', p: '/api/indicators/{id}/relations' },
  indicatorLineage: { m: 'GET', p: '/api/lineage/{id}' },
  lineageImpact: { m: 'GET', p: '/api/lineage/{id}/impact' },
  /* 专业能力：粒度 / 因子 / 根因 / 异常检测（FE-P0-08~10） */
  indicatorGrain: { m: 'GET', p: '/api/indicators/{id}/grain' },
  indicatorFactors: { m: 'GET', p: '/api/indicators/{id}/factors' },
  rootCause: { m: 'GET', p: '/api/indicators/{id}/root-cause' },
  anomalyDetect: { m: 'POST', p: '/api/analysis/anomaly' },
  /* 专业能力：告警治理 / 订阅（FE-P0-11~12） */
  alertSilences: { m: 'GET', p: '/api/alert/silences' },
  silenceSave: { m: 'POST', p: '/api/alert/silences' },
  alertInhibitions: { m: 'GET', p: '/api/alert/inhibitions' },
  inhibitionSave: { m: 'POST', p: '/api/alert/inhibitions' },
  alertRoutes: { m: 'GET', p: '/api/alert/routes' },
  routeSave: { m: 'POST', p: '/api/alert/routes' },
  alertMeta: { m: 'GET', p: '/api/alert/meta' },
  subscriptions: { m: 'GET', p: '/api/subscriptions' },
  subscriptionSave: { m: 'POST', p: '/api/subscriptions' },
  subscriptionToggle: { m: 'PUT', p: '/api/subscriptions/{id}/status' },
  notifyChannels: { m: 'GET', p: '/api/meta/notify-channels' }
} as const satisfies Record<string, { m: HttpMethod; p: string }>;

/** 实时推送通道（SSE）：不经 PATHS，走 EventSource 直连 */
export const STREAM_PATH = '/api/realtime/stream';

export type DsKey = keyof typeof PATHS;

export interface DsQuery {
  id?: string;
  domain?: string;
  status?: string;
  monitorStatus?: string;
  q?: string;
  unitId?: string;
  indicatorId?: string;
  level?: string;
  nature?: string;
  type?: string;
  /** 服务端分页：页码（从 1 起） */
  page?: number;
  /** 服务端分页：每页条数 */
  pageSize?: number;
  /** 排序字段 */
  sort?: string;
  /** 排序方向 */
  order?: 'asc' | 'desc';
  /** 口径 id（查口径版本用） */
  cid?: string;
  /** 粒度：月/季/年 */
  grain?: string;
  /** 异常检测：统计年度 / 月份 / 偏差率阈值（%） */
  statYear?: number;
  monthNo?: number;
  threshold?: number;
}

export interface HealthInfo {
  ok: boolean;
  service: string;
  time: string;
}

export interface ReadResult {
  orgs: Org[];
  homeSummary: HomeSummary;
  notices: NoticeItem[];
  todos: TodoItem[];
  health: HealthInfo;
  indicators: Paged<IndicatorRow>;
  indicatorDetail: IndicatorRow;
  indicatorSeries: TrendSeries;
  indicatorUnits: UnitValueRow[];
  indicatorCompose: ComposeData;
  alertRules: Paged<AlertRule>;
  ruleTemplates: RuleTemplate[];
  alertResults: Paged<AlertResult>;
  targets: TargetRow[];
  qualitySummary: QualitySummary;
  qualityIssues: Paged<QualityIssue>;
  qualityRules: QualityRule[];
  tickets: Paged<Ticket>;
  supervision: Paged<Supervision>;
  assessScores: AssessRow[];
  benchmark: BenchmarkRow[];
  scenes: Scene[];
  realtime: RealtimeItem[];
  opsIngest: OpsIngestRow[];
  opsTrace: OpsTraceRow[];
  users: MetaUser[];
  logs: MetaLog[];
  /* 专业能力读键 */
  indicatorSemantics: SemanticEntity;
  caliberList: {
    name: string;
    isDefault: boolean;
    enabled: boolean;
    ingested: boolean;
    note: string;
    version?: string;
    effectiveFrom?: string;
    effectiveTo?: string;
    owner?: string;
    additive?: Additive;
  }[];
  caliberVersions: CaliberVersion[];
  unitConversions: UnitConversion[];
  indicatorRelations: IndicatorRelation[];
  indicatorLineage: LineageGraph;
  lineageImpact: LineageImpact;
  indicatorGrain: {
    grain: string;
    labels: string[];
    cum: (number | null)[];
    plan: number[];
    lastYear: number[];
    lastCum: number[];
    yoy: (number | null)[];
    forecast: ForecastBand;
    anomalies: AnomalyPoint[];
  };
  indicatorFactors: { name: string; role: string; value: number; unit: string; note: string }[];
  rootCause: ContributionRow[];
  anomalyDetect: AnomalyDetectResult;
  alertSilences: AlertSilence[];
  alertInhibitions: AlertInhibition[];
  alertRoutes: AlertRoute[];
  alertMeta: {
    precision: number;
    recall: number;
    falseRate: number;
    coverage: number;
    missed: number;
    detected: number;
  };
  subscriptions: Subscription[];
  notifyChannels: NotifyChannel[];
}

/** 异常检测来源行（对应 ind_series_value 真实行；演示态无物理 id） */
export interface AnomalySourceRow {
  id: number | null;
  indicatorId: string;
  orgId: string;
  statYear: number;
  monthNo: number;
  tyValue: number | null;
  lyValue: number | null;
  planValue: number | null;
  tenantId?: string;
}

/** 异常归因引用的告警结果（对应 ind_alert_result） */
export interface AnomalyAlertRef {
  id: string;
  indicatorId: string;
  indicatorName?: string;
  unitId?: string;
  unitName?: string;
  cycle: string;
  value?: number | null;
  target?: number | null;
  dev?: number | null;
  level?: string | null;
  streak?: number | null;
  ruleId?: string | null;
  runbook?: string | null;
  tenantId?: string;
}

/** 单条异常检测与归因结论 */
export interface AnomalyFinding {
  id: string;
  indicatorId: string;
  indicatorName: string;
  unit: string;
  orgId: string;
  statYear: number;
  monthNo: number;
  cycle: string;
  value: number;
  lastYearValue: number | null;
  prevValue: number | null;
  planValue: number | null;
  yoyDev: number | null;
  momDev: number | null;
  planDev: number | null;
  score: number;
  dir: number;
  kind: string;
  rule: string;
  reason: string;
  streak: number;
  source: AnomalySourceRow;
  prevSource: AnomalySourceRow | null;
  alerts: AnomalyAlertRef[];
}

/** POST /api/analysis/anomaly 返回体 */
export interface AnomalyDetectResult {
  indicatorId: string | null;
  statYear: number;
  monthNo: number | null;
  threshold: number;
  totalRows: number;
  anomalyCount: number;
  items: AnomalyFinding[];
  sources: string[];
}

export type ReadKey = keyof ReadResult;

/** 多粒度折叠结果（视图层直接消费，不用重复声明结构） */
export type GrainResult = ReadResult['indicatorGrain'];

export interface WritePayload {
  indicatorCreate: { data: IndicatorDraft };
  indicatorUpdate: { id: string; data: Partial<Indicator> };
  indicatorDelete: { id: string };
  indicatorToggle: { id: string };
  hintSave: { id: string; text: string };
  alertRuleSave: { rule: AlertRule };
  alertRuleToggle: { id: string };
  targetSave: { id: string; target: number; plan?: number[] };
  ticketCreate: { data: TicketDraft };
  ticketAction: { id: string; action: TicketAction; remark?: string };
  supervisionAction: { id: string; action: SupervisionAction };
  assessScoreSave: { unitId: string; score: number; remark?: string };
  sceneFollow: { id: string; followed: boolean };
  favoriteToggle: { id: string };
  caliberSave: { id: string; caliber: Partial<IndicatorCaliber> & { name: string } };
  relationSave: { id: string; relation: IndicatorRelation; remove?: boolean };
  silenceSave: { silence: AlertSilence };
  inhibitionSave: { inhibition: AlertInhibition };
  routeSave: { route: AlertRoute };
  subscriptionSave: { subscription: Subscription };
  subscriptionToggle: { id: string };
}

export type WriteKey = keyof WritePayload;

/**
 * 每个写键的返回形状各自独立：调用方要拿 id 还是 status 由键决定，
 * 合成一个宽联合会让所有调用点都取不到字段（TS2339）。
 */
export interface WriteOutcomeMap {
  indicatorCreate: { id: string };
  indicatorUpdate: { id: string };
  indicatorDelete: { id: string };
  indicatorToggle: { status: string };
  hintSave: { ok: true };
  alertRuleSave: { id: string };
  alertRuleToggle: { id: string };
  targetSave: { id: string };
  ticketCreate: { id: string };
  ticketAction: { id: string; status: string };
  supervisionAction: { id: string };
  assessScoreSave: { unitId: string };
  sceneFollow: { id: string };
  favoriteToggle: { favorites: string[] };
  caliberSave: { id: string };
  relationSave: { id: string };
  silenceSave: { id: string };
  inhibitionSave: { id: string };
  routeSave: { id: string };
  subscriptionSave: { id: string };
  subscriptionToggle: { id: string };
}

export type WriteOutcome = WriteOutcomeMap[WriteKey];

export type DsMode = 'demo' | 'api';
