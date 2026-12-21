// 20261219-chenweihua：资产模块演示数据出口（静态演示数据 + 口径统一的展示映射与指标计算）。
// 依赖：./types、./master、./assets、./bills、./finance、./ops、./inventory、./alerts。
// 被依赖：components/As*、各页面。
// 约束：状态/级别一律经此处的映射转中文再渲染（UI 规范 §9.3）；金额格式化统一走 fmtMoney，避免各页各写一套。

import { computed, reactive } from 'vue';
import { alertRules, alerts, auditLogs } from './alerts';
import { assets, events } from './assets';
import { bills } from './bills';
import { depreciations, periods, valueChanges } from './finance';
import { inventoryPlans, inventoryResults } from './inventory';
import {
  apiKeys,
  complianceDevices,
  inspectionPlans,
  inspectionRecords,
  inventoryTasks,
  openApiLogs,
  purchaseOrders,
  selfTasks,
  verifyLogs,
  vouchers,
  webhooks
} from './f0';
// F1 三赛道演示种子：按赛道拆分子文件，桶文件 ./f1 保持导出名不变。
import {
  budgetItems,
  budgets,
  cables,
  changes,
  ciRelations,
  ips,
  metrics,
  oeeRecords,
  pmPlans,
  ports,
  rackUnits,
  racks,
  slaPolicies,
  slaRecords,
  subnets,
  topoEdges,
  topoNodes
} from './f1';
import { boms, stockIns } from './m2';
import { categories, categoryAttrs, locations, suppliers } from './master';
// DCIM 六域种子：桶文件 ./dcim 保持导出名不变，写操作在演示态改这里的数组。
import {
  alertEvents,
  changeOrders,
  dataPermissions,
  dcimReports,
  discoveryDiffs,
  discoveryTasks,
  dualControls,
  dutyRoster,
  energyMetrics,
  idcCategories,
  idcDevices,
  idcSpaceNodes,
  lifecycleEvents,
  maintContracts,
  monitorPoints,
  outOfBandTasks,
  rackDetails,
  visitorBookings,
  workOrdersExt
} from './dcim';
import {
  faultCodes,
  inspectTasks,
  knowledgeBase,
  maintPlans,
  meterLogs,
  spareParts,
  spareTxns,
  workOrders
} from './ops';
import type { Asset, AssetStatus, BillType, Criticality } from './types';

export const db = reactive({
  categories,
  categoryAttrs,
  locations,
  suppliers,
  assets,
  events,
  bills,
  periods,
  depreciations,
  valueChanges,
  maintPlans,
  workOrders,
  spareParts,
  spareTxns,
  stockIns,
  boms,
  faultCodes,
  knowledgeBase,
  inspectTasks,
  meterLogs,
  inventoryPlans,
  inventoryResults,
  alertRules,
  alerts,
  auditLogs,
  apiKeys,
  webhooks,
  openApiLogs,
  vouchers,
  selfTasks,
  inspectionPlans,
  inspectionRecords,
  complianceDevices,
  verifyLogs,
  purchaseOrders,
  inventoryTasks,
  // F1 三赛道：演示态读这些种子，后台态由各页 loadAll 覆盖为空态/接口数据。
  racks,
  rackUnits,
  subnets,
  ips,
  ports,
  cables,
  topoNodes,
  topoEdges,
  oeeRecords,
  metrics,
  pmPlans,
  budgets,
  budgetItems,
  slaPolicies,
  slaRecords,
  ciRelations,
  changes,
  // DCIM 六域：演示态读这些种子，后台态由容器页 loadAll 覆盖。
  idcCategories,
  idcSpaceNodes,
  idcDevices,
  lifecycleEvents,
  maintContracts,
  rackDetails,
  monitorPoints,
  alertEvents,
  energyMetrics,
  changeOrders,
  workOrdersExt,
  outOfBandTasks,
  dutyRoster,
  dataPermissions,
  dualControls,
  visitorBookings,
  discoveryTasks,
  discoveryDiffs,
  dcimReports
});

/* ------------------------------ 展示映射 ------------------------------ */

export const assetStatusLabel: Record<AssetStatus, string> = {
  IDLE: '闲置',
  INUSE: '在用',
  BORROWED: '借出',
  MAINT: '维修中',
  SUSPEND: '停用',
  SCRAPPED: '已报废',
  DISPOSED: '已处置',
  LOST: '盘亏'
};

/** 状态语义色：只用于徽章分类，不承担强调（UI 规范 §9.4） */
export const assetStatusTone: Record<AssetStatus, 'default' | 'info' | 'success' | 'warning' | 'error'> = {
  IDLE: 'info',
  INUSE: 'success',
  BORROWED: 'warning',
  MAINT: 'error',
  SUSPEND: 'default',
  SCRAPPED: 'default',
  DISPOSED: 'default',
  LOST: 'error'
};

export const criticalityLabel: Record<Criticality, string> = { A: 'A 关键', B: 'B 重要', C: 'C 一般' };
export const criticalityTone: Record<Criticality, 'error' | 'warning' | 'default'> = {
  A: 'error',
  B: 'warning',
  C: 'default'
};

export const depMethodLabel: Record<string, string> = {
  STRAIGHT: '平均年限法',
  DOUBLE_DECLINING: '双倍余额递减法',
  SUM_OF_YEARS: '年数总和法',
  UNITS: '工作量法'
};

export const billTypeLabel: Record<BillType, string> = {
  IN: '入库建卡',
  RECV: '领用',
  RET: '退库',
  BORROW: '借用',
  RETURN: '归还',
  TRANSFER: '调拨',
  CHANGE: '信息变更',
  SCRAP: '报废',
  DISPOSE: '处置',
  SURPLUS: '盘盈补录',
  LOSS: '盘亏认定'
};

export const approveTone: Record<string, 'default' | 'info' | 'success' | 'warning' | 'error'> = {
  草稿: 'default',
  审批中: 'info',
  已通过: 'success',
  已驳回: 'error',
  已撤回: 'warning'
};

export const effectTone: Record<string, 'default' | 'info' | 'success' | 'warning' | 'error'> = {
  未生效: 'warning',
  已生效: 'success',
  部分生效: 'info',
  已作废: 'default'
};

export const woStatusTone: Record<string, 'default' | 'info' | 'success' | 'warning' | 'error'> = {
  已报修: 'warning',
  已受理: 'info',
  已派工: 'info',
  处理中: 'info',
  已暂停: 'default',
  待验收: 'warning',
  已关闭: 'success',
  已取消: 'default'
};

export const severityTone: Record<string, 'default' | 'info' | 'warning' | 'error'> = {
  提示: 'info',
  警告: 'warning',
  紧急: 'error',
  严重: 'error'
};

export const inventoryResultTone: Record<string, 'default' | 'success' | 'warning' | 'error'> = {
  账实相符: 'success',
  盘亏: 'error',
  盘盈: 'warning',
  位置不符: 'warning',
  状态不符: 'warning',
  责任人不符: 'warning',
  损毁: 'error'
};

/* ------------------------------ 格式化 ------------------------------ */

/** 金额千分位，保留 2 位；空值显示 — */
export function fmtMoney(v: number | null | undefined): string {
  if (v === null || v === undefined) return '—';
  return v.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** 万元口径，用于 KPI 与图表轴 */
export function fmtWan(v: number): string {
  return `${(v / 10000).toFixed(1)} 万`;
}

/** 百分比，保留 1 位 */
export function fmtPct(v: number): string {
  return `${v.toFixed(1)}%`;
}

/* ------------------------------ 查询辅助 ------------------------------ */

export function assetByNo(no: string): Asset | undefined {
  return db.assets.find(a => a.assetNo === no);
}

export function categoryName(id: string): string {
  return db.categories.find(c => c.id === id)?.name ?? id;
}

export function locationName(id: string): string {
  return db.locations.find(l => l.id === id)?.name ?? id;
}

export function eventsOfAsset(assetId: string) {
  return db.events.filter(e => e.assetId === assetId).sort((a, b) => (a.time < b.time ? 1 : -1));
}

export function billsOfAsset(assetNo: string) {
  return db.bills.filter(b => b.items.some(i => i.assetNo === assetNo));
}

export function depreciationsOfAsset(assetNo: string) {
  return db.depreciations.filter(d => d.assetNo === assetNo);
}

export function workOrdersOfAsset(assetNo: string) {
  return db.workOrders.filter(w => w.assetNo === assetNo);
}

export function inventoryOfAsset(assetNo: string) {
  return db.inventoryResults.filter(r => r.assetNo === assetNo);
}

/** 终态资产：不可参与任何业务操作（02 册 R-ST-003） */
export function isFinalStatus(status: AssetStatus): boolean {
  return status === 'SCRAPPED' || status === 'DISPOSED' || status === 'LOST';
}

/* ------------------------------ 指标计算（口径见 07 册） ------------------------------ */

const fixedAssets = computed(() => db.assets.filter(a => a.isFixedAsset));
const activeAssets = computed(() => db.assets.filter(a => !isFinalStatus(a.status)));

export const kpi = {
  /** 资产规模 */
  assetTotal: computed(() => db.assets.length),
  fixedAssetCount: computed(() => fixedAssets.value.length),
  originalValue: computed(() => fixedAssets.value.reduce((s, a) => s + a.originalValue, 0)),
  netValue: computed(() => fixedAssets.value.reduce((s, a) => s + a.netValue, 0)),
  accumulatedDep: computed(() => fixedAssets.value.reduce((s, a) => s + a.accumulatedDepreciation, 0)),

  /** 状态分布 */
  inUseCount: computed(() => db.assets.filter(a => a.status === 'INUSE').length),
  idleCount: computed(() => db.assets.filter(a => a.useStatus === '闲置' && !isFinalStatus(a.status)).length),
  borrowedCount: computed(() => db.assets.filter(a => a.status === 'BORROWED').length),
  maintCount: computed(() => db.assets.filter(a => a.status === 'MAINT').length),
  finalCount: computed(() => db.assets.filter(a => isFinalStatus(a.status)).length),

  /** 闲置率（数量口径）= 闲置 / 非终态 */
  idleRate: computed(() => {
    const base = activeAssets.value.length;
    return base ? (db.assets.filter(a => a.useStatus === '闲置' && !isFinalStatus(a.status)).length / base) * 100 : 0;
  }),
  /** 闲置率（价值口径） */
  idleValueRate: computed(() => {
    const base = activeAssets.value.reduce((s, a) => s + a.originalValue, 0);
    const idle = activeAssets.value.filter(a => a.useStatus === '闲置').reduce((s, a) => s + a.originalValue, 0);
    return base ? (idle / base) * 100 : 0;
  }),
  /** 长期闲置（>90 天） */
  longIdleCount: computed(() => db.assets.filter(a => a.useStatus === '闲置' && a.idleDays > 90).length),

  /** 财务 */
  currentPeriod: computed(() => db.periods.find(p => p.status === '进行中')?.period ?? '—'),
  currentPeriodDep: computed(() => db.periods.find(p => p.status === '进行中')?.depAmount ?? 0),
  unconfirmedCount: computed(() => db.assets.filter(a => !a.valueConfirmed).length),
  unconfirmedValue: computed(() => db.assets.filter(a => !a.valueConfirmed).length),
  fullDepCount: computed(() => db.assets.filter(a => a.isDepreciatedFull).length),
  netValueRate: computed(() => {
    const ov = fixedAssets.value.reduce((s, a) => s + a.originalValue, 0);
    const nv = fixedAssets.value.reduce((s, a) => s + a.netValue, 0);
    return ov ? (nv / ov) * 100 : 0;
  }),

  /** 单据 */
  billInflight: computed(
    () =>
      db.bills.filter(
        b => b.approveStatus === '审批中' || (b.approveStatus === '已通过' && b.effectStatus === '未生效')
      ).length
  ),
  billOverdue: computed(
    () =>
      db.bills.filter(
        b =>
          b.expectedDate && b.expectedDate < '2026-12-19' && b.effectStatus === '未生效' && b.approveStatus !== '已驳回'
      ).length
  ),
  billRejected: computed(() => db.bills.filter(b => b.approveStatus === '已驳回').length),

  /** 运维 */
  woOpen: computed(() => db.workOrders.filter(w => w.status !== '已关闭' && w.status !== '已取消').length),
  woOverdue: computed(
    () =>
      db.workOrders.filter(
        w => w.repairDeadline && w.repairDeadline < '2026-12-19 00:00' && w.status !== '已关闭' && w.status !== '已取消'
      ).length
  ),
  woTotalCost: computed(() => db.workOrders.reduce((s, w) => s + w.laborCost + w.spareCost + w.outsourceCost, 0)),
  repairCostTotal: computed(() => db.assets.reduce((s, a) => s + a.repairCost, 0)),
  downtimeTotal: computed(() => db.assets.reduce((s, a) => s + a.downtimeHours, 0)),
  /** MTBF = 运行时间 / 故障次数（故障次数只计 CM 工单，04 册 R-OP-072） */
  mtbf: computed(() => {
    const cm = db.workOrders.filter(w => w.type === 'CM').length;
    const downtime = db.assets.reduce((s, a) => s + a.downtimeHours, 0);
    const runHours = 12 * 30 * 24 * db.assets.length - downtime;
    return cm ? runHours / cm : 0;
  }),
  /** MTTR = 总修复时间 / 故障次数（按已完工 CM 工单的实际修复时长） */
  mttr: computed(() => {
    const done = db.workOrders.filter(w => w.type === 'CM' && w.finishTime && w.startTime);
    if (!done.length) return 0;
    const hours = done.reduce((s, w) => s + (w.downtimeHours ?? 0), 0);
    return hours / done.length;
  }),

  /** 备件 */
  spareBelowRop: computed(() => db.spareParts.filter(p => p.onHand - p.reserved < p.reorderPoint).length),
  spareStockout: computed(() => db.spareParts.filter(p => p.onHand - p.reserved <= 0).length),
  spareObsolete: computed(() => db.spareParts.filter(p => p.noTxnDays > 180).length),
  spareValue: computed(() => db.spareParts.reduce((s, p) => s + p.onHand * p.price, 0)),

  /** 盘点 */
  invRunning: computed(() => db.inventoryPlans.filter(p => p.status === '进行中').length),
  invDiffPending: computed(() => db.inventoryResults.filter(r => r.handleStatus === '待处理').length),
  /** 账实一致率 = 账实相符 / 基线数（05 册） */
  matchRate: computed(() => {
    const done = db.inventoryPlans.filter(p => p.checkedCount > 0);
    const base = done.reduce((s, p) => s + p.baselineCount, 0);
    const match = done.reduce((s, p) => s + p.matchCount, 0);
    return base ? (match / base) * 100 : 0;
  }),
  diffRate: computed(() => {
    const done = db.inventoryPlans.filter(p => p.checkedCount > 0);
    const base = done.reduce((s, p) => s + p.baselineCount, 0);
    const diff = done.reduce((s, p) => s + p.diffCount, 0);
    return base ? (diff / base) * 100 : 0;
  }),

  /** 预警 */
  alertPending: computed(() => db.alerts.filter(a => a.status === '待处理').length),
  alertCritical: computed(
    () => db.alerts.filter(a => a.status === '待处理' && (a.severity === '严重' || a.severity === '紧急')).length
  ),
  alertEscalated: computed(() => db.alerts.filter(a => a.status === '已升级').length)
};

/** 资产状态分布（图表用） */
export const statusDistribution = computed(() =>
  (Object.keys(assetStatusLabel) as AssetStatus[]).map(status => ({
    status,
    label: assetStatusLabel[status],
    count: db.assets.filter(a => a.status === status).length
  }))
);

/** 分类分布（按原值，万元） */
export const categoryDistribution = computed(() => {
  const map = new Map<string, { name: string; value: number; count: number }>();
  db.assets.forEach(a => {
    const top = db.categories.find(c => c.id === a.categoryId)?.parentId ?? a.categoryId;
    const name = categoryName(top);
    const cur = map.get(top) ?? { name, value: 0, count: 0 };
    cur.value += a.originalValue / 10000;
    cur.count += 1;
    map.set(top, cur);
  });
  return [...map.values()].sort((x, y) => y.value - x.value);
});

/** 组织分布（按原值，万元） */
export const deptDistribution = computed(() => {
  const map = new Map<string, { name: string; value: number; count: number }>();
  db.assets.forEach(a => {
    const cur = map.get(a.dept) ?? { name: a.dept, value: 0, count: 0 };
    cur.value += a.originalValue / 10000;
    cur.count += 1;
    map.set(a.dept, cur);
  });
  return [...map.values()].sort((x, y) => y.value - x.value);
});

/** 折旧趋势（近 6 期，万元） */
export const depTrend = computed(() =>
  db.periods.filter(p => p.depAmount).map(p => ({ period: p.period, value: (p.depAmount ?? 0) / 10000 }))
);

/** 维修成本 TOP（按资产） */
export const repairTop = computed(() =>
  db.assets
    .filter(a => a.repairCost > 0)
    .map(a => ({
      assetNo: a.assetNo,
      name: a.name,
      cost: a.repairCost,
      count: a.repairCount,
      ratio: a.originalValue ? (a.repairCost / a.originalValue) * 100 : 0
    }))
    .sort((x, y) => y.cost - x.cost)
    .slice(0, 6)
);
