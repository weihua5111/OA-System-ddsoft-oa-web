/**
 * 指标在线动态监测 — 数据适配层 DS
 *
 * 依赖：data/demo.ts、data/derive.ts、data/overrides.ts、@/service/request
 * 被依赖：模块内全部视图，只经 DS.get(key, params) / DS.mutate(key, payload)
 * 约束：接口模式复用 OA 的 baseURL 与登录态，本层不自持 apiBase / token；
 *       接口失败自动降级演示数据，保证后端未开工时模块仍可完整走通。
 *       接口落地后删除 demo/derive/overrides 三个文件与本层的降级分支即可。
 */
import { request } from '@/service/request';
import type {
  AlertResult,
  AlertRule,
  AssessRow,
  BenchmarkRow,
  ComposeData,
  HomeSummary,
  Indicator,
  IndicatorDraft,
  IndicatorRow,
  MetaLog,
  MetaUser,
  NoticeItem,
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
  Supervision,
  SupervisionAction,
  TargetRow,
  Ticket,
  TicketAction,
  TicketDraft,
  TodoItem,
  TrendSeries,
  UnitValueRow
} from '@/types/api/indicator';
import {
  ALERT_RESULTS,
  ASSESS,
  BENCHMARK,
  DERIVE,
  HOME_SUMMARY,
  INDICATORS,
  META_LOGS,
  META_USERS,
  NOTICES,
  OPS_INGEST,
  OPS_TRACE,
  ORGS,
  QUALITY_ISSUES,
  QUALITY_RULES,
  REALTIME,
  RULES,
  RULE_TEMPLATES,
  SCENES,
  SERIES,
  SUPERVISION,
  TICKETS,
  TODOS,
  derive,
  indById,
  registerIndicator
} from './demo';
import { composeData, qualitySummary, seriesData, sortByLevel, unitRows, withDerive } from './derive';
import { applyOverrides, clearOverrides, loadOverrides, saveOverrides } from './overrides';
import type { Overrides } from './overrides';

/* ==================== 接口契约（需求 17.5） ==================== */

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
  health: { m: 'GET', p: '/api/health' }
} as const satisfies Record<string, { m: HttpMethod; p: string }>;

export type DsKey = keyof typeof PATHS;

/* ==================== 读写契约 ==================== */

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
}

export interface HealthInfo {
  ok: boolean;
  service: string;
  time: string;
}

interface ReadResult {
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
}

export type ReadKey = keyof ReadResult;

interface WritePayload {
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
}

export type WriteOutcome = WriteOutcomeMap[WriteKey];

export type DsMode = 'demo' | 'api';

/* ==================== 运行状态 ==================== */

const LS_MODE = 'indicator.ds.mode';
const DEMO_LATENCY = 40;
const API_TIMEOUT = 8000;
const RECENT_LIMIT = 30;

export interface RequestTrace {
  key: DsKey;
  mode: string;
  ms: number;
  ok: boolean;
  time: string;
  error?: string;
}

const state = {
  mode: (window.localStorage.getItem(LS_MODE) as DsMode | null) ?? 'demo',
  fallback: false,
  /** 配置世代：切换数据源后，旧模式的在途请求不得再改降级状态 */
  gen: 0
};

const recent: RequestTrace[] = [];
const fallbackListeners = new Set<(on: boolean) => void>();
const ovr: Overrides = loadOverrides();
applyOverrides(ovr);

function now() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

function setFallback(on: boolean) {
  if (state.fallback === on) return;
  state.fallback = on;
  fallbackListeners.forEach(fn => fn(on));
}

function record(key: DsKey, trace: { mode: string; t0: number; ok: boolean; error?: string }) {
  const entry: RequestTrace = {
    key,
    mode: trace.mode,
    ms: Date.now() - trace.t0,
    ok: trace.ok,
    time: now(),
    error: trace.error
  };
  recent.unshift(entry);
  if (recent.length > RECENT_LIMIT) recent.pop();
}

function errText(err: unknown) {
  return err instanceof Error ? err.message : String(err);
}

function delay(ms: number) {
  return new Promise<void>(resolve => {
    window.setTimeout(resolve, ms);
  });
}

/* ==================== 演示模式读取 ==================== */

function matchIndicator(ind: Indicator, p: DsQuery) {
  if (p.domain && p.domain !== '全部' && ind.domain !== p.domain) return false;
  if (p.status && ind.status !== p.status) return false;
  if (p.monitorStatus && ind.monitorStatus !== p.monitorStatus) return false;
  if (!p.q) return true;
  const q = p.q.toLowerCase();
  return [ind.name, ind.code, ind.dept].some(field => field.toLowerCase().includes(q));
}

function mustIndicator(id?: string) {
  const ind = id ? indById(id) : null;
  if (!ind) throw new Error(`指标不存在：${id ?? ''}`);
  return ind;
}

function paged<T>(list: T[]): Paged<T> {
  return { list, total: list.length };
}

type Readers = { [K in ReadKey]: (params: DsQuery) => ReadResult[K] };

const readers: Readers = {
  orgs: () => ORGS,
  homeSummary: () => HOME_SUMMARY,
  notices: () => NOTICES,
  todos: () => TODOS,
  health: () => ({ ok: true, service: 'indicator-monitor', time: new Date().toISOString() }),
  indicators: p => paged(INDICATORS.filter(ind => matchIndicator(ind, p)).map(withDerive)),
  indicatorDetail: p => withDerive(mustIndicator(p.id)),
  indicatorSeries: p => seriesData(mustIndicator(p.id)),
  indicatorUnits: p => unitRows(mustIndicator(p.id), p.unitId),
  indicatorCompose: p => composeData(mustIndicator(p.id)),
  alertRules: p => paged(RULES.filter(r => !p.indicatorId || r.indicatorId === p.indicatorId)),
  ruleTemplates: () => RULE_TEMPLATES,
  alertResults: p =>
    paged(
      sortByLevel(
        ALERT_RESULTS.filter(a => {
          if (p.level && a.level !== p.level) return false;
          if (p.unitId && p.unitId !== 'HQ' && a.unitId !== p.unitId) return false;
          return !p.indicatorId || a.indicatorId === p.indicatorId;
        })
      )
    ),
  targets: () =>
    INDICATORS.map(ind => ({
      indicatorId: ind.id,
      name: ind.name,
      unit: ind.unit,
      target: ind.target,
      plan: SERIES[ind.id].plan,
      cycle: ind.cycle,
      precision: ind.precision,
      kind: ind.kind,
      dir: ind.dir,
      derive: DERIVE[ind.id]
    })),
  qualitySummary: () => qualitySummary(),
  qualityIssues: p =>
    paged(
      QUALITY_ISSUES.filter(i => {
        if (p.nature && i.nature !== p.nature) return false;
        if (p.status && i.status !== p.status) return false;
        return !p.unitId || p.unitId === 'HQ' || i.unitId === p.unitId;
      })
    ),
  qualityRules: () => QUALITY_RULES,
  tickets: p => paged(TICKETS.filter(t => (!p.type || t.type === p.type) && (!p.status || t.status === p.status))),
  supervision: () => paged(SUPERVISION),
  assessScores: () => ASSESS,
  benchmark: () => BENCHMARK,
  scenes: () => SCENES,
  realtime: () => REALTIME,
  opsIngest: () => OPS_INGEST,
  opsTrace: () => OPS_TRACE,
  users: () => META_USERS,
  logs: () => META_LOGS
};

/* ==================== 演示模式写入 ==================== */

function buildIndicator(draft: IndicatorDraft): Indicator {
  const id = `I${INDICATORS.length + 1}_${Date.now() % 10000}`;
  const cycle = draft.cycle ?? '月';
  return {
    ...draft,
    id,
    base: draft.base ?? 10,
    target: draft.target ?? 100,
    source: draft.source ?? '人工填报',
    cycle,
    definition: draft.definition ?? `${draft.name}指标定义。`,
    formula: draft.formula ?? '按口径公式计算',
    precision: draft.precision ?? 2,
    boards: ['管制'],
    levels: draft.levels ?? '网/省/地',
    firstOut: draft.firstOut ?? '每月 5 日前',
    status: '启用',
    monitorStatus: '未纳入监测',
    ingestStatus: '未接入',
    calibers: [{ name: '默认口径', isDefault: true, enabled: true, ingested: false, note: '新建默认口径' }],
    tech: {
      platformCode: `PLT-${draft.code}`,
      attr: draft.kind === 'rate' ? '率指标' : '量指标',
      personal: '是',
      yoyFormula: '(本年累计-去年同期累计)/去年同期累计×100%',
      momFormula: '(本期-上期)/上期×100%',
      devFormula: '(实际值-目标值)/目标值×100%',
      valueType: draft.kind === 'rate' ? '相对数' : '绝对数',
      monitorCycle: cycle,
      minCycle: cycle,
      srcSystem: draft.srcSystem ?? '待溯源',
      srcUnit: draft.unit,
      sourceWay: draft.source ?? '人工填报',
      refreshRange: 'T-1 月',
      dispatchFreq: '每月 5 日'
    }
  };
}

function createIndicator(draft: IndicatorDraft) {
  if (INDICATORS.some(i => i.code === draft.code)) throw new Error(`指标编码已存在：${draft.code}`);
  const ind = buildIndicator(draft);
  registerIndicator(ind);
  ovr.createdIndicators.push(ind);
  saveOverrides(ovr);
  return { id: ind.id };
}

function updateIndicator(id: string, patch: Partial<Indicator>) {
  const ind = mustIndicator(id);
  if (patch.code && patch.code !== ind.code && INDICATORS.some(i => i.code === patch.code)) {
    throw new Error(`指标编码已存在：${patch.code}`);
  }
  Object.assign(ind, patch);
  ovr.indicatorUpdates[id] = { ...ovr.indicatorUpdates[id], ...patch };
  saveOverrides(ovr);
  DERIVE[id] = derive(ind);
  return { id };
}

/** 被规则/场景引用的指标禁止物理删除（FR-DICT-05） */
function deleteIndicator(id: string) {
  const refs: string[] = [];
  if (RULES.some(r => r.indicatorId === id)) refs.push('预警规则');
  if (SCENES.some(s => s.indicators?.includes(id))) refs.push('场景');
  if (refs.length) throw new Error(`该指标被【${refs.join('、')}】引用，不允许物理删除，请改用停用。`);
  const idx = INDICATORS.findIndex(i => i.id === id);
  if (idx >= 0) INDICATORS.splice(idx, 1);
  ovr.deletedIndicators.push(id);
  saveOverrides(ovr);
  return { id };
}

function toggleIndicator(id: string) {
  const ind = mustIndicator(id);
  ind.status = ind.status === '启用' ? '停用' : '启用';
  ovr.indicatorUpdates[id] = { ...ovr.indicatorUpdates[id], status: ind.status };
  saveOverrides(ovr);
  return { status: ind.status };
}

function saveRule(rule: AlertRule) {
  const dup = RULES.find(
    x =>
      x.id !== rule.id &&
      x.indicatorId === rule.indicatorId &&
      x.caliber === rule.caliber &&
      x.scene === rule.scene &&
      x.level === rule.level &&
      x.effective === rule.effective &&
      x.cycle === rule.cycle
  );
  if (dup) {
    throw new Error(`违反规则唯一性：指标＋口径＋适用场景＋监测层级＋生效时间＋监测周期 已存在规则 ${dup.id}`);
  }
  if (rule.levels < 2 || rule.levels > 4) throw new Error('预警等级须为 2~4 个');
  if (rule.id) {
    const exist = RULES.find(x => x.id === rule.id);
    if (exist) Object.assign(exist, rule);
    ovr.ruleUpdates[rule.id] = { ...ovr.ruleUpdates[rule.id], ...rule };
    saveOverrides(ovr);
    return { id: rule.id };
  }
  const created: AlertRule = {
    ...rule,
    id: `R${Date.now() % 100000}`,
    indicatorName: indById(rule.indicatorId)?.name ?? rule.indicatorId,
    templateName: RULE_TEMPLATES[rule.templateId - 1]?.name ?? '',
    enabled: rule.enabled ?? true
  };
  RULES.push(created);
  ovr.createdRules.push(created);
  saveOverrides(ovr);
  return { id: created.id };
}

function toggleRule(id: string) {
  const rule = RULES.find(r => r.id === id);
  if (rule) {
    rule.enabled = !rule.enabled;
    ovr.ruleUpdates[id] = { ...ovr.ruleUpdates[id], enabled: rule.enabled };
    saveOverrides(ovr);
  }
  return { id };
}

function saveTarget(id: string, target: number, plan?: number[]) {
  const ind = mustIndicator(id);
  ind.target = target;
  if (plan) SERIES[id].plan = plan;
  DERIVE[id] = derive(ind);
  ovr.targetUpdates[id] = { target, plan };
  saveOverrides(ovr);
  return { id };
}

function createTicket(draft: TicketDraft) {
  const at = now();
  const ticket: Ticket = {
    ...draft,
    id: `WO2026${1000 + TICKETS.length + 1}`,
    createdAt: at,
    status: '待处理',
    feedback: '',
    flow: [
      { step: '运监发起', actor: '张明', time: at, done: true },
      { step: '运监主管审批', actor: '王强', time: '', done: false },
      { step: '责任人处理反馈', actor: '陈莉', time: '', done: false },
      { step: '运监确认', actor: '张明', time: '', done: false }
    ]
  };
  TICKETS.unshift(ticket);
  ovr.createdTickets.push(ticket);
  saveOverrides(ovr);
  return { id: ticket.id };
}

function applyTicketAction(ticket: Ticket, action: TicketAction, remark?: string) {
  const at = now();
  if (action === 'approve') {
    ticket.flow[1].done = true;
    ticket.flow[1].time = at;
    ticket.status = '处理中';
  } else if (action === 'reject') {
    ticket.flow[0].done = true;
    ticket.flow[1].done = false;
    ticket.status = '待处理';
  } else if (action === 'feedback') {
    ticket.flow[2].done = true;
    ticket.flow[2].time = at;
    ticket.feedback = remark || '已处理。';
    ticket.status = '处理中';
    ticket.awaitConfirm = true;
  } else if (action === 'confirm') {
    ticket.flow[3].done = true;
    ticket.flow[3].time = at;
    ticket.status = '处理完成';
    ticket.awaitConfirm = false;
  } else {
    ticket.flow[2].done = false;
    ticket.awaitConfirm = false;
    ticket.status = '处理中';
  }
}

function ticketAction(id: string, action: TicketAction, remark?: string) {
  const ticket = TICKETS.find(t => t.id === id);
  if (!ticket) throw new Error('工单不存在');
  applyTicketAction(ticket, action, remark);
  ovr.ticketUpdates[id] = ticket;
  saveOverrides(ovr);
  return { id, status: ticket.status };
}

function supervisionAction(id: string, action: SupervisionAction) {
  const task = SUPERVISION.find(s => s.id === id);
  if (!task) throw new Error('督办任务不存在');
  if (action === 'urge') task.urged = (task.urged ?? 0) + 1;
  else if (action === 'complete') {
    task.status = '已办结';
    task.progress = 100;
  } else task.status = '申请延期';
  ovr.supervisionUpdates[id] = task;
  saveOverrides(ovr);
  return { id };
}

type Writers = { [K in WriteKey]: (payload: WritePayload[K]) => WriteOutcomeMap[K] };

const writers: Writers = {
  indicatorCreate: p => createIndicator(p.data),
  indicatorUpdate: p => updateIndicator(p.id, p.data),
  indicatorDelete: p => deleteIndicator(p.id),
  indicatorToggle: p => toggleIndicator(p.id),
  hintSave: p => {
    ovr.hints[p.id] = p.text;
    saveOverrides(ovr);
    return { ok: true };
  },
  alertRuleSave: p => saveRule(p.rule),
  alertRuleToggle: p => toggleRule(p.id),
  targetSave: p => saveTarget(p.id, p.target, p.plan),
  ticketCreate: p => createTicket(p.data),
  ticketAction: p => ticketAction(p.id, p.action, p.remark),
  supervisionAction: p => supervisionAction(p.id, p.action),
  assessScoreSave: p => {
    const row = ASSESS.find(a => a.unitId === p.unitId);
    if (row) {
      row.leaderScore = p.score;
      row.leaderRemark = p.remark ?? '';
    }
    ovr.assessScores[p.unitId] = p.score;
    ovr.assessRemarks[p.unitId] = p.remark ?? '';
    saveOverrides(ovr);
    return { unitId: p.unitId };
  },
  sceneFollow: p => {
    const scene = SCENES.find(s => s.id === p.id);
    if (scene) scene.followed = p.followed;
    ovr.sceneFollows[p.id] = p.followed;
    saveOverrides(ovr);
    return { id: p.id };
  },
  favoriteToggle: p => {
    const idx = ovr.favorites.indexOf(p.id);
    if (idx >= 0) ovr.favorites.splice(idx, 1);
    else ovr.favorites.push(p.id);
    saveOverrides(ovr);
    return { favorites: [...ovr.favorites] };
  }
};

/* ==================== 接口模式传输 ==================== */

async function apiRequest<T>(key: DsKey, params: object): Promise<T> {
  const def = PATHS[key];
  const id = (params as { id?: string }).id;
  const url = def.p.replace('{id}', encodeURIComponent(id ?? ''));
  const isGet = def.m === 'GET';
  const res = await request<T>({
    url,
    method: def.m,
    timeout: API_TIMEOUT,
    skipGlobalError: true,
    params: isGet ? params : undefined,
    data: isGet ? undefined : params
  });
  if (res.error) throw new Error(res.error.message || '接口请求失败');
  if (res.data === null) throw new Error('接口返回空数据');
  return res.data;
}

/** 返回 null 表示接口失败、已降级；调用方据此走演示数据 */
async function tryApi<T>(key: DsKey, params: object, ctx: { t0: number; gen: number }): Promise<T | null> {
  try {
    const data = await apiRequest<T>(key, params);
    record(key, { mode: 'api', t0: ctx.t0, ok: true });
    if (ctx.gen === state.gen) setFallback(false);
    return data;
  } catch (err) {
    record(key, { mode: 'api→demo', t0: ctx.t0, ok: false, error: errText(err) });
    if (ctx.gen === state.gen) setFallback(true);
    return null;
  }
}

/* ==================== 对外 API ==================== */

async function get<K extends ReadKey>(key: K, params: DsQuery = {}): Promise<ReadResult[K]> {
  const t0 = Date.now();
  const gen = state.gen;
  if (state.mode === 'api') {
    const data = await tryApi<ReadResult[K]>(key, params, { t0, gen });
    if (data !== null) return data;
  }
  await delay(DEMO_LATENCY);
  const mode = state.mode === 'api' ? 'api→demo' : 'demo';
  try {
    const data = readers[key](params);
    record(key, { mode, t0, ok: true });
    return data;
  } catch (err) {
    record(key, { mode, t0, ok: false, error: errText(err) });
    throw err;
  }
}

async function mutate<K extends WriteKey>(key: K, payload: WritePayload[K]): Promise<WriteOutcomeMap[K]> {
  const t0 = Date.now();
  const gen = state.gen;
  if (state.mode === 'api') {
    const data = await tryApi<WriteOutcomeMap[K]>(key, payload, { t0, gen });
    if (data !== null) return data;
  }
  await delay(DEMO_LATENCY);
  const mode = state.mode === 'api' ? 'api→demo' : 'demo';
  try {
    const data = writers[key](payload);
    record(key, { mode, t0, ok: true });
    return data;
  } catch (err) {
    record(key, { mode, t0, ok: false, error: errText(err) });
    throw err;
  }
}

export interface ConnectionResult {
  ok: boolean;
  ms: number;
  message: string;
}

export const DS = {
  PATHS,
  get,
  mutate,
  get mode(): DsMode {
    return state.mode;
  },
  get fallback() {
    return state.fallback;
  },
  get favorites(): string[] {
    return ovr.favorites;
  },
  get hints(): Record<string, string> {
    return ovr.hints;
  },
  get recent(): RequestTrace[] {
    return recent;
  },
  isFavorite(id: string) {
    return ovr.favorites.includes(id);
  },
  hintOf(id: string) {
    return ovr.hints[id] ?? '';
  },
  setMode(mode: DsMode) {
    state.gen += 1;
    state.mode = mode;
    window.localStorage.setItem(LS_MODE, mode);
    setFallback(false);
  },
  onFallbackChange(fn: (on: boolean) => void) {
    fallbackListeners.add(fn);
    return () => {
      fallbackListeners.delete(fn);
    };
  },
  async testConnection(): Promise<ConnectionResult> {
    const t0 = Date.now();
    try {
      const info = await apiRequest<HealthInfo>('health', {});
      const ms = Date.now() - t0;
      return { ok: info.ok, ms, message: `连接成功（${ms}ms）` };
    } catch (err) {
      const ms = Date.now() - t0;
      return { ok: false, ms, message: `连接失败：${errText(err)}` };
    }
  },
  resetDemo() {
    clearOverrides();
    window.location.reload();
  }
};
