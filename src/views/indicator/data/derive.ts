/**
 * 指标在线动态监测 — 演示数据派生计算
 *
 * 依赖：data/demo.ts
 * 被依赖：data/service.ts
 * 约束：纯函数，不写状态。单位分摊/构成/趋势的口径与《需求规格说明书 V2.1》一致，
 *       接口落地后这些计算由后端承担，本层随演示数据一并删除。
 */
import type {
  ComposeData,
  Indicator,
  IndicatorRow,
  LampKey,
  QualityLamp,
  QualitySummary,
  TrendSeries,
  UnitValueRow
} from '@/types/api/indicator';
import { QUALITY_NATURES } from '../constants';
import { LAMP_RANK } from '../lamp';
import { safeDiv } from '../utils';
import { DERIVE, QUALITY, QUALITY_ISSUES, SECONDARY, SERIES, devToLevel, orgById, round, yoyOf } from './demo';

/**
 * 多项式字符串哈希：同一指标+单位永远得到同一抖动，刷新页面数字不跳。
 * 20261115-chenweihua：原原型用 FNV-1a（位运算），本仓 ESLint 全局禁位运算，改纯算术取模。
 */
function hashStr(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i += 1) {
    h = (h * 31 + s.charCodeAt(i)) % 1000000007;
  }
  return h / 1000000007;
}

const UNIT_WEIGHT: Record<string, number> = { GD: 0.3, GX: 0.18, YN: 0.16, GZ: 0.14, SZ: 0.22 };

/** 按灯色从差到好排序（统一用 lamp.ts 的 LAMP_RANK，不另写一份排序表） */
export function sortByLevel<T extends { level: LampKey }>(list: T[]) {
  return [...list].sort((a, b) => LAMP_RANK[b.level] - LAMP_RANK[a.level]);
}

/** 率指标按加减抖动（单位间差异小），量指标按权重分摊（单位间差异大） */
function unitValues(ind: Indicator, unitId: string, weight: number) {
  const d = DERIVE[ind.id];
  const jitter = 0.9 + hashStr(ind.id + unitId) * 0.2;
  if (ind.kind === 'rate') {
    return {
      cur: round(d.cur + (hashStr(unitId + ind.id) - 0.5) * 2.4, 2),
      cum: round(d.cum + (hashStr(`${unitId + ind.id}c`) - 0.5) * 2, 2),
      cumLast: round(d.cumLast + (hashStr(`${unitId + ind.id}l`) - 0.5) * 2, 2)
    };
  }
  return {
    cur: round(d.cur * weight * jitter, ind.precision),
    cum: round(d.cum * weight * jitter, ind.precision),
    cumLast: round(d.cumLast * weight * jitter, ind.precision)
  };
}

export function unitRows(ind: Indicator, parentId?: string): UnitValueRow[] {
  const parent = parentId && parentId !== 'HQ' ? orgById(parentId) : null;
  const units = parent?.children?.length ? parent.children : SECONDARY;
  return units.map(u => {
    const weight = parent ? 1 / units.length : (UNIT_WEIGHT[u.id] ?? 0.2);
    const { cur, cum, cumLast } = unitValues(ind, u.id, weight);
    const yoy = yoyOf(cum, cumLast, ind.kind);
    const planCum = ind.kind === 'rate' ? ind.target : round(ind.target * weight, ind.precision);
    const dev = planCum ? ((cum - planCum) / planCum) * 100 : 0;
    const yearRate =
      ind.kind === 'rate'
        ? round(safeDiv(cum, ind.target) * 100, 1)
        : round(safeDiv(cum, ind.target * weight) * 100, 1);
    return {
      unitId: u.id,
      unitName: u.name,
      cur,
      cum,
      yoy,
      yearRate,
      level: devToLevel(dev, ind.dir),
      hasChildren: Boolean(u.children?.length)
    };
  });
}

const VOLTAGES: [string, number][] = [
  ['800kV', 0.12],
  ['500kV', 0.22],
  ['220kV', 0.31],
  ['110kV', 0.35]
];

const BOARDS: [string, number][] = [
  ['管制', 0.52],
  ['新兴', 0.18],
  ['国际', 0.1],
  ['金融', 0.08],
  ['共享', 0.12]
];

interface ComposeSpec {
  type: string;
  note: string;
  total: number;
}

function toCompose(spec: ComposeSpec, parts: [string, number][]): ComposeData {
  return {
    type: spec.type,
    note: spec.note,
    items: parts.map(([name, ratio]) => ({ name, value: round(spec.total * ratio, 2), ratio: ratio * 100 }))
  };
}

/** 构成优先级：单元 > 维度 > 因子（FR-DETAIL-04） */
export function composeData(ind: Indicator): ComposeData {
  const total = DERIVE[ind.id].cum;
  if (ind.id === 'I06' || ind.id === 'I07') {
    return toCompose({ type: '维度组成', note: '按电压等级构成', total }, VOLTAGES);
  }
  if (ind.id === 'I04' || ind.id === 'I16' || ind.id === 'I11') {
    const factors: [string, number][] =
      ind.id === 'I16'
        ? [
            ['境外净利润占比×40%', 0.4],
            ['营收占比×30%', 0.3],
            ['资产占比×30%', 0.3]
          ]
        : [
            ['分子数据项', 0.62],
            ['分母数据项', 0.38]
          ];
    return toCompose({ type: '因子组成', note: '按计算公式因子构成', total }, factors);
  }
  return toCompose({ type: '单元组成', note: '按业务板块构成（优先级：单元>维度>因子）', total }, BOARDS);
}

export function seriesData(ind: Indicator): TrendSeries {
  const s = SERIES[ind.id];
  const labels: string[] = [];
  const lastYear: number[] = [];
  const cum: (number | null)[] = [];
  const plan: number[] = [];
  const yoy: (number | null)[] = [];
  const lastCum: number[] = [];
  let accTY = 0;
  let accLY = 0;
  for (let i = 0; i < 12; i += 1) {
    labels.push(`${i + 1}月`);
    lastYear.push(s.lastYear[i]);
    accLY += s.lastYear[i];
    const value = s.thisYear[i];
    if (typeof value === 'number') {
      accTY += value;
      const cumV = ind.kind === 'rate' ? round(accTY / (i + 1), ind.precision) : round(accTY, ind.precision);
      const cumL = ind.kind === 'rate' ? round(accLY / (i + 1), ind.precision) : round(accLY, ind.precision);
      cum.push(cumV);
      yoy.push(yoyOf(cumV, cumL, ind.kind));
    } else {
      cum.push(null);
      yoy.push(null);
    }
    lastCum.push(ind.kind === 'rate' ? round(accLY / (i + 1), ind.precision) : round(accLY, ind.precision));
    const planSum = s.plan.slice(0, i + 1).reduce((a, b) => a + b, 0);
    plan.push(ind.kind === 'rate' ? ind.target : round(planSum, ind.precision));
  }
  return { labels, lastYear, cum, plan, yoy, lastCum, unit: ind.unit, kind: ind.kind, period: ind.cycle };
}

export function withDerive(ind: Indicator): IndicatorRow {
  return { ...ind, derive: DERIVE[ind.id], month: SERIES[ind.id] };
}

export function qualitySummary(): QualitySummary {
  const counts: Record<string, Record<QualityLamp, number>> = {};
  QUALITY_NATURES.forEach(nature => {
    counts[nature] = { red: 0, yellow: 0, green: 0, gray: 0 };
  });
  QUALITY.forEach(row => {
    QUALITY_NATURES.forEach(nature => {
      counts[nature][row.cells[nature]] += 1;
    });
  });
  const totalIssues = QUALITY_ISSUES.length;
  const closed = QUALITY_ISSUES.filter(i => i.status === '已闭环').length;
  return {
    counts,
    matrix: QUALITY,
    totalIssues,
    closed,
    closeRate: totalIssues ? round((closed / totalIssues) * 100, 1) : 100,
    newToday: QUALITY_ISSUES.filter(i => i.foundAt === '2026-10-28').length
  };
}
