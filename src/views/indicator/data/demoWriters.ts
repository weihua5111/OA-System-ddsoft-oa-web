/**
 * 指标在线动态监测 — 演示态写入实现
 *
 * 依赖：data/demo.ts、data/governance.ts、data/demoState.ts、data/contract.ts
 * 被依赖：data/service.ts
 * 约束：① 所有校验必须显式抛错，界面据此提示，不能静默忽略；
 *       ② 每次写都要落覆盖层（persist），刷新后仍在；
 *       ③ 接口态不经过本文件，写操作直接走接口且失败即报错。
 */
import type {
  AlertRule,
  Indicator,
  IndicatorDraft,
  SupervisionAction,
  Ticket,
  TicketAction,
  TicketDraft
} from '@/types/api/indicator';
import {
  ASSESS,
  DERIVE,
  INDICATORS,
  RULES,
  SCENES,
  SERIES,
  SUPERVISION,
  TICKETS,
  derive,
  indById,
  registerIndicator
} from './demo';
import { ALERT_INHIBITIONS, ALERT_ROUTES, ALERT_SILENCES, RELATIONS, SUBSCRIPTIONS } from './governance';
import { ovr, persist } from './demoState';
import { mustIndicator } from './demoReaders';
import type { WriteKey, WriteOutcomeMap, WritePayload } from './contract';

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
  persist();
  return { id: ind.id };
}

function updateIndicator(id: string, patch: Partial<Indicator>) {
  const ind = mustIndicator(id);
  if (patch.code && patch.code !== ind.code && INDICATORS.some(i => i.code === patch.code)) {
    throw new Error(`指标编码已存在：${patch.code}`);
  }
  Object.assign(ind, patch);
  ovr.indicatorUpdates[id] = { ...ovr.indicatorUpdates[id], ...patch };
  persist();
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
  persist();
  return { id };
}

function toggleIndicator(id: string) {
  const ind = mustIndicator(id);
  ind.status = ind.status === '启用' ? '停用' : '启用';
  ovr.indicatorUpdates[id] = { ...ovr.indicatorUpdates[id], status: ind.status };
  persist();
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
    persist();
    return { id: rule.id };
  }
  const created: AlertRule = {
    ...rule,
    id: `R${Date.now() % 100000}`,
    indicatorName: indById(rule.indicatorId)?.name ?? rule.indicatorId,
    enabled: rule.enabled ?? true
  };
  RULES.push(created);
  ovr.createdRules.push(created);
  persist();
  return { id: created.id };
}

function toggleRule(id: string) {
  const rule = RULES.find(r => r.id === id);
  if (rule) {
    rule.enabled = !rule.enabled;
    ovr.ruleUpdates[id] = { ...ovr.ruleUpdates[id], enabled: rule.enabled };
    persist();
  }
  return { id };
}

function saveTarget(id: string, target: number, plan?: number[]) {
  const ind = mustIndicator(id);
  ind.target = target;
  if (plan) SERIES[id].plan = plan;
  DERIVE[id] = derive(ind);
  ovr.targetUpdates[id] = { target, plan };
  persist();
  return { id };
}

function createTicket(draft: TicketDraft) {
  const at = nowText();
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
  persist();
  return { id: ticket.id };
}

function applyTicketAction(ticket: Ticket, action: TicketAction, remark?: string) {
  const at = nowText();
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
  persist();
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
  persist();
  return { id };
}

/** 时间戳文本（与请求层记录格式一致） */
function nowText() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export type Writers = { [K in WriteKey]: (payload: WritePayload[K]) => WriteOutcomeMap[K] };

export const writers: Writers = {
  indicatorCreate: p => createIndicator(p.data),
  indicatorUpdate: p => updateIndicator(p.id, p.data),
  indicatorDelete: p => deleteIndicator(p.id),
  indicatorToggle: p => toggleIndicator(p.id),
  hintSave: p => {
    ovr.hints[p.id] = p.text;
    persist();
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
    persist();
    return { unitId: p.unitId };
  },
  sceneFollow: p => {
    const scene = SCENES.find(s => s.id === p.id);
    if (scene) scene.followed = p.followed;
    ovr.sceneFollows[p.id] = p.followed;
    persist();
    return { id: p.id };
  },
  favoriteToggle: p => {
    const idx = ovr.favorites.indexOf(p.id);
    if (idx >= 0) ovr.favorites.splice(idx, 1);
    else ovr.favorites.push(p.id);
    persist();
    return { favorites: [...ovr.favorites] };
  },
  caliberSave: p => {
    const ind = mustIndicator(p.id);
    const payload = p.caliber;
    const list = [...ind.calibers];
    const idx = list.findIndex(c => c.name === payload.name);
    if (idx >= 0) list[idx] = { ...list[idx], ...payload };
    else list.push({ ...payload, isDefault: false, enabled: true, ingested: false, note: payload.note ?? '' });
    ind.calibers = list;
    ovr.caliberUpdates[p.id] = list;
    persist();
    return { id: p.id };
  },
  relationSave: p => {
    const list = [...(RELATIONS[p.id] ?? [])];
    const rel = p.relation;
    if (p.remove) {
      RELATIONS[p.id] = list.filter(r => r.id !== rel.id);
    } else {
      const idx = list.findIndex(r => r.id === rel.id);
      if (idx >= 0) list[idx] = rel;
      else list.push(rel);
      RELATIONS[p.id] = list;
    }
    ovr.relationUpdates[p.id] = RELATIONS[p.id];
    persist();
    return { id: p.id };
  },
  silenceSave: p => {
    const s = p.silence;
    const idx = ALERT_SILENCES.findIndex(x => x.id === s.id);
    if (idx >= 0) ALERT_SILENCES[idx] = s;
    else ALERT_SILENCES.push(s);
    ovr.silences = ALERT_SILENCES.map(x => ({ ...x }));
    persist();
    return { id: s.id };
  },
  inhibitionSave: p => {
    const item = p.inhibition;
    const idx = ALERT_INHIBITIONS.findIndex(x => x.id === item.id);
    if (idx >= 0) ALERT_INHIBITIONS[idx] = item;
    else ALERT_INHIBITIONS.push(item);
    ovr.inhibitions = ALERT_INHIBITIONS.map(x => ({ ...x }));
    persist();
    return { id: item.id };
  },
  routeSave: p => {
    const r = p.route;
    const idx = ALERT_ROUTES.findIndex(x => x.id === r.id);
    if (idx >= 0) ALERT_ROUTES[idx] = r;
    else ALERT_ROUTES.push(r);
    ovr.routes = ALERT_ROUTES.map(x => ({ ...x }));
    persist();
    return { id: r.id };
  },
  subscriptionSave: p => {
    const sub = p.subscription;
    const idx = SUBSCRIPTIONS.findIndex(x => x.id === sub.id);
    if (idx >= 0) SUBSCRIPTIONS[idx] = sub;
    else SUBSCRIPTIONS.push(sub);
    ovr.subscriptions = SUBSCRIPTIONS.map(x => ({ ...x }));
    persist();
    return { id: sub.id };
  },
  subscriptionToggle: p => {
    const sub = SUBSCRIPTIONS.find(x => x.id === p.id);
    if (sub) {
      sub.enabled = !sub.enabled;
      ovr.subscriptions = SUBSCRIPTIONS.map(x => ({ ...x }));
      persist();
    }
    return { id: p.id };
  }
};
