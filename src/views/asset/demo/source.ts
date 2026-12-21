/**
 * 依赖：vue、demo/index（响应式数据集）、demo/mode、@/service/api/asset、@/types/api/asset。
 * 被依赖：asset-shell.vue 与台账/分类/位置/规则页的读写分支。
 * 约束：演示关=后台接口回填，接口失败只置空态并保留请求层的原始报错，绝不拿演示种子冒充后台数据。
 */
// 20261219-chenweihua：资产域数据源桥接，切换开关后各页仍读写同一个 db，由本文件决定其内容来源。
import { ref } from 'vue';
import { getAssetInfoPage, getCategoryTree, getLocationTree, getSupplierPage } from '@/service/api/asset';
import type { AssetInfoVO, CategoryAttrVO, CategoryVO, LocationVO, SupplierVO } from '@/types/api/asset';
import { backendReady, demoMode } from './mode';
import type { Asset, AssetCategory, AssetLocation, CategoryAttr, Supplier, UseStatus } from './types';
import { db } from './index';

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
// 模块求值时的数据即初始种子；页面 setup 晚于外壳导入，快照不会掺入用户改动。
const seed = clone(db);

const toBool = (value?: string | null): boolean => value === '1' || value === 'true';

/** 后端敏感字段无权限时为 null；此处只做数值转换，权限判定由后端负责 */
function toNum(value?: string | null): number {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

const ASSET_STATUS: Record<string, Asset['status']> = {
  INUSE: 'INUSE',
  IDLE: 'IDLE',
  REPAIR: 'MAINT',
  SCRAPPED: 'SCRAPPED',
  DISPOSED: 'DISPOSED'
};

const USE_STATUS: Record<string, UseStatus> = {
  INUSE: '在用',
  IDLE: '闲置',
  STOP: '停用',
  SEALED: '封存'
};

const LOCATION_TYPE: Record<string, AssetLocation['type']> = {
  park: '园区',
  building: '楼栋',
  floor: '楼层',
  room: '房间',
  bin: '库位',
  virtual: '虚拟'
};

const SUPPLIER_TYPE: Record<string, Supplier['type']> = {
  manufacturer: '制造商',
  dealer: '经销商',
  service: '服务商',
  lessor: '出租方'
};

function flattenCategories(nodes: CategoryVO[], acc: CategoryVO[] = []): CategoryVO[] {
  nodes.forEach(node => {
    acc.push(node);
    if (node.children?.length) flattenCategories(node.children, acc);
  });
  return acc;
}

export function mapCategory(vo: CategoryVO, index = 0): AssetCategory {
  return {
    id: vo.id,
    code: vo.categoryCode ?? '',
    name: vo.categoryName ?? '',
    parentId: vo.parentId ?? '0',
    level: vo.level ?? 1,
    isLeaf: toBool(vo.isLeaf),
    gbCode: vo.gbCode,
    isFixedAsset: toBool(vo.isFixedAsset),
    isItAsset: toBool(vo.isItAsset),
    status: vo.status === '1' ? '1' : '0',
    sort: vo.sortOrder ?? index
  };
}

/** VO 允许 multi_select/textarea，演示层没有这两个枚举；原样透传供表格显示，不猜成别的类型 */
export function mapCategoryAttr(vo: CategoryAttrVO): CategoryAttr {
  let options: string[] | undefined;
  if (vo.options) {
    try {
      const parsed: unknown = JSON.parse(vo.options);
      if (Array.isArray(parsed)) options = parsed.filter((item): item is string => typeof item === 'string');
    } catch {
      options = undefined;
    }
  }
  return {
    id: vo.id,
    categoryId: vo.categoryId ?? '',
    key: vo.attrKey ?? '',
    name: vo.attrName ?? '',
    type: (vo.attrType ?? 'text') as CategoryAttr['type'],
    options,
    required: toBool(vo.isRequired),
    unit: vo.unit,
    searchable: toBool(vo.isSearchable),
    unique: toBool(vo.isUnique),
    status: vo.status === '1' ? '1' : '0'
  };
}

function mapLocation(vo: LocationVO): AssetLocation {
  const type = vo.locationType ?? '';
  return {
    id: vo.id,
    code: vo.locationCode ?? '',
    name: vo.locationName ?? '',
    parentId: vo.parentId ?? '0',
    level: vo.level ?? 1,
    isLeaf: toBool(vo.isLeaf),
    type: LOCATION_TYPE[type] ?? (type as AssetLocation['type']),
    manager: vo.managerUserId ?? '',
    capacity: vo.capacity ?? undefined,
    isVirtual: toBool(vo.isVirtual),
    status: vo.status === '1' ? '1' : '0'
  };
}

function mapSupplier(vo: SupplierVO): Supplier {
  const type = vo.supplierType ?? '';
  return {
    id: vo.id,
    code: vo.supplierCode ?? '',
    name: vo.supplierName ?? '',
    creditCode: '',
    type: SUPPLIER_TYPE[type] ?? (type as Supplier['type']),
    contact: vo.contactName ?? '',
    phone: vo.contactPhone ?? '',
    isMaintProvider: toBool(vo.isMaintProvider),
    serviceLevel: vo.serviceLevel ?? '',
    status: vo.status === '1' ? '1' : '0'
  };
}

/**
 * 台账列表 VO 只有摘要字段：演示层要求的折旧/维修等字段按中性值落库，
 * 未知枚举原样透传，避免把缺失值伪装成真实业务数值。
 */
function mapAsset(vo: AssetInfoVO): Asset {
  const status = (vo.status ? (ASSET_STATUS[vo.status] ?? vo.status) : '') as Asset['status'];
  const useStatus = (vo.useStatus ? (USE_STATUS[vo.useStatus] ?? vo.useStatus) : '') as UseStatus;
  return {
    id: vo.id,
    assetNo: vo.assetNo ?? '',
    name: vo.assetName ?? '',
    categoryId: vo.categoryId ?? '',
    categoryPath: vo.categoryName ?? '',
    brand: '',
    model: '',
    unit: '',
    quantity: 0,
    dept: vo.deptName ?? '',
    owner: vo.ownerName ?? '',
    keeper: '',
    locationId: vo.locationId ?? '',
    locationPath: vo.locationPath ?? '',
    status,
    useStatus,
    idleDays: 0,
    criticality: (vo.criticality ?? '') as Asset['criticality'],
    isFixedAsset: false,
    isItAsset: false,
    originalValue: toNum(vo.originalValue),
    accumulatedDepreciation: 0,
    impairment: 0,
    netValue: toNum(vo.netValue),
    usefulLifeMonths: 0,
    salvageRate: 0,
    depMethod: 'STRAIGHT',
    depStartPeriod: '',
    isDepreciatedFull: false,
    valueConfirmed: vo.originalValue !== null && vo.originalValue !== undefined,
    purchaseDate: '',
    enableDate: '',
    warrantyEnd: vo.warrantyEnd,
    repairCount: 0,
    repairCost: 0,
    downtimeHours: 0,
    ext: {},
    labelNo: '',
    remark: undefined,
    nextMaintDate: vo.nextMaintDate
  };
}

type LoadKey = 'categories' | 'locations' | 'suppliers' | 'assets';
interface RowMap {
  categories: AssetCategory[];
  locations: AssetLocation[];
  suppliers: Supplier[];
  assets: Asset[];
}
const LOADED_KEYS: readonly string[] = ['categories', 'locations', 'suppliers', 'assets'];
let reloadSeq = 0;
let loadedMode: boolean | null = null;

/**
 * 20261220-chenweihua：后台态下被清空的集合名（后端未提供）。
 * 页面用它判断「本页数据尚未接入后台」，从而显式提示而不是静默显示空表/0。
 */
export const backendClearedKeys = ref<string[]>([]);

/** 后台态下未加载的集合一律清空；切回演示态再由 seed 整体恢复 */
function clearExcept(loadedKeys: readonly string[]): void {
  const target = db as unknown as Record<string, unknown[]>;
  const cleared: string[] = [];
  Object.keys(db).forEach(key => {
    if (!loadedKeys.includes(key)) {
      target[key] = [];
      cleared.push(key);
    }
  });
  backendClearedKeys.value = cleared;
}

async function loadInto<K extends LoadKey>(seq: number, key: K, read: () => Promise<RowMap[K]>): Promise<void> {
  let rows: RowMap[K];
  try {
    rows = await read();
  } catch {
    // 请求层已原样弹出后端错误；此处只置空，不用种子兜底。
    rows = [] as RowMap[K];
  }
  if (seq !== reloadSeq) return;
  (db as unknown as RowMap)[key] = rows;
}

export async function reloadAssetData(): Promise<void> {
  reloadSeq += 1;
  const seq = reloadSeq;
  loadedMode = demoMode.value;
  if (demoMode.value) {
    Object.assign(db, clone(seed));
    backendClearedKeys.value = [];
    backendReady.value = false;
    return;
  }
  let roots: CategoryVO[];
  try {
    // 用分类树做连通性探测：失败即整页空态，不再逐个打未就绪接口刷错误。
    roots = await getCategoryTree();
  } catch {
    if (seq !== reloadSeq) return;
    clearExcept([]);
    backendReady.value = false;
    return;
  }
  if (seq !== reloadSeq) return;
  backendReady.value = true;
  await Promise.all([
    loadInto(seq, 'categories', async () => flattenCategories(roots).map(mapCategory)),
    loadInto(seq, 'locations', async () => (await getLocationTree()).map(mapLocation)),
    loadInto(seq, 'suppliers', async () =>
      (await getSupplierPage({ pageNum: 1, pageSize: 200 })).rows.map(mapSupplier)
    ),
    loadInto(seq, 'assets', async () => (await getAssetInfoPage({ pageNum: 1, pageSize: 200 })).rows.map(mapAsset))
  ]);
  if (seq !== reloadSeq) return;
  clearExcept(LOADED_KEYS);
}

/** 外壳 setup 同步调用：演示态分支无 await，子页 setup/mounted 一定能读到已播种数据 */
export async function ensureAssetData(): Promise<void> {
  if (loadedMode === demoMode.value) return;
  await reloadAssetData();
}

export function isBackendMode(): boolean {
  return !demoMode.value;
}

/** 后台接口未开放的演示按钮统一提示，绝不改本地数组后弹成功 */
export const BACKEND_BLOCKED_MSG = '后台未开放该操作，本次操作已阻止';

/** 返回 true 表示已拦截，调用方必须立即 return，不得继续改本地数据 */
export function blockDemoWrite(notify: (text: string) => void): boolean {
  if (!isBackendMode()) return false;
  notify(BACKEND_BLOCKED_MSG);
  return true;
}
