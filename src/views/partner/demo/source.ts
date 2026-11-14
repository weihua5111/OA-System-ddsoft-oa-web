// 20261113-chenweihua：伙伴模块数据源桥接（决策 D4）。开关开启=静态种子；关闭=后台 /partner/* 接口。
// 依赖：demo/store(db)、demo/business(bdb)、demo/data(种子)、demo/mode、service/api/partner。被依赖：partner-shell、PvCrud/PvEntity、store(写路由)。
// 约束：关闭后不静默回退假数据；数组引用→资源映射使各页读写自动切换来源；datasets 懒加载以解除 store↔source 循环依赖。
import { partnerCreate, partnerList, partnerRemove, partnerUpdate } from '@/service/api/partner';
import { db, pushToast } from './store';
import { bdb } from './business';
import { gdb, resetGovernance } from './governance';
import { idb, resetIncentive } from './incentive';
import * as seed from './data';
import { backendReady, demoMode } from './mode';

const clone = (v: any) => JSON.parse(JSON.stringify(v));
const businessSeed = clone(bdb);

let datasetsCache: [any, string, string][] | null = null;
function getDatasets(): [any, string, string][] {
  if (!datasetsCache) {
    datasetsCache = [
      [db, 'partners', 'info'],
      [db, 'contacts', 'contact'],
      [db, 'qualifications', 'qualification'],
      [db, 'admissions', 'admission'],
      [db, 'blacklist', 'blacklist'],
      [db, 'invitations', 'invitation'],
      [db, 'follows', 'follow'],
      [db, 'changelog', 'changelog'],
      [db, 'contracts', 'contractRel'],
      [db, 'relations', 'relation'],
      [db, 'categories', 'category'],
      [db, 'tags', 'tag'],
      [bdb, 'rfqs', 'rfq'],
      [bdb, 'priceAgreements', 'priceAgreement'],
      [bdb, 'purchaseOrders', 'purchaseOrder'],
      [bdb, 'deliveries', 'delivery'],
      [bdb, 'qualityChecks', 'qualityCheck'],
      [bdb, 'reconciliations', 'reconciliation'],
      [bdb, 'invoices', 'invoice'],
      [bdb, 'payments', 'payment'],
      [bdb, 'performance', 'performance'],
      [bdb, 'authorizations', 'authorization'],
      [bdb, 'channelTree', 'channelTree'],
      [bdb, 'targets', 'target'],
      [bdb, 'credits', 'credit'],
      [bdb, 'pricePolicies', 'pricePolicy'],
      [bdb, 'rebatePolicies', 'rebatePolicy'],
      [bdb, 'rebateSettlements', 'rebateSettlement'],
      [bdb, 'sellOrders', 'sellOrder'],
      [bdb, 'stockReports', 'stockReport'],
      [bdb, 'violations', 'violation'],
      [bdb, 'mdf', 'mdf'],
      [bdb, 'certifications', 'certification'],
      [bdb, 'dealRegs', 'dealReg'],
      [bdb, 'commissions', 'commission'],
      [bdb, 'tickets', 'ticket'],
      [bdb, 'trainings', 'training'],
      [bdb, 'requisitions', 'requisition'],
      [bdb, 'returns', 'returnOrder'],
      [bdb, 'sellOut', 'sellOut'],
      [bdb, 'stores', 'store'],
      [bdb, 'jointOpps', 'jointOpp'],
      // 20261114-chenweihua：治理域（分层 / 复审 / KYB / 敏感变更 / 参与度 / QBR）
      [gdb, 'tiers', 'partnerTier'],
      [gdb, 'reviews', 'reviewPlan'],
      [gdb, 'kyb', 'kybCheck'],
      [gdb, 'sensitive', 'sensitiveChange'],
      [gdb, 'engagement', 'engagementMetric'],
      [gdb, 'qbrs', 'qbrReview'],
      // 20261114-chenweihua：激励域（政策 / 交易 / 计提 / 价格保护 / 库存 / POS / 活动 / 报备）
      [idb, 'policies', 'incentivePolicy'],
      [idb, 'txns', 'incentiveTxn'],
      [idb, 'accruals', 'incentiveAccrual'],
      [idb, 'protections', 'priceProtection'],
      [idb, 'stocks', 'stockSnapshot'],
      [idb, 'posImports', 'posImport'],
      [idb, 'campaigns', 'marketingCampaign'],
      [idb, 'deals', 'offPortalDeal']
    ];
  }
  return datasetsCache;
}
/**
 * 数据集 → 后台资源名解析。
 * 20261114-chenweihua：改为每次实时比对，而不是用数组引用做 Map key 缓存——
 * 数组被整体替换（重置 / 后台回填）后旧缓存会让映射失效，写操作会静默退化为本地假数据。
 */
export function resourceOf(rows: any[]): string | undefined {
  const hit = getDatasets().find(([obj, key]) => obj[key] === rows);
  return hit ? hit[2] : undefined;
}

/** 按后台资源名回填单个数据集，供写操作后刷新本地视图 */
export async function reloadDataset(resource: string): Promise<void> {
  const hit = getDatasets().find(([, , res]) => res === resource);
  if (!hit) return;
  const [obj, key] = hit;
  try {
    obj[key] = await partnerList(resource);
  } catch {
    // 回填失败保留本地现有数据，由调用方后续重试，避免清空造成误判
  }
}

/**
 * 后台写操作统一入口。
 * 返回 true 表示「已由后台处理或已被拦截」，调用方不得再改本地状态；
 * 返回 false 表示演示态，调用方自行乐观更新本地数据。
 * 20261114-chenweihua：资源映射缺失时直接报错并阻断，绝不静默继续改本地假数据。
 */
export async function backendWrite(rows: any[], op: 'create' | 'update' | 'remove', payload?: any): Promise<boolean> {
  if (demoMode.value) return false;
  const res = resourceOf(rows);
  if (!res) {
    pushToast('error', '后台资源映射缺失，本次操作已阻止');
    return true;
  }
  try {
    if (op === 'create') await partnerCreate(res, payload);
    else if (op === 'update') await partnerUpdate(res, payload);
    else await partnerRemove(res, payload?.ids ?? []);
    await reloadDataset(res);
    pushToast('success', '已同步到后台');
  } catch {
    pushToast('error', '后台操作失败，本次操作未生效');
  }
  return true;
}

const dbSeed: Record<string, any> = {
  partners: seed.partners,
  contacts: seed.contacts,
  qualifications: seed.qualifications,
  admissions: seed.admissions,
  blacklist: seed.blacklist,
  invitations: seed.invitations,
  follows: seed.follows,
  changelog: seed.changelog,
  contracts: seed.contracts,
  relations: seed.relations,
  categories: seed.categories,
  tags: seed.tags
};

let reloadSeq = 0;
let loadedMode: boolean | null = null;
export async function reloadPartnerData(): Promise<void> {
  const seq = reloadSeq + 1;
  reloadSeq = seq;
  loadedMode = demoMode.value;
  if (demoMode.value) {
    Object.keys(dbSeed).forEach(k => {
      (db as any)[k] = clone(dbSeed[k]);
    });
    Object.assign(bdb, clone(businessSeed));
    resetGovernance();
    resetIncentive();
    backendReady.value = false;
    return;
  }
  try {
    await partnerList('info');
  } catch {
    if (seq !== reloadSeq) return;
    getDatasets().forEach(([obj, key]) => {
      obj[key] = [];
    });
    backendReady.value = false;
    return;
  }
  // 20261114-chenweihua：并行回填各数据集，避免 await 写在循环里（eslint no-await-in-loop）
  const results = await Promise.all(
    getDatasets().map(async ([obj, key, res]) => {
      try {
        obj[key] = await partnerList(res);
        return true;
      } catch {
        obj[key] = [];
        return false;
      }
    })
  );
  if (seq !== reloadSeq) return;
  backendReady.value = results.every(Boolean);
}
export async function ensurePartnerData(): Promise<void> {
  if (loadedMode === demoMode.value) return;
  await reloadPartnerData();
}
