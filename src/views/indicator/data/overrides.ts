/**
 * 指标在线动态监测 — 演示数据覆盖层
 *
 * 依赖：data/demo.ts
 * 被依赖：data/service.ts
 * 约束：只在演示模式生效，记录用户在界面上做过的增删改，刷新后仍在。
 *       接口模式不读本层——真实数据的持久化归后端，前端不得另存一份影子状态。
 */
import type {
  AlertInhibition,
  AlertRoute,
  AlertRule,
  AlertSilence,
  Indicator,
  IndicatorCaliber,
  IndicatorRelation,
  Subscription,
  Supervision,
  Ticket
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

const LS_OVR = 'indicator.overrides.v1';

export interface TargetOverride {
  target: number;
  plan?: number[];
}

export interface Overrides {
  createdIndicators: Indicator[];
  indicatorUpdates: Record<string, Partial<Indicator>>;
  deletedIndicators: string[];
  createdRules: AlertRule[];
  ruleUpdates: Record<string, Partial<AlertRule>>;
  deletedRules: string[];
  targetUpdates: Record<string, TargetOverride>;
  createdTickets: Ticket[];
  ticketUpdates: Record<string, Partial<Ticket>>;
  supervisionUpdates: Record<string, Partial<Supervision>>;
  assessScores: Record<string, number>;
  assessRemarks: Record<string, string>;
  sceneFollows: Record<string, boolean>;
  favorites: string[];
  hints: Record<string, string>;
  /* --- 专业能力（FE-P0-01~12） --- */
  caliberUpdates: Record<string, IndicatorCaliber[]>;
  relationUpdates: Record<string, IndicatorRelation[]>;
  silences: AlertSilence[];
  inhibitions: AlertInhibition[];
  routes: AlertRoute[];
  subscriptions: Subscription[];
}

export const DEFAULT_FAVORITES = ['I01', 'I02', 'I06', 'I20', 'I24'];

function emptyOverrides(): Overrides {
  return {
    createdIndicators: [],
    indicatorUpdates: {},
    deletedIndicators: [],
    createdRules: [],
    ruleUpdates: {},
    deletedRules: [],
    targetUpdates: {},
    createdTickets: [],
    ticketUpdates: {},
    supervisionUpdates: {},
    assessScores: {},
    assessRemarks: {},
    sceneFollows: {},
    favorites: [...DEFAULT_FAVORITES],
    hints: {},
    caliberUpdates: {},
    relationUpdates: {},
    silences: [],
    inhibitions: [],
    routes: [],
    subscriptions: []
  };
}

/** 存储不可用（隐私模式/配额满）时退回空覆盖层，界面照常可用，只是变更不持久 */
export function loadOverrides(): Overrides {
  const base = emptyOverrides();
  try {
    const raw = window.localStorage.getItem(LS_OVR);
    if (!raw) return base;
    return { ...base, ...(JSON.parse(raw) as Partial<Overrides>) };
  } catch {
    return base;
  }
}

export function saveOverrides(ovr: Overrides) {
  try {
    window.localStorage.setItem(LS_OVR, JSON.stringify(ovr));
  } catch {
    /* 配额满时放弃持久化，内存态仍然正确 */
  }
}

export function clearOverrides() {
  try {
    window.localStorage.removeItem(LS_OVR);
  } catch {
    /* 同上 */
  }
}

function removeById<T extends { id: string }>(list: T[], id: string) {
  const idx = list.findIndex(item => item.id === id);
  if (idx >= 0) list.splice(idx, 1);
}

/** 把覆盖层重放到演示数据上；模块加载时执行一次，之后每次写操作即时生效 */
export function applyOverrides(ovr: Overrides) {
  ovr.createdIndicators.forEach(ind => {
    if (!indById(ind.id)) registerIndicator(ind);
  });
  Object.entries(ovr.indicatorUpdates).forEach(([id, patch]) => {
    const ind = indById(id);
    if (ind) Object.assign(ind, patch);
  });
  ovr.deletedIndicators.forEach(id => removeById(INDICATORS, id));

  ovr.createdRules.forEach(rule => {
    if (!RULES.some(r => r.id === rule.id)) RULES.push(rule);
  });
  Object.entries(ovr.ruleUpdates).forEach(([id, patch]) => {
    const rule = RULES.find(r => r.id === id);
    if (rule) Object.assign(rule, patch);
  });
  ovr.deletedRules.forEach(id => removeById(RULES, id));

  Object.entries(ovr.targetUpdates).forEach(([id, patch]) => {
    const ind = indById(id);
    if (!ind) return;
    ind.target = patch.target;
    if (patch.plan) SERIES[id].plan = patch.plan;
    DERIVE[id] = derive(ind);
  });

  ovr.createdTickets.forEach(ticket => {
    if (!TICKETS.some(t => t.id === ticket.id)) TICKETS.unshift(ticket);
  });
  Object.entries(ovr.ticketUpdates).forEach(([id, patch]) => {
    const ticket = TICKETS.find(t => t.id === id);
    if (ticket) Object.assign(ticket, patch);
  });
  Object.entries(ovr.supervisionUpdates).forEach(([id, patch]) => {
    const task = SUPERVISION.find(s => s.id === id);
    if (task) Object.assign(task, patch);
  });
  Object.entries(ovr.assessScores).forEach(([unitId, score]) => {
    const row = ASSESS.find(a => a.unitId === unitId);
    if (row) row.leaderScore = score;
  });
  Object.entries(ovr.assessRemarks).forEach(([unitId, remark]) => {
    const row = ASSESS.find(a => a.unitId === unitId);
    if (row) row.leaderRemark = remark;
  });
  Object.entries(ovr.sceneFollows).forEach(([id, followed]) => {
    const scene = SCENES.find(s => s.id === id);
    if (scene) scene.followed = followed;
  });

  Object.entries(ovr.caliberUpdates).forEach(([id, list]) => {
    const ind = indById(id);
    if (ind) ind.calibers = list;
  });
  Object.entries(ovr.relationUpdates).forEach(([id, list]) => {
    RELATIONS[id] = list;
  });
  ovr.silences.forEach(s => {
    if (!ALERT_SILENCES.some(x => x.id === s.id)) ALERT_SILENCES.push(s);
  });
  ovr.inhibitions.forEach(i => {
    if (!ALERT_INHIBITIONS.some(x => x.id === i.id)) ALERT_INHIBITIONS.push(i);
  });
  ovr.routes.forEach(r => {
    if (!ALERT_ROUTES.some(x => x.id === r.id)) ALERT_ROUTES.push(r);
  });
  ovr.subscriptions.forEach(s => {
    const exist = SUBSCRIPTIONS.find(x => x.id === s.id);
    if (exist) Object.assign(exist, s);
    else SUBSCRIPTIONS.push(s);
  });
}
