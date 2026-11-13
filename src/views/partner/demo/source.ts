// 20261113-chenweihua：伙伴模块数据源桥接（决策 D4）。开关开启=静态种子；关闭=后台 /partner/* 接口。
// 依赖：demo/store(db)、demo/business(bdb)、demo/data(种子)、demo/mode、service/api/partner。被依赖：partner-shell、PvCrud/PvEntity、store(写路由)。
// 约束：关闭后不静默回退假数据；数组引用→资源映射使各页读写自动切换来源；datasets 懒加载以解除 store↔source 循环依赖。
import { partnerList } from '@/service/api/partner';
import { db } from './store';
import { bdb } from './business';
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
      [bdb, 'jointOpps', 'jointOpp']
    ];
  }
  return datasetsCache;
}
const resourceByArray = new Map<any[], string>();
export function resourceOf(rows: any[]): string | undefined {
  if (!resourceByArray.size) getDatasets().forEach(([obj, key, res]) => resourceByArray.set(obj[key], res));
  return resourceByArray.get(rows);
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
  const seq = ++reloadSeq;
  loadedMode = demoMode.value;
  if (demoMode.value) {
    Object.keys(dbSeed).forEach(k => {
      (db as any)[k] = clone(dbSeed[k]);
    });
    Object.assign(bdb, clone(businessSeed));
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
  let ok = true;
  for (const [obj, key, res] of getDatasets()) {
    try {
      obj[key] = await partnerList(res);
    } catch {
      obj[key] = [];
      ok = false;
    }
    if (seq !== reloadSeq) return;
  }
  backendReady.value = ok;
}
export async function ensurePartnerData(): Promise<void> {
  if (loadedMode === demoMode.value) return;
  await reloadPartnerData();
}
