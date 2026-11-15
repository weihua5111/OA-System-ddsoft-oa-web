// 20261113-chenweihua：伙伴模块数据源桥接（决策 D4）。开关开启=静态种子；关闭=后台 /partner/* 接口。
// 依赖：demo/store(db)、demo/business(bdb)、demo/data(种子)、demo/mode、service/api/partner。被依赖：partner-shell、PvCrud/PvEntity、store(写路由)。
// 约束：关闭后不静默回退假数据；数组引用→资源映射使各页读写自动切换来源；datasets 懒加载以解除 store↔source 循环依赖。
import { partnerCreate, partnerList, partnerRemove, partnerUpdate } from '@/service/api/partner';
import { db, pushToast } from './store';
import { bdb } from './business';
import { gdb, resetGovernance } from './governance';
import { idb, resetIncentive } from './incentive';
// 20261115-mavis：采购域（procurement/identity）暂无后台接口，只随演示开关播种与清空；
// 关闭演示模式时按「不静默回退假数据」的口径清空，避免采购页继续显示静态种子。
import { pdb, resetProcurement } from './procurement';
import { idb as pqIdb, resetIdentity } from './identity';
// 20261115-mavis：专项域（寻源/履约/结算/渠道/授权/价盘/配额/门户/培训/服务/稽核/退出/
// 通知/集成/审批/变更/商机/绩效/样品/分析/财务）同样暂无后台接口，随演示开关播种与清空。
import { anb } from './analytics';
import { adb as auditDb } from './audit';
import { adb as authDb } from './authorization';
import { cdb as changeDb } from './change';
import { cdb as channelDb } from './channel';
import { fdb as financeDb } from './finance';
import { fdb as fulfillmentDb } from './fulfillment';
import { xdb } from './exit';
import { idb as integrationDb } from './integration';
import { odb } from './opportunity';
import { ndb } from './notify';
import { pdb as performanceDb } from './performance';
import { ptdb } from './portal';
import { pdb as pricebookDb } from './pricebook';
import { qdb } from './quota';
import { sdb as sampleDb } from './sample';
import { svdb } from './service';
import { sdb as settlementDb } from './settlement';
import { sdb as sourcingDb } from './sourcing';
import { trdb } from './training';
import { wdb } from './workflow';
import { adb as scoreDb } from './admission-score';
import * as seed from './data';
import { backendReady, demoMode } from './mode';

const clone = (v: any) => JSON.parse(JSON.stringify(v));
const businessSeed = clone(bdb);

/** 采购域的集合字段（清空后台态用；新增集合时同步补这里） */
const PROCUREMENT_COLLECTIONS: (keyof typeof pdb)[] = [
  'projects',
  'lots',
  'notices',
  'registrations',
  'deposits',
  'bids',
  'openings',
  'evaluations',
  'awards',
  'suppliers',
  'experts',
  'audits'
];

/** 身份域的集合字段（清空后台态用） */
const IDENTITY_COLLECTIONS: (keyof typeof pqIdb)[] = [
  'accounts',
  'identities',
  'parties',
  'requests',
  'invites',
  'todos'
];

/**
 * 清空采购域与身份域的静态种子。
 * 这两块还没有后台资源，后台态下没有真实数据可回填 ⇒ 一律清空，
 * 让页面走「暂无数据」而不是继续显示演示种子。
 */
function clearProcurementDomain(): void {
  PROCUREMENT_COLLECTIONS.forEach(key => {
    (pdb as any)[key] = [];
  });
  IDENTITY_COLLECTIONS.forEach(key => {
    (pqIdb as any)[key] = [];
  });
}

/**
 * 20261115-mavis：专项域 store 清单（审计 F1 修复）。
 * 这些域没有后台资源，后台态下必须清空静态种子，与采购域同口径；
 * 演示态切回时用种子快照整体恢复（含无 reset 函数的 audit/change/exit/sample/training）。
 *
 * 必须惰性取清单，不能在模块顶层捕获引用：专项模块都反向导入本文件（写守卫），
 * 构成循环依赖——若某个 store 模块是触发本文件求值的入口（如测试先 import notify），
 * 顶层执行时它自己的模块体还没跑，导出绑定仍是 undefined，快照会永久捕获到空引用，
 * 恢复时 Object.assign(undefined) 直接抛错（vitest source-guards 用例实测复现）。
 * 运行时调用点所有模块必然已求值完毕，惰性取值彻底消除入口顺序依赖。
 */
function getSpecializedStores(): Record<string, any>[] {
  return [
    anb,
    auditDb,
    authDb,
    changeDb,
    channelDb,
    financeDb,
    fulfillmentDb,
    xdb,
    integrationDb,
    odb,
    ndb,
    performanceDb,
    ptdb,
    pricebookDb,
    qdb,
    sampleDb,
    svdb,
    settlementDb,
    sourcingDb,
    trdb,
    wdb,
    scoreDb
  ];
}
let specializedSeed: Record<string, any>[] | null = null;
/** 首次 reload 时采集快照（此时尚无用户写入，等价于各模块初始化种子） */
function ensureSpecializedSeed(): void {
  if (!specializedSeed) specializedSeed = clone(getSpecializedStores());
}

/** 后台态清空专项域：数组集合一律置空；门户当前伙伴指针复位，避免指向不存在的种子伙伴 */
function clearSpecializedDomains(): void {
  getSpecializedStores().forEach(store => {
    Object.keys(store).forEach(key => {
      if (Array.isArray(store[key])) store[key] = [];
    });
  });
  ptdb.partnerId = '';
}

/** 演示态恢复专项域种子（快照覆盖全部 22 个 store，与各模块 reset 函数等价且覆盖更全） */
function restoreSpecializedDomains(): void {
  ensureSpecializedSeed();
  const seeds = clone(specializedSeed);
  getSpecializedStores().forEach((store, i) => {
    Object.assign(store, seeds[i]);
  });
}

/**
 * 20261115-mavis：专项域写守卫（审计 F2 修复）。
 * 专项接口尚未接入后台（契约见 docs/partner-backend-contract），后台态下的写操作
 * 一律拦截并明示原因，绝不静默改本地假数据再弹成功提示。
 */
export const SPECIALIZED_BLOCK_MSG = '该专项接口尚未接入后台，本次操作已阻止';
/** 纯判断（不弹提示）：供 {ok,message} 型写函数使用，提示由页面层按约定弹出 */
export function specializedWriteBlocked(): boolean {
  return !demoMode.value;
}
/** 判断 + 提示：供 void/boolean 型写函数使用（数据层自带 toast 是各专项模块的既有约定） */
export function blockSpecializedWrite(): boolean {
  if (demoMode.value) return false;
  pushToast('warning', SPECIALIZED_BLOCK_MSG);
  return true;
}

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
    // 20261115-mavis：失败提示由全局请求层原样弹出后端 msg（审计 F7），此处不再叠加通用文案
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
  // 20261115-mavis：首次 reload 时采集专项域种子快照（惰性，规避循环依赖的入口顺序问题）
  ensureSpecializedSeed();
  if (demoMode.value) {
    Object.keys(dbSeed).forEach(k => {
      (db as any)[k] = clone(dbSeed[k]);
    });
    Object.assign(bdb, clone(businessSeed));
    resetGovernance();
    resetIncentive();
    // 20261115-mavis：采购域与身份域同步重播种子（这两块暂无后台资源）
    resetProcurement();
    resetIdentity();
    // 20261115-mavis：专项域同步恢复种子（审计 F1：后台态清空后切回演示不能留空壳）
    restoreSpecializedDomains();
    backendReady.value = false;
    return;
  }
  let infoRows: any[];
  try {
    infoRows = await partnerList('info');
  } catch {
    if (seq !== reloadSeq) return;
    getDatasets().forEach(([obj, key]) => {
      obj[key] = [];
    });
    clearProcurementDomain();
    clearSpecializedDomains();
    backendReady.value = false;
    return;
  }
  // 20261114-chenweihua：并行回填各数据集，避免 await 写在循环里（eslint no-await-in-loop）
  // 20261115-mavis：探测用的 info 结果直接复用，不再重复拉一次（审计 F11）
  await Promise.all(
    getDatasets().map(async ([obj, key, res]) => {
      try {
        obj[key] = res === 'info' ? infoRows : await partnerList(res);
        return true;
      } catch {
        obj[key] = [];
        return false;
      }
    })
  );
  if (seq !== reloadSeq) return;
  // 20261115-mavis：采购域与专项域暂无后台资源，后台态下同样清空静态种子
  clearProcurementDomain();
  clearSpecializedDomains();
  // 20261115-mavis：backendReady 以 info 探测为准（能走到这里说明 info 已成功）。
  // 契约分期交付（P0 仅 info）：若要求全部资源就绪，横幅会在 P0~P2 期间永远显示「未就绪」；
  // 未接入的资源各自显示空态，由上方 catch 兜底。
  backendReady.value = true;
}
export async function ensurePartnerData(): Promise<void> {
  if (loadedMode === demoMode.value) return;
  await reloadPartnerData();
}
