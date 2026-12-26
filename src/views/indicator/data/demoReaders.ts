/**
 * 指标在线动态监测 — 演示态读取实现
 *
 * 依赖：data/demo.ts、data/governance.ts、data/derive.ts、data/analytics.ts、data/contract.ts
 * 被依赖：data/service.ts
 * 约束：纯读取，不改全局状态；口径与《需求规格说明书 V2.1》一致。
 *       接口落地后本文件随演示数据一并删除。
 */
import type { Indicator, Paged } from '@/types/api/indicator';
import { safeDiv } from '../utils';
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
  indById
} from './demo';
import { composeData, qualitySummary, seriesData, sortByLevel, unitRows, withDerive } from './derive';
import {
  ALERT_INHIBITIONS,
  ALERT_ROUTES,
  ALERT_SILENCES,
  CALIBER_VERSIONS,
  NOTIFY_CHANNELS,
  RELATIONS,
  SEMANTICS,
  SUBSCRIPTIONS,
  UNIT_CONVERSIONS,
  lineageImpactOf,
  lineageOf
} from './governance';
import { contributions, detectAnomalies, detectMeta } from './analytics';
import { detectDemoAnomalies } from './anomaly';
import { grainSeries } from './grain';
import type { DsQuery, ReadKey, ReadResult } from './contract';

/** 指标筛选（列表页服务端分页/筛选的演示实现） */
export function matchIndicator(ind: Indicator, p: DsQuery) {
  if (p.domain && p.domain !== '全部' && ind.domain !== p.domain) return false;
  if (p.status && ind.status !== p.status) return false;
  if (p.monitorStatus && ind.monitorStatus !== p.monitorStatus) return false;
  if (!p.q) return true;
  const q = p.q.toLowerCase();
  return [ind.name, ind.code, ind.dept].some(field => field.toLowerCase().includes(q));
}

export function mustIndicator(id?: string) {
  const ind = id ? indById(id) : null;
  if (!ind) throw new Error(`指标不存在：${id ?? ''}`);
  return ind;
}

/** 分页切片（不传 page/pageSize 时返回全量，与后端一致） */
export function paged<T>(list: T[], p?: DsQuery): Paged<T> {
  const total = list.length;
  if (!p?.page || !p.pageSize) return { list, total };
  const start = (p.page - 1) * p.pageSize;
  return { list: list.slice(start, start + p.pageSize), total };
}

/** 按排序字段与方向排序（字段缺失时保持原序） */
export function sorted<T extends object>(list: T[], p?: DsQuery) {
  if (!p?.sort) return list;
  const key = p.sort;
  const dir = p.order === 'desc' ? -1 : 1;
  return [...list].sort((a, b) => {
    const av = (a as Record<string, unknown>)[key];
    const bv = (b as Record<string, unknown>)[key];
    if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * dir;
    return String(av ?? '').localeCompare(String(bv ?? ''), 'zh-CN') * dir;
  });
}

/** 语义层责任人（口径面板复用） */
function semOwner(indicatorId: string) {
  return SEMANTICS[indicatorId]?.ownerBiz ?? '运监中心';
}

/** 本年相对去年同期的增长因子（季节基线用） */
function growthOf(s: { cum: (number | null)[]; lastCum?: number[] }) {
  const n = s.cum.length;
  const cur = s.cum[n - 1];
  const last = s.lastCum?.[n - 1];
  if (typeof cur !== 'number' || typeof last !== 'number' || !last) return 1;
  return cur / last;
}

/** 因子角色：率指标拆分子/分母，量指标按构成项 */
function factorRole(kind: 'amount' | 'rate', name: string) {
  if (kind !== 'rate') return '构成项';
  return name.includes('分子') ? '分子' : '分母';
}

/** 「2026-10」→ 9（0 基月序）；解析不出来返回 -1 */
function monthIndexOf(cycle: string) {
  const m = /(\d{4})-(\d{1,2})/.exec(cycle);
  if (!m) return -1;
  return Number(m[2]) - 1;
}

export type Readers = { [K in ReadKey]: (params: DsQuery) => ReadResult[K] };

export const readers: Readers = {
  orgs: () => ORGS,
  homeSummary: () => HOME_SUMMARY,
  notices: () => NOTICES,
  todos: () => TODOS,
  health: () => ({ ok: true, service: 'indicator-monitor', time: new Date().toISOString() }),
  indicators: p => paged(sorted(INDICATORS.filter(ind => matchIndicator(ind, p)).map(withDerive), p), p),
  indicatorDetail: p => withDerive(mustIndicator(p.id)),
  indicatorSeries: p => seriesData(mustIndicator(p.id)),
  indicatorUnits: p => unitRows(mustIndicator(p.id), p.unitId),
  indicatorCompose: p => composeData(mustIndicator(p.id)),
  alertRules: p =>
    paged(
      sorted(
        RULES.filter(r => !p.indicatorId || r.indicatorId === p.indicatorId),
        p
      ),
      p
    ),
  ruleTemplates: () => RULE_TEMPLATES,
  alertResults: p =>
    paged(
      sorted(
        sortByLevel(
          ALERT_RESULTS.filter(a => {
            if (p.level && a.level !== p.level) return false;
            if (p.unitId && p.unitId !== 'HQ' && a.unitId !== p.unitId) return false;
            return !p.indicatorId || a.indicatorId === p.indicatorId;
          })
        ),
        p
      ),
      p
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
      sorted(
        QUALITY_ISSUES.filter(i => {
          if (p.nature && i.nature !== p.nature) return false;
          if (p.status && i.status !== p.status) return false;
          return !p.unitId || p.unitId === 'HQ' || i.unitId === p.unitId;
        }),
        p
      ),
      p
    ),
  qualityRules: () => QUALITY_RULES,
  tickets: p =>
    paged(
      sorted(
        TICKETS.filter(t => (!p.type || t.type === p.type) && (!p.status || t.status === p.status)),
        p
      ),
      p
    ),
  supervision: () => paged(SUPERVISION),
  assessScores: () => ASSESS,
  benchmark: () => BENCHMARK,
  scenes: () => SCENES,
  realtime: () => REALTIME,
  opsIngest: () => OPS_INGEST,
  opsTrace: () => OPS_TRACE,
  users: () => META_USERS,
  logs: () => META_LOGS,
  /* 专业能力读键（FE-P0-01~12） */
  indicatorSemantics: p => {
    const ind = mustIndicator(p.id);
    const sem = SEMANTICS[ind.id];
    if (!sem) throw new Error(`指标 ${ind.id} 缺少语义层定义`);
    return sem;
  },
  caliberList: p => {
    const ind = mustIndicator(p.id);
    const versions = CALIBER_VERSIONS[ind.id] ?? [];
    return ind.calibers.map(c => {
      const v = versions.find(x => x.name === c.name)?.versions[0];
      return {
        ...c,
        version: c.version ?? v?.version ?? 'v1.0',
        effectiveFrom: c.effectiveFrom ?? v?.effectiveFrom ?? '2026-01-01',
        effectiveTo: c.effectiveTo ?? v?.effectiveTo ?? '',
        owner: c.owner ?? semOwner(ind.id),
        additive: c.additive ?? (ind.kind === 'rate' ? 'non-additive' : 'additive')
      };
    });
  },
  caliberVersions: p => {
    const list = CALIBER_VERSIONS[p.id ?? ''] ?? [];
    const hit = list.find(x => x.name === p.cid) ?? list[0];
    return hit?.versions ?? [];
  },
  unitConversions: () => UNIT_CONVERSIONS,
  indicatorRelations: p => RELATIONS[p.id ?? ''] ?? [],
  indicatorLineage: p => lineageOf(p.id ?? ''),
  lineageImpact: p => lineageImpactOf(p.id ?? ''),
  indicatorGrain: p => {
    const ind = mustIndicator(p.id);
    const s = seriesData(ind);
    const grain = (p.grain as '月' | '季' | '年') ?? '月';
    return grainSeries({
      cum: s.cum,
      plan: s.plan,
      lastYear: s.lastYear,
      lastCum: s.lastCum ?? [],
      labels: s.labels,
      kind: ind.kind,
      grain
    });
  },
  indicatorFactors: p => {
    const ind = mustIndicator(p.id);
    const compose = composeData(ind);
    return compose.items.map(item => ({
      name: item.name,
      role: factorRole(ind.kind, item.name),
      value: item.value,
      unit: ind.unit,
      note: `${item.ratio.toFixed(1)}% 占比`
    }));
  },
  rootCause: p => {
    const ind = mustIndicator(p.id);
    const rows = unitRows(ind);
    // 同比 -100% 时分母为 0，必须兜底，否则计划值变 Infinity
    const parts = rows.map(r => ({ name: r.unitName, value: r.cum, plan: safeDiv(r.cum, 1 + r.yoy / 100, r.cum) }));
    return contributions(parts);
  },
  anomalyDetect: p => detectDemoAnomalies(p),
  alertSilences: () => ALERT_SILENCES,
  alertInhibitions: () => ALERT_INHIBITIONS,
  alertRoutes: () => ALERT_ROUTES,
  /**
   * 元监控：把算法检出与「平台已出的告警」逐期对齐。
   * 评估单元是「指标 × 月」：告警结果里 warn/watch 是人工确认过的真异常，
   * normal/good 是确认过的正常期（负样本），两者一起才能算准确率与召回率。
   * 只在有告警标签的期上评估 —— 没有标签的期无法判定真假，计入误报并不公平。
   */
  alertMeta: () => {
    const acc = { detected: 0, labeled: 0, hit: 0, total: 0 };
    INDICATORS.forEach(ind => {
      const s = seriesData(ind);
      acc.total += s.cum.filter(v => typeof v === 'number').length;
      const det = new Set(
        detectAnomalies(s.cum, s.labels, { mode: 'seasonal', growth: growthOf(s), lastYear: s.lastCum ?? [] }).map(
          a => a.index
        )
      );
      const truth = new Map<number, boolean>();
      ALERT_RESULTS.filter(r => r.indicatorId === ind.id).forEach(r => {
        const m = monthIndexOf(r.cycle);
        if (m < 0) return;
        const bad = r.level === 'warn' || r.level === 'watch';
        truth.set(m, (truth.get(m) ?? false) || bad);
      });
      truth.forEach((bad, m) => {
        if (bad) acc.labeled += 1;
        if (det.has(m)) {
          acc.detected += 1;
          if (bad) acc.hit += 1;
        }
      });
    });
    const meta = detectMeta({
      detected: acc.detected,
      labeled: acc.labeled,
      hit: acc.hit,
      periods: Math.max(1, acc.total)
    });
    return { ...meta, detected: acc.detected };
  },
  subscriptions: () => SUBSCRIPTIONS,
  notifyChannels: () => NOTIFY_CHANNELS
};
