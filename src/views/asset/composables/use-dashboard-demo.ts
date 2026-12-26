/**
 * 资产工作台演示态聚合：演示开关打开时，用本地静态种子按后端 /asset/dashboard/summary 同口径汇总。
 * 依赖：../demo（db、isFinalStatus）、@/types/api/asset-dashboard。
 * 被依赖：dashboard.vue。
 * 约束：只读演示种子，不调用后台接口；字段形状与 AssetDashboardSummary 完全一致，页面无需分支渲染。
 */
import type { AssetDashboardSummary } from '@/types/api/asset-dashboard';
import { db, isFinalStatus } from '../demo';
import type { Asset } from '../demo/types';

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function nowText(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/** 取资产所属一级分类（沿 parentId 向上，防环） */
function topCategoryId(categoryId: string): string {
  let cur = db.categories.find(c => c.id === categoryId);
  const seen = new Set<string>();
  while (cur && cur.parentId && cur.parentId !== '0' && !seen.has(cur.id)) {
    seen.add(cur.id);
    const parentId: string = cur.parentId;
    let parent: (typeof db.categories)[number] | undefined;
    for (const c of db.categories) {
      if (c.id === parentId) {
        parent = c;
        break;
      }
    }
    if (!parent) break;
    cur = parent;
  }
  return cur?.id ?? categoryId;
}

export function buildDemoDashboardSummary(): AssetDashboardSummary {
  const assets = db.assets;
  // 事件流水的 assetId 存的是卡片 id（A00xx），历史数据也可能直接写 assetNo；两种引用都映射到资产编号，保证动态展示与下钻一致
  const assetByRef = new Map<string, Asset>();
  assets.forEach(a => {
    assetByRef.set(a.id, a);
    assetByRef.set(a.assetNo, a);
  });
  const active = assets.filter(a => !isFinalStatus(a.status));
  const fixed = assets.filter(a => a.isFixedAsset);
  const finalCount = assets.filter(a => isFinalStatus(a.status)).length;
  const idleAssets = active.filter(a => a.useStatus === '闲置');
  const originalValue = fixed.reduce((s, a) => s + a.originalValue, 0);
  const netValue = fixed.reduce((s, a) => s + a.netValue, 0);
  const activeValue = active.reduce((s, a) => s + a.originalValue, 0);
  const idleValue = idleAssets.reduce((s, a) => s + a.originalValue, 0);

  const statusMap = new Map<string, number>();
  assets.forEach(a => statusMap.set(a.status, (statusMap.get(a.status) || 0) + 1));

  const catMap = new Map<
    string,
    { categoryId: string; categoryName: string; assetCount: number; originalValue: number }
  >();
  assets.forEach(a => {
    const top = topCategoryId(a.categoryId);
    const name = db.categories.find(c => c.id === top)?.name ?? a.categoryPath;
    const cur = catMap.get(top) ?? { categoryId: top, categoryName: name, assetCount: 0, originalValue: 0 };
    cur.assetCount += 1;
    cur.originalValue += a.originalValue;
    catMap.set(top, cur);
  });

  const depreciationTrend = db.periods
    .filter(p => p.depAmount !== undefined && p.depAmount !== null)
    .map(p => ({ period: p.period, amount: p.depAmount ?? null }))
    .sort((a, b) => a.period.localeCompare(b.period));

  const repairTop = assets
    .filter(a => a.repairCost > 0)
    .sort((a, b) => b.repairCost - a.repairCost)
    .slice(0, 6)
    .map(a => ({
      assetNo: a.assetNo,
      assetName: a.name,
      repairCost: a.repairCost,
      repairCount: a.repairCount,
      downtimeHours: a.downtimeHours,
      originalValue: a.originalValue
    }));

  const inflightBills = db.bills.filter(
    b => b.approveStatus === '审批中' || (b.approveStatus === '已通过' && b.effectStatus === '未生效')
  );
  const billTodos = [...inflightBills]
    .sort((a, b) => b.applyTime.localeCompare(a.applyTime))
    .map(b => ({
      billNo: b.billNo,
      billType: b.type,
      title: b.title,
      applicantName: b.applicant,
      applyTime: b.applyTime,
      expectedDate: b.expectedDate ?? null,
      approveStatus: b.approveStatus === '审批中' ? 'APPROVING' : 'APPROVED'
    }));

  const spareShortages = db.spareParts
    .filter(p => p.onHand - p.reserved < p.safetyStock)
    .map(p => ({
      partCode: p.code,
      partName: p.name,
      onHand: p.onHand,
      reserved: p.reserved,
      safetyStock: p.safetyStock
    }));

  const recentEvents = [...db.events]
    .sort((a, b) => b.time.localeCompare(a.time))
    .slice(0, 6)
    .map(e => ({
      assetNo: assetByRef.get(e.assetId)?.assetNo ?? e.assetId,
      eventType: e.type,
      eventTime: e.time,
      operatorName: e.operator ?? null
    }));

  return {
    asOf: nowText(),
    kpi: {
      assetTotal: assets.length,
      fixedAssetCount: fixed.length,
      finalCount,
      activeCount: active.length,
      idleCount: idleAssets.length,
      longIdleCount: idleAssets.filter(a => a.idleDays > 90).length,
      originalValue,
      netValue,
      accumulatedDepreciation: fixed.reduce((s, a) => s + a.accumulatedDepreciation, 0),
      netValueRate: originalValue ? (netValue / originalValue) * 100 : null,
      idleRate: active.length ? (idleAssets.length / active.length) * 100 : 0,
      idleValueRate: activeValue ? (idleValue / activeValue) * 100 : null
    },
    statusDistribution: [...statusMap.entries()].map(([status, count]) => ({ status, count })),
    categoryValues: [...catMap.values()].sort((a, b) => b.originalValue - a.originalValue).slice(0, 6),
    depreciationTrend,
    repairTop,
    billInflightCount: inflightBills.length,
    billTodos,
    spareShortageCount: spareShortages.length,
    spareShortages,
    inventory: {
      doingTasks: db.inventoryPlans.filter(p => p.status === '进行中').length,
      pendingTasks: db.inventoryPlans.filter(p => p.status === '已发布').length,
      diffTotal: db.inventoryResults.filter(r => r.result !== '账实相符').length
    },
    recentEvents
  };
}
