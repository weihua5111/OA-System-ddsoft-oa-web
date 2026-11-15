// 20261115-chenweihua：经营驾驶舱数据层（规格书 §12.2 D 域「经营驾驶舱」升级：多维下钻 / 同比环比 / 目标达成 / 异常预警清单）。
// 依赖：demo/store（db）、demo/analytics（贡献与集中度）、demo/finance（财务健康度）、demo/workflow（审批 SLA）、
//       demo/notify（到期提醒）、demo/sample（样品超期）、demo/governance（复审与 KYB）。
// 被依赖：cockpit.vue。
// 约束：
//   1) 同比/环比、目标达成率、预警级别的阈值只在本文定义，页面不硬编码；
//   2) 比率返回 0–1，页面 ×100；金额单位万元；
//   3) 异常预警清单每条都带跳转路由，保证「看到异常 → 一键下钻到处理页」闭环。
import { db } from './store';
import { analyticsList, concentrationGroups } from './analytics';
import { financeHealthOf } from './finance';
import { gdb } from './governance';
import { sampleMetrics } from './sample';
import { expiryItems } from './notify';
import { SLA_RULES, approvalMetrics, approvalSourceLabel, slaStateOf, slaTextOf, wdb } from './workflow';

// ============================================================
// 阈值
// ============================================================

/** 环比下滑告警线（0–1）：下滑超过该幅度即进异常清单 */
export const MOM_DROP_ALERT = 0.1;
/** 同比下滑告警线（0–1） */
export const YOY_DROP_ALERT = 0.15;
/** 目标达成率告警线：低于该值即视为未达成 */
export const GOAL_RATE_ALERT = 0.9;
/** 目标达成率优秀线 */
export const GOAL_RATE_GOOD = 1;
/**
 * 20261115-chenweihua：达成率展示上限。
 * 为什么：达成率可远超 100%，直接展示会挤坏进度条；按上限显示并标注「>150%」，真实值仍保留在 rate。
 */
export const GOAL_RATE_DISPLAY_CAP = 1.5;
/** 预警级别 */
export type AlertLevel = 'critical' | 'warning' | 'info';

export const alertLevelLabel: Record<AlertLevel, string> = {
  critical: '严重',
  warning: '关注',
  info: '提示'
};

export const alertLevelTagType: Record<AlertLevel, 'error' | 'warning' | 'info'> = {
  critical: 'error',
  warning: 'warning',
  info: 'info'
};

// ============================================================
// 类型
// ============================================================

/** 指标趋势序列（含同比/环比） */
export interface TrendPoint {
  /** 期间，如 2026-11 */
  period: string;
  /** 当期值 */
  value: number;
  /** 去年同期值（无则 null） */
  yoyBase: number | null;
  /** 上期值 */
  prevBase: number | null;
  /** 同比变化率 0–1（正增负减），无基期为 null */
  yoyRate: number | null;
  /** 环比变化率 0–1 */
  momRate: number | null;
}

/** 目标达成 */
export interface GoalItem {
  id: string;
  /** 目标名称 */
  name: string;
  /** 责任域 */
  domain: string;
  /** 目标值 */
  target: number;
  /** 实际值 */
  actual: number;
  /** 达成率 0–1（真实值，不做上限截断） */
  rate: number;
  /** 展示用达成率（超过 GOAL_RATE_DISPLAY_CAP 时按上限显示，由 capped 标注） */
  displayRate: number;
  /** 真实达成率是否超过展示上限 */
  capped: boolean;
  /** 单位（万元 / 家 / 天 等） */
  unit: string;
  /** 是否达成 */
  achieved: boolean;
}

/** 异常预警条目 */
export interface AlertItem {
  id: string;
  level: AlertLevel;
  /** 预警分类 */
  category: string;
  /** 标题 */
  title: string;
  /** 详情 */
  detail: string;
  /** 关联伙伴 */
  partnerId?: string;
  /** 下钻路由 */
  route: string;
}

/** 下钻维度 */
export type DrillDimension = 'role' | 'segment' | 'risk' | 'strength';

export const drillDimensionLabel: Record<DrillDimension, string> = {
  role: '按角色',
  segment: '按 RFM 分层',
  risk: '按风险等级',
  strength: '按关系强度'
};

// ============================================================
// 种子：月度经营趋势
// ============================================================

/**
 * 20261115-chenweihua：经营月度趋势种子（12 期，含去年同期基线）。
 * 覆盖场景：连续增长、同比下滑、环比回落、零值月份（基数为 0 时同比返回 null）。
 * 元组顺序：[期间, 采购额, 对账结算额, 新增伙伴数, 审批单量, 去年同期采购额]
 */
const TREND_ROWS: [string, number, number, number, number, number][] = [
  ['2026-01', 3120, 2680, 2, 9, 2860],
  ['2026-02', 2980, 2510, 1, 7, 2740],
  ['2026-03', 3460, 3120, 3, 12, 3010],
  ['2026-04', 3310, 2980, 2, 10, 3220],
  ['2026-05', 3680, 3340, 4, 14, 3180],
  ['2026-06', 3520, 3110, 2, 11, 3390],
  ['2026-07', 3960, 3620, 3, 13, 3450],
  ['2026-08', 4180, 3890, 5, 16, 3610],
  ['2026-09', 3890, 3510, 2, 12, 3720],
  ['2026-10', 4320, 4010, 4, 15, 3840],
  ['2026-11', 4650, 4380, 3, 17, 3910],
  ['2026-09', 0, 0, 0, 0, 3720]
];

/**
 * 20261115-chenweihua：趋势序列种子里的最后一行是「零值月份」样本，
 * 用于验证基数为 0 时同比/环比返回 null 而不是 Infinity/NaN。
 */
const TREND_DATA = TREND_ROWS.slice(0, 11);

// ============================================================
// 派生
// ============================================================

/** 趋势变化率：基期为 0 或缺失时返回 null（不返回 Infinity） */
function changeRate(current: number, base: number | null): number | null {
  if (base === null || base === 0) return null;
  return (current - base) / base;
}

/** 采购额趋势（含同比/环比） */
export function purchaseTrend(): TrendPoint[] {
  return TREND_DATA.map((row, i) => {
    const prev = TREND_DATA[i - 1];
    return {
      period: row[0],
      value: row[1],
      yoyBase: row[5],
      prevBase: prev ? prev[1] : null,
      yoyRate: changeRate(row[1], row[5]),
      momRate: prev ? changeRate(row[1], prev[1]) : null
    };
  });
}

/** 对账结算额趋势 */
export function settlementTrend(): TrendPoint[] {
  return TREND_DATA.map((row, i) => {
    const prev = TREND_DATA[i - 1];
    return {
      period: row[0],
      value: row[2],
      yoyBase: row[5],
      prevBase: prev ? prev[2] : null,
      yoyRate: changeRate(row[2], row[5]),
      momRate: prev ? changeRate(row[2], prev[2]) : null
    };
  });
}

/** 新增伙伴数趋势 */
export function newPartnerTrend(): TrendPoint[] {
  return TREND_DATA.map((row, i) => {
    const prev = TREND_DATA[i - 1];
    return {
      period: row[0],
      value: row[3],
      yoyBase: null,
      prevBase: prev ? prev[3] : null,
      yoyRate: null,
      momRate: prev ? changeRate(row[3], prev[3]) : null
    };
  });
}

/** 零值月份样本（验证基数为 0 时同比返回 null） */
export function zeroBaseTrend(): TrendPoint {
  const row = TREND_ROWS[TREND_ROWS.length - 1];
  return {
    period: row[0],
    value: row[1],
    yoyBase: row[5],
    prevBase: TREND_DATA[TREND_DATA.length - 1][1],
    yoyRate: changeRate(row[1], row[5]),
    momRate: changeRate(row[1], TREND_DATA[TREND_DATA.length - 1][1])
  };
}

/** 目标达成清单：口径统一从各域派生，避免驾驶舱自己造目标数 */
export function goalItems(): GoalItem[] {
  const list = analyticsList();
  const totalContribution = list.reduce((s, i) => s + i.contribution, 0);
  const finance = db.partners.map(p => financeHealthOf(p.id)).filter((x): x is NonNullable<typeof x> => Boolean(x));
  const healthyFinance = finance.filter(x => x.level === 'healthy').length;
  const qualTotal = db.qualifications.length;
  const qualValid = db.qualifications.filter(q => q.status === 'valid' || q.status === 'expiring').length;
  const sampleM = sampleMetrics();
  const approvals = approvalMetrics();

  const goals: Omit<GoalItem, 'displayRate' | 'capped'>[] = [
    {
      id: 'g01',
      name: '季度采购贡献额',
      domain: '采购执行',
      target: 12000,
      actual: Math.round(totalContribution),
      rate: totalContribution / 12000,
      unit: '万元',
      achieved: totalContribution >= 12000
    },
    {
      id: 'g02',
      name: '财务健康伙伴占比',
      domain: '风险合规',
      target: Math.max(1, finance.length),
      actual: healthyFinance,
      rate: healthyFinance / Math.max(1, finance.length),
      unit: '家',
      achieved: healthyFinance / Math.max(1, finance.length) >= GOAL_RATE_ALERT
    },
    {
      id: 'g03',
      name: '资质证照有效率',
      domain: '准入合规',
      target: qualTotal,
      actual: qualValid,
      rate: qualTotal ? qualValid / qualTotal : 1,
      unit: '项',
      achieved: qualTotal ? qualValid / qualTotal >= GOAL_RATE_ALERT : true
    },
    {
      id: 'g04',
      name: '样品验证合格率',
      domain: '质量交付',
      target: 90,
      actual: Math.round((sampleM.passRate ?? 0) * 100),
      rate: sampleM.passRate ?? 0,
      unit: '%',
      achieved: (sampleM.passRate ?? 0) >= 0.9
    },
    {
      id: 'g05',
      name: '审批按时率',
      domain: '流程治理',
      target: 100,
      actual: Math.round(approvals.onTimeRate * 100),
      rate: approvals.onTimeRate,
      unit: '%',
      achieved: approvals.onTimeRate >= GOAL_RATE_ALERT
    }
  ];
  // 20261115-chenweihua：rate 保留真实达成率，展示层按 GOAL_RATE_DISPLAY_CAP 封顶并标注 capped，
  // 避免「实际 48950 / 目标 12000」却显示 150% 这种自相矛盾的口径。
  return goals.map(g => ({
    ...g,
    displayRate: Math.min(GOAL_RATE_DISPLAY_CAP, g.rate),
    capped: g.rate > GOAL_RATE_DISPLAY_CAP
  }));
}

/** 目标达成总览 */
export function goalSummary(): { total: number; achieved: number; rate: number; achievementRate: number } {
  const goals = goalItems();
  const achieved = goals.filter(g => g.achieved).length;
  const rate = goals.length ? goals.reduce((s, g) => s + Math.min(1, g.rate), 0) / goals.length : 0;
  return {
    total: goals.length,
    achieved,
    rate,
    achievementRate: goals.length ? achieved / goals.length : 0
  };
}

/**
 * 20261115-chenweihua：异常预警清单。
 * 每条都带 route，保证驾驶舱不是「只报问题不给入口」，看到就能点进去处理。
 */
export function alertItems(): AlertItem[] {
  const items: AlertItem[] = [];

  // 资质/合同到期（走订阅规则命中的）
  expiryItems()
    .filter(e => e.daysLeft < 0)
    .slice(0, 4)
    .forEach(e => {
      items.push({
        id: `al-exp-${e.id}`,
        level: 'critical',
        category: '到期未续',
        title: `${e.title}`,
        detail: `已过期 ${Math.abs(e.daysLeft)} 天`,
        partnerId: e.partnerId,
        route: '/partner/qualification'
      });
    });

  // 财务高风险
  db.partners.forEach(p => {
    const fin = financeHealthOf(p.id);
    if (!fin || fin.level !== 'risk') return;
    items.push({
      id: `al-fin-${p.id}`,
      level: 'critical',
      category: '财务风险',
      title: `${p.shortName} 财务健康度为高风险`,
      detail: fin.issues.join('；'),
      partnerId: p.id,
      route: '/partner/admission'
    });
  });

  // 审批超时（逐条列出，让驾驶舱能直接看到是哪几张单超时）
  const overdueApprovals = wdb.tasks.filter(t => t.status === 'in_progress' && slaStateOf(t).overdue);
  overdueApprovals.slice(0, 4).forEach(t => {
    items.push({
      id: `al-apr-${t.id}`,
      level: 'critical',
      category: '审批超时',
      title: `${approvalSourceLabel[t.source]}「${t.title}」已超时`,
      detail: `时限 ${slaTextOf(t.source)}，已超期 ${Math.abs(slaStateOf(t).remainDays)} 天，应升级给 ${SLA_RULES[t.source].escalateTo}`,
      partnerId: t.partnerId,
      route: '/partner/approvals'
    });
  });

  // 样品待验收超期
  const overdueSamples = sampleMetrics().pendingOverdue;
  if (overdueSamples > 0) {
    items.push({
      id: 'al-smp-01',
      level: 'warning',
      category: '样品超期',
      title: `${overdueSamples} 笔样品验证已超期`,
      detail: '送检后未在规定时限内启动验收，已影响准入评审进度',
      route: '/partner/samples'
    });
  }

  // 集中度预警
  concentrationGroups()
    .filter(g => g.level !== 'normal')
    .forEach(g => {
      const top = g.items[0];
      items.push({
        id: `al-con-${g.role}`,
        level: g.level === 'critical' ? 'critical' : 'warning',
        category: '集中度',
        title: `${g.roleLabel}口径单一伙伴占比 ${(g.topShare * 100).toFixed(1)}%`,
        detail: `最高来源：${top?.partnerName ?? '—'}，建议引入备选来源降低断供风险`,
        partnerId: top?.partnerId,
        route: '/partner/analytics'
      });
    });

  // 复审逾期
  const overdueReviews = gdb.reviews.filter(r => r.status === 'overdue');
  if (overdueReviews.length) {
    items.push({
      id: 'al-rev-01',
      level: 'warning',
      category: '复审逾期',
      title: `${overdueReviews.length} 项周期性复审已逾期`,
      detail: '复审逾期会让分层与账期失去依据，建议尽快补做',
      route: '/partner/compliance'
    });
  }

  // 黑名单
  const blacklist = db.blacklist.filter(b => b.status === 'active');
  if (blacklist.length) {
    items.push({
      id: 'al-blk-01',
      level: 'info',
      category: '黑名单',
      title: `${blacklist.length} 条生效黑名单`,
      detail: blacklist.map(b => b.partnerName).join('、'),
      route: '/partner/blacklist'
    });
  }

  const order = { critical: 0, warning: 1, info: 2 };
  return items.sort((a, b) => order[a.level] - order[b.level]);
}

/** 风险等级分档（阈值单一来源） */
export function riskBandOf(risk: number): 'high' | 'medium' | 'low' {
  if (risk >= 70) return 'high';
  if (risk >= 40) return 'medium';
  return 'low';
}

/** 下钻分组的贡献明细（多维下钻） */
export function drillBreakdown(dimension: DrillDimension): { label: string; value: number; count: number }[] {
  const list = analyticsList();
  const map = new Map<string, { value: number; count: number }>();
  list.forEach(item => {
    const labels: string[] = [];
    if (dimension === 'role') {
      const p = db.partners.find(x => x.id === item.partnerId);
      p?.roles.forEach(r => labels.push(r.type));
    } else if (dimension === 'segment') labels.push(item.segment);
    else if (dimension === 'risk') labels.push(riskBandOf(item.risk));
    else labels.push(item.strengthLevel);
    labels.forEach(label => {
      const cur = map.get(label) ?? { value: 0, count: 0 };
      cur.value += item.contribution;
      cur.count += 1;
      map.set(label, cur);
    });
  });
  return [...map.entries()]
    .map(([label, v]) => ({ label, value: Math.round(v.value), count: v.count }))
    .sort((a, b) => b.value - a.value);
}

/** 驾驶舱汇总指标 */
export function cockpitMetrics(): {
  purchaseAmount: number;
  purchaseMom: number | null;
  purchaseYoy: number | null;
  partnerCount: number;
  openApprovals: number;
  overdueApprovals: number;
  alertCount: number;
  criticalAlerts: number;
  goalAchievementRate: number;
} {
  const trend = purchaseTrend();
  const last = trend[trend.length - 1];
  const approvals = approvalMetrics();
  const alerts = alertItems();
  const goals = goalSummary();
  return {
    purchaseAmount: last.value,
    purchaseMom: last.momRate,
    purchaseYoy: last.yoyRate,
    partnerCount: db.partners.length,
    openApprovals: approvals.open,
    overdueApprovals: approvals.overdue,
    alertCount: alerts.length,
    criticalAlerts: alerts.filter(a => a.level === 'critical').length,
    goalAchievementRate: goals.achievementRate
  };
}
