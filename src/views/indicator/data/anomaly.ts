/**
 * 指标在线动态监测 — 演示态异常检测与归因（对应后端 IndAnomalyDetector）
 *
 * 依赖：data/demo.ts（演示序列与告警结果）、data/analytics.ts（round2）、data/contract.ts
 * 被依赖：data/demoReaders.ts
 * 约束：只从演示序列现算，不造固定结论；接口态由 POST /api/analysis/anomaly 返回同形状结构。
 *       函数参数不超过 3 个，多参数收进 options 对象；本仓 ESLint 全局禁位运算。
 */
import { ALERT_RESULTS, INDICATORS, SERIES } from './demo';
import { round2 } from './analytics';
import type { AnomalyAlertRef, AnomalyDetectResult, AnomalyFinding, AnomalySourceRow, DsQuery } from './contract';

const DEFAULT_THRESHOLD = 10;
const COLLECTIVE = 3;

function devOf(value: number | null, base: number | null): number | null {
  if (typeof value !== 'number' || typeof base !== 'number' || base === 0) return null;
  return round2(((value - base) / Math.abs(base)) * 100);
}

function refDev(row: AnomalySourceRow): number | null {
  const plan = devOf(row.tyValue, row.planValue);
  return plan !== null ? plan : devOf(row.tyValue, row.lyValue);
}

function severityRank(level?: string | null): number {
  if (level === 'warn') return 0;
  if (level === 'watch') return 1;
  if (level === 'normal') return 2;
  return 3;
}

function alertsOf(indicatorId: string, cycle: string): AnomalyAlertRef[] {
  return ALERT_RESULTS.filter(a => a.indicatorId === indicatorId && a.cycle === cycle)
    .sort((a, b) => severityRank(a.level) - severityRank(b.level) || a.id.localeCompare(b.id))
    .slice(0, 3)
    .map(a => ({
      id: a.id,
      indicatorId: a.indicatorId,
      indicatorName: a.indicatorName,
      unitId: a.unitId,
      unitName: a.unitName,
      cycle: a.cycle,
      value: a.value,
      target: a.target,
      dev: a.dev,
      level: a.level,
      streak: a.streak,
      ruleId: a.ruleId
    }));
}

function signed(v: number | null): string {
  return v === null ? '-' : `${v >= 0 ? '+' : ''}${round2(v)}`;
}

function fmt(v: number | null): string {
  return v === null ? '-' : String(round2(v));
}

function seriesRows(input: { indicatorId: string; statYear: number }): AnomalySourceRow[] {
  const s = SERIES[input.indicatorId];
  if (!s) return [];
  const out: AnomalySourceRow[] = [];
  for (let m = 1; m <= 12; m += 1) {
    const ty = s.thisYear[m - 1];
    if (typeof ty === 'number') {
      out.push({
        id: null,
        indicatorId: input.indicatorId,
        orgId: 'HQ',
        statYear: input.statYear,
        monthNo: m,
        tyValue: ty,
        lyValue: s.lastYear[m - 1] ?? null,
        planValue: s.plan[m - 1] ?? null
      });
    }
  }
  return out;
}

function streakOf(input: { series: AnomalySourceRow[]; index: number; threshold: number }): number {
  const { series, index, threshold } = input;
  const base = refDev(series[index]);
  if (base === null || Math.abs(base) < threshold) return 0;
  const dir = base >= 0 ? 1 : -1;
  let streak = 0;
  for (let j = index; j >= 0; j -= 1) {
    if (j < index && series[j].monthNo !== series[j + 1].monthNo - 1) break;
    const d = refDev(series[j]);
    if (d === null || Math.abs(d) < threshold || (d >= 0 ? 1 : -1) !== dir) break;
    streak += 1;
  }
  return streak;
}

function kindOf(input: { streak: number; nextDev: number | null; threshold: number }): string {
  const { streak, nextDev, threshold } = input;
  if (streak >= COLLECTIVE) return '集体异常';
  if (nextDev === null || Math.abs(nextDev) < threshold) return '点异常';
  return '上下文异常';
}

function buildReason(input: { finding: AnomalyFinding; rules: string[]; prev: AnomalySourceRow | null }): string {
  const { finding: f, rules, prev } = input;
  const parts = [
    `${f.cycle} ${f.indicatorName}（${f.orgId}）当期 ${fmt(f.value)} ${f.unit}`,
    `同比 ${signed(f.yoyDev)}%（去年同期 ${fmt(f.lastYearValue)}）`,
    `环比 ${signed(f.momDev)}%（上月 ${fmt(f.prevValue)}）`,
    `对计划 ${signed(f.planDev)}%（计划 ${fmt(f.planValue)}）`,
    `命中规则：${rules.join('、')}`
  ];
  if (f.streak >= COLLECTIVE) parts.push(`连续 ${f.streak} 个月同向偏离`);
  if (prev) parts.push(`环比来源行 ${prev.monthNo} 月`);
  if (f.alerts.length) {
    const top = f.alerts[0];
    parts.push(`告警结果 ${top.id} 标记 ${top.level ?? '-'}（偏差 ${signed(top.dev ?? null)}%）`);
  }
  return `${parts.join('；')}。`;
}

function evaluateRow(input: {
  series: AnomalySourceRow[];
  index: number;
  indicatorName: string;
  unit: string;
  statYear: number;
  threshold: number;
}): AnomalyFinding | null {
  const { series, index, indicatorName, unit, statYear, threshold } = input;
  const row = series[index];
  const prev = index > 0 && series[index - 1].monthNo === row.monthNo - 1 ? series[index - 1] : null;
  const next = index + 1 < series.length && series[index + 1].monthNo === row.monthNo + 1 ? series[index + 1] : null;
  const yoyDev = devOf(row.tyValue, row.lyValue);
  const momDev = devOf(row.tyValue, prev ? prev.tyValue : null);
  const planDev = devOf(row.tyValue, row.planValue);
  const rules: string[] = [];
  if (yoyDev !== null && Math.abs(yoyDev) >= threshold) rules.push('同比超阈值');
  if (momDev !== null && Math.abs(momDev) >= threshold) rules.push('环比超阈值');
  if (planDev !== null && Math.abs(planDev) >= threshold) rules.push('计划偏差超阈值');
  const streak = streakOf({ series, index, threshold });
  if (streak >= COLLECTIVE) rules.push('连续趋势异常');
  if (!rules.length) return null;

  const devs = [yoyDev, momDev, planDev].filter((v): v is number => v !== null);
  const score = devs.length ? Math.max(...devs.map(v => Math.abs(v))) : 0;
  const dominant = devs.find(v => Math.abs(v) === score) ?? 0;
  const cycle = `${statYear}-${String(row.monthNo).padStart(2, '0')}`;
  const finding: AnomalyFinding = {
    id: `${row.indicatorId}-${row.orgId}-${statYear}-${row.monthNo}`,
    indicatorId: row.indicatorId,
    indicatorName,
    unit,
    orgId: row.orgId,
    statYear,
    monthNo: row.monthNo,
    cycle,
    value: row.tyValue ?? 0,
    lastYearValue: row.lyValue,
    prevValue: prev ? prev.tyValue : null,
    planValue: row.planValue,
    yoyDev,
    momDev,
    planDev,
    score: round2(score),
    dir: dominant >= 0 ? 1 : -1,
    kind: kindOf({ streak, nextDev: next ? refDev(next) : null, threshold }),
    rule: rules.join(';'),
    reason: '',
    streak,
    source: row,
    prevSource: prev,
    alerts: alertsOf(row.indicatorId, cycle)
  };
  finding.reason = buildReason({ finding, rules, prev });
  return finding;
}

/** 演示态确定性异常检测；statYear 缺省 2026，threshold 缺省 10% */
export function detectDemoAnomalies(params: DsQuery): AnomalyDetectResult {
  const statYear = params.statYear ?? 2026;
  const monthNo = params.monthNo ?? null;
  const threshold = params.threshold ?? DEFAULT_THRESHOLD;
  const result: AnomalyDetectResult = {
    indicatorId: params.indicatorId ?? null,
    statYear,
    monthNo,
    threshold,
    totalRows: 0,
    anomalyCount: 0,
    items: [],
    sources: ['ind_indicator', 'ind_series_value', 'ind_alert_result']
  };
  if (threshold <= 0 || (monthNo !== null && (monthNo < 1 || monthNo > 12))) return result;

  const indicators = params.indicatorId ? INDICATORS.filter(ind => ind.id === params.indicatorId) : INDICATORS;
  const findings: AnomalyFinding[] = [];
  indicators.forEach(ind => {
    const series = seriesRows({ indicatorId: ind.id, statYear });
    result.totalRows += series.length;
    series.forEach((row, index) => {
      if (monthNo !== null && row.monthNo !== monthNo) return;
      const finding = evaluateRow({ series, index, indicatorName: ind.name, unit: ind.unit, statYear, threshold });
      if (finding) findings.push(finding);
    });
  });

  findings.sort((a, b) => a.indicatorId.localeCompare(b.indicatorId) || a.monthNo - b.monthNo || b.score - a.score);
  result.items = findings;
  result.anomalyCount = findings.length;
  return result;
}
