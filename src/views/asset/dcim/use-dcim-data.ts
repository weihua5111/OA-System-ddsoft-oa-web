/**
 * DCIM 统一数据层：跟随资产模块演示开关（demo/mode）切换数据源。
 * - 演示态（默认）：读 demo/dcim + demo/f1 静态种子，不请求后台；写操作由页面拦截并提示。
 * - 后台态：只读后台真实接口（fe_asset_rack/rack_unit + fe_dcim_*），单域失败只置该域为空。
 * 依赖：vue、@/service/api/asset、@/types/api/asset、../demo/mode、../demo/dcim、../demo/f1、../demo/f1-map。
 * 约束：分页接口统一翻页取全量（单页 200），写入后只重载所属域；演示态绝不调用后台写接口。
 */
import { reactive, ref, watch } from 'vue';
import {
  dcimAlertPage,
  dcimCategoryPage,
  dcimChangePage,
  dcimDevicePage,
  dcimDualPage,
  dcimDutyPage,
  dcimEnergyPage,
  dcimLifecyclePage,
  dcimMaintPage,
  dcimMonitorPage,
  dcimOobPage,
  dcimPermissionPage,
  dcimVisitorPage,
  getCablePage,
  getIpPage,
  getPortPage,
  getRackPage,
  getRackUnits,
  getSubnetPage,
  getTopoData
} from '@/service/api/asset';
import type {
  CableVO,
  DcimAlertEventVO,
  DcimCategoryVO,
  DcimChangeOrderVO,
  DcimDataPermissionVO,
  DcimDeviceExtVO,
  DcimDualControlVO,
  DcimDutyRosterVO,
  DcimEnergyMetricVO,
  DcimLifecycleEventVO,
  DcimMaintContractVO,
  DcimMonitorPointVO,
  DcimOobTaskVO,
  DcimQuery,
  DcimVisitorBookingVO,
  IpAddrVO,
  PageResult,
  PortVO,
  RackUnitVO,
  RackVO,
  SubnetVO,
  TopoEdgeVO,
  TopoNodeVO
} from '@/types/api/asset';
import type { Cable, Ip, Port, Rack, RackUnit, Subnet, TopoEdge, TopoNode } from '../demo/f1-types';
import {
  mapCableVO,
  mapIpVO,
  mapPortVO,
  mapRackUnitVO,
  mapRackVO,
  mapSubnetVO,
  mapTopoEdgeVO,
  mapTopoNodeVO
} from '../demo/f1-map';
import { demoMode } from '../demo/mode';
import {
  alertEvents as demoAlertEvents,
  changeOrders as demoChangeOrders,
  dataPermissions as demoDataPermissions,
  dualControls as demoDualControls,
  dutyRoster as demoDutyRoster,
  energyMetrics as demoEnergyMetrics,
  idcCategories as demoIdcCategories,
  idcDevices as demoIdcDevices,
  lifecycleEvents as demoLifecycleEvents,
  maintContracts as demoMaintContracts,
  monitorPoints as demoMonitorPoints,
  outOfBandTasks as demoOutOfBandTasks,
  visitorBookings as demoVisitorBookings
} from '../demo/dcim';
import {
  cables as demoCables,
  ips as demoIps,
  ports as demoPorts,
  rackUnits as demoRackUnits,
  racks as demoRacks,
  subnets as demoSubnets,
  topoEdges as demoTopoEdges,
  topoNodes as demoTopoNodes
} from '../demo/f1';

export interface DcimStore {
  devices: DcimDeviceExtVO[];
  categories: DcimCategoryVO[];
  contracts: DcimMaintContractVO[];
  lifecycle: DcimLifecycleEventVO[];
  racks: Rack[];
  units: RackUnit[];
  subnets: Subnet[];
  ips: Ip[];
  ports: Port[];
  cables: Cable[];
  topoNodes: TopoNode[];
  topoEdges: TopoEdge[];
  monitorPoints: DcimMonitorPointVO[];
  alerts: DcimAlertEventVO[];
  changes: DcimChangeOrderVO[];
  oobTasks: DcimOobTaskVO[];
  dutyRosters: DcimDutyRosterVO[];
  energyMetrics: DcimEnergyMetricVO[];
  permissions: DcimDataPermissionVO[];
  dualControls: DcimDualControlVO[];
  visitors: DcimVisitorBookingVO[];
}

export const dcimState = reactive<DcimStore>({
  devices: [],
  categories: [],
  contracts: [],
  lifecycle: [],
  racks: [],
  units: [],
  subnets: [],
  ips: [],
  ports: [],
  cables: [],
  topoNodes: [],
  topoEdges: [],
  monitorPoints: [],
  alerts: [],
  changes: [],
  oobTasks: [],
  dutyRosters: [],
  energyMetrics: [],
  permissions: [],
  dualControls: [],
  visitors: []
});

export const dcimLoading = ref(false);

/** 当前是否处于演示态：显式演示开关 ON，或后台空库/失败后自动降级。 */
export const isDemoMode = ref(false);
/** 数据来源标注：各域页据此展示「演示模拟 · 非真实采集」，不冒充真实采集。 */
export const sourceLabel = ref<string>('真实数据');

/** 当前屏幕展示的是否为演示数据：写操作据此拦截。探测中保持上一轮状态，标注不闪动。 */
function isDisplayingDemo(): boolean {
  return demoMode.value || isDemoMode.value;
}

/** 后台探测中：loader 必须强制走真实接口（即使 isDemoMode 仍保留上一轮演示标注） */
let probingBackend = false;

/** loader 数据源路由：探测中强制真实，否则按展示态决定播种演示 / 拉后台 */
function isEffectiveDemo(): boolean {
  return !probingBackend && isDisplayingDemo();
}

async function safe<T>(promise: Promise<T>, fallback: T): Promise<T> {
  try {
    return await promise;
  } catch {
    // 请求层已原样提示后端错误；这里只兜底为空，避免拖垮其它域
    return fallback;
  }
}

/** 分页接口翻页取全量（单页 200），避免大机房台账被截断 */
async function fetchAll<T>(fetcher: (params: DcimQuery) => Promise<PageResult<T>>): Promise<T[]> {
  const size = 200;
  const first = await fetcher({ pageNum: 1, pageSize: size });
  const rows = [...(first.rows ?? [])];
  const total = Number(first.total ?? rows.length);
  const nextPage = async (page: number): Promise<void> => {
    if (rows.length >= total || page > 100) return;
    const next = await fetcher({ pageNum: page, pageSize: size });
    if (!next.rows?.length) return;
    rows.push(...next.rows);
    await nextPage(page + 1);
  };
  await nextPage(2);
  return rows;
}

/* ------------------------------ 演示态：静态种子 → VO 形状 ------------------------------ */

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/** 演示种子沿用旧版中文枚举，这里归一到新页面口径（只做同义映射，不猜测业务值） */
const DEMO_DEVICE_STATUS: Record<string, string> = { 在架运行: '在用', 维修中: '维修' };
const DEMO_MONITOR_STATUS: Record<string, string> = { 越限: '告警', 待接入: '离线' };
const DEMO_ALERT_LEVEL: Record<string, string> = { 严重: '紧急', 一般: '次要' };
const DEMO_ALERT_STATUS: Record<string, string> = { 触发: '未确认' };
const DEMO_CONTRACT_STATUS: Record<string, string> = { 执行中: '生效中', 即将到期: '生效中' };
const DEMO_CHANGE_STATUS: Record<string, string> = { 已完成: '已执行' };
const DEMO_DUAL_STATUS: Record<string, string> = { 已通过: '通过', 已拒绝: '驳回' };
const DEMO_ACCESS_STATUS: Record<string, string> = {
  待入场: '未到访',
  已入场: '已进入',
  已离场: '已离开',
  待接入门禁: '未到访'
};

function demoLedger(): void {
  dcimState.devices = demoIdcDevices.map(d => ({
    id: d.id,
    code: d.code,
    name: d.name,
    category: d.category,
    brand: d.brand,
    model: d.model,
    status: DEMO_DEVICE_STATUS[d.status] ?? d.status,
    owner: d.owner || d.tenant,
    location: d.location,
    rackId: d.rackId,
    uStart: d.uStart,
    uCount: d.uCount,
    powerKw: d.powerKw,
    weightKg: d.weightKg,
    warrantyEnd: d.warrantyEnd,
    contractNo: d.contractNo,
    supplier: d.supplier,
    purchaseDate: d.purchaseDate,
    labelNo: d.labelNo,
    criticality: d.criticality
  }));
  dcimState.categories = demoIdcCategories.map(c => ({ ...c }));
  dcimState.contracts = demoMaintContracts.map(c => ({
    ...c,
    deviceIds: c.deviceIds.join(','),
    status: DEMO_CONTRACT_STATUS[c.status] ?? c.status
  }));
  dcimState.lifecycle = demoLifecycleEvents.map(e => ({ ...e }));
}

function demoSpace(): void {
  dcimState.racks = clone(demoRacks);
  dcimState.units = clone(demoRackUnits);
}

function demoNetwork(): void {
  dcimState.subnets = clone(demoSubnets);
  dcimState.ips = clone(demoIps);
  dcimState.ports = clone(demoPorts);
  dcimState.cables = clone(demoCables);
  dcimState.topoNodes = clone(demoTopoNodes);
  dcimState.topoEdges = clone(demoTopoEdges);
}

function demoMonitor(): void {
  dcimState.monitorPoints = demoMonitorPoints.map(p => ({
    ...p,
    status: DEMO_MONITOR_STATUS[p.status] ?? p.status,
    isDemo: true
  }));
  dcimState.alerts = demoAlertEvents.map(a => ({
    ...a,
    level: DEMO_ALERT_LEVEL[a.level] ?? a.level,
    status: DEMO_ALERT_STATUS[a.status] ?? a.status
  }));
}

function demoOps(): void {
  dcimState.changes = demoChangeOrders.map(c => ({
    ...c,
    status: DEMO_CHANGE_STATUS[c.status] ?? c.status
  }));
  dcimState.oobTasks = demoOutOfBandTasks.map(t => ({ ...t }));
  dcimState.dutyRosters = demoDutyRoster.map(d => ({
    id: d.id,
    date: d.date,
    shift: d.shift,
    operator: d.operator,
    backupOperator: d.backupOperator
  }));
}

function demoEnergy(): void {
  dcimState.energyMetrics = demoEnergyMetrics.map(m => ({ ...m }));
}

function demoSecurity(): void {
  dcimState.permissions = demoDataPermissions.map(p => ({
    ...p,
    allowedLocations: p.allowedLocations.join(','),
    allowedTenants: p.allowedTenants.join(',')
  }));
  dcimState.dualControls = demoDualControls.map(d => ({
    ...d,
    status: DEMO_DUAL_STATUS[d.status] ?? d.status
  }));
  dcimState.visitors = demoVisitorBookings.map(v => ({
    ...v,
    accessStatus: DEMO_ACCESS_STATUS[v.accessStatus] ?? v.accessStatus
  }));
}

/** 演示态写操作拦截：演示种子不落库，写操作由页面调用本函数统一提示并中止 */
export const DCIM_DEMO_WRITE_MSG =
  '当前为演示模拟数据（非真实采集），写操作已阻止；请切换到后台模式或确认真实数据源后重试';
export function blockDcimDemoWrite(notify: (text: string) => void): boolean {
  if (!isDisplayingDemo()) return false;
  notify(DCIM_DEMO_WRITE_MSG);
  return true;
}

/** 设备台账域：设备主档 + 品类字典 + 维保合同 + 生命周期履历 */
export async function loadLedger(): Promise<void> {
  if (isEffectiveDemo()) {
    demoLedger();
    return;
  }
  const [devices, categories, contracts, lifecycle] = await Promise.all([
    safe(
      fetchAll(p => dcimDevicePage(p)),
      [] as DcimDeviceExtVO[]
    ),
    safe(
      fetchAll(p => dcimCategoryPage(p)),
      [] as DcimCategoryVO[]
    ),
    safe(
      fetchAll(p => dcimMaintPage(p)),
      [] as DcimMaintContractVO[]
    ),
    safe(
      fetchAll(p => dcimLifecyclePage(p)),
      [] as DcimLifecycleEventVO[]
    )
  ]);
  dcimState.devices = devices;
  dcimState.categories = categories;
  dcimState.contracts = contracts;
  dcimState.lifecycle = lifecycle;
}

/** 机柜 U 位：按批并发拉取（每批 8 柜），避免大机房一次打满请求队列 */
async function loadRackUnits(racks: Rack[]): Promise<RackUnit[]> {
  const batchSize = 8;
  const groups: RackUnit[][] = [];
  const step = async (start: number): Promise<void> => {
    if (start >= racks.length) return;
    const slice = racks.slice(start, start + batchSize);
    const results = await Promise.all(
      slice.map(rack =>
        safe(
          getRackUnits(rack.id).then((list: RackUnitVO[]) => list.map(mapRackUnitVO)),
          [] as RackUnit[]
        )
      )
    );
    groups.push(...results);
    await step(start + batchSize);
  };
  await step(0);
  return groups.flat();
}

/** 空间域：机柜与 U 位占用统一读 fe_asset_rack / fe_asset_rack_unit */
export async function loadSpace(): Promise<void> {
  if (isEffectiveDemo()) {
    demoSpace();
    return;
  }
  const racks = await safe(
    fetchAll<RackVO>(p => getRackPage(p)),
    [] as RackVO[]
  );
  dcimState.racks = racks.map(mapRackVO);
  dcimState.units = await loadRackUnits(dcimState.racks);
}

/** 连接域：端口 / 线缆 / 网段 / IP / 拓扑 */
export async function loadNetwork(): Promise<void> {
  if (isEffectiveDemo()) {
    demoNetwork();
    return;
  }
  const [subnets, ips, ports, cables, topo] = await Promise.all([
    safe(
      fetchAll<SubnetVO>(p => getSubnetPage(p)),
      [] as SubnetVO[]
    ),
    safe(
      fetchAll<IpAddrVO>(p => getIpPage(p)),
      [] as IpAddrVO[]
    ),
    safe(
      fetchAll<PortVO>(p => getPortPage(p)),
      [] as PortVO[]
    ),
    safe(
      fetchAll<CableVO>(p => getCablePage(p)),
      [] as CableVO[]
    ),
    safe(getTopoData(), { nodes: [], edges: [] } as { nodes: TopoNodeVO[]; edges: TopoEdgeVO[] })
  ]);
  dcimState.subnets = subnets.map(mapSubnetVO);
  dcimState.ips = ips.map(mapIpVO);
  dcimState.ports = ports.map(mapPortVO);
  dcimState.cables = cables.map(mapCableVO);
  dcimState.topoNodes = (topo.nodes ?? []).map(mapTopoNodeVO);
  dcimState.topoEdges = (topo.edges ?? []).map(mapTopoEdgeVO);
}

/** 监控域：动环点位 + 告警事件 */
export async function loadMonitor(): Promise<void> {
  if (isEffectiveDemo()) {
    demoMonitor();
    return;
  }
  const [points, alerts] = await Promise.all([
    safe(
      fetchAll(p => dcimMonitorPage(p)),
      [] as DcimMonitorPointVO[]
    ),
    safe(
      fetchAll(p => dcimAlertPage(p)),
      [] as DcimAlertEventVO[]
    )
  ]);
  dcimState.monitorPoints = points;
  dcimState.alerts = alerts;
}

/** 运维域：变更单 / 带外任务 / 值班排班 */
export async function loadOps(): Promise<void> {
  if (isEffectiveDemo()) {
    demoOps();
    return;
  }
  const [changes, oob, duty] = await Promise.all([
    safe(
      fetchAll(p => dcimChangePage(p)),
      [] as DcimChangeOrderVO[]
    ),
    safe(
      fetchAll(p => dcimOobPage(p)),
      [] as DcimOobTaskVO[]
    ),
    safe(
      fetchAll(p => dcimDutyPage(p)),
      [] as DcimDutyRosterVO[]
    )
  ]);
  dcimState.changes = changes;
  dcimState.oobTasks = oob;
  dcimState.dutyRosters = duty;
}

/** 能效域：日级能效指标 */
export async function loadEnergy(): Promise<void> {
  if (isEffectiveDemo()) {
    demoEnergy();
    return;
  }
  dcimState.energyMetrics = await safe(
    fetchAll(p => dcimEnergyPage(p)),
    [] as DcimEnergyMetricVO[]
  );
}

/** 安全域：数据权限 / 双人复核 / 访客预约 */
export async function loadSecurity(): Promise<void> {
  if (isEffectiveDemo()) {
    demoSecurity();
    return;
  }
  const [permissions, dual, visitors] = await Promise.all([
    safe(
      fetchAll(p => dcimPermissionPage(p)),
      [] as DcimDataPermissionVO[]
    ),
    safe(
      fetchAll(p => dcimDualPage(p)),
      [] as DcimDualControlVO[]
    ),
    safe(
      fetchAll(p => dcimVisitorPage(p)),
      [] as DcimVisitorBookingVO[]
    )
  ]);
  dcimState.permissions = permissions;
  dcimState.dualControls = dual;
  dcimState.visitors = visitors;
}

export type DcimScope = 'ledger' | 'space' | 'network' | 'monitor' | 'ops' | 'energy' | 'security';

const SCOPE_LOADER: Record<DcimScope, () => Promise<void>> = {
  ledger: loadLedger,
  space: loadSpace,
  network: loadNetwork,
  monitor: loadMonitor,
  ops: loadOps,
  energy: loadEnergy,
  security: loadSecurity
};

export async function reloadScope(scope: DcimScope): Promise<void> {
  await SCOPE_LOADER[scope]();
}

/** 一次性把全 DCIM 域播种为演示数据（只写展示层 dcimState，绝不落库、绝不伪造写结果） */
function seedAllDemo(): void {
  demoLedger();
  demoSpace();
  demoNetwork();
  demoMonitor();
  demoOps();
  demoEnergy();
  demoSecurity();
}

/** 真实后端是否返回了可用数据：任一核心域非空即视为真实在线（空库/请求失败则全空） */
function hasAnyRealData(): boolean {
  return (
    dcimState.racks.length > 0 ||
    dcimState.units.length > 0 ||
    dcimState.devices.length > 0 ||
    dcimState.alerts.length > 0 ||
    dcimState.monitorPoints.length > 0 ||
    dcimState.energyMetrics.length > 0 ||
    dcimState.changes.length > 0
  );
}

/**
 * 统一数据源出口（Spec §5.2 / AC-07）：真实优先，空库或请求失败自动降级演示。
 * 显式演示开关 ON 时直接播种；否则先按真实装载，若核心域全空则播种演示并标注。
 * 降级只作用于 dcimState 展示层，8 个业务域组件读同一个 state 即可看到演示数据。
 */
export async function resolveDcimSource(): Promise<void> {
  // 显式演示开关：直接播种全演示，子组件首帧就有数据，不闪空态
  if (demoMode.value) {
    probingBackend = false;
    seedAllDemo();
    isDemoMode.value = true;
    sourceLabel.value = '演示模拟';
    return;
  }
  // 后台模式：用 probingBackend 强制 loader 走真实接口；
  // 保留上一轮 isDemoMode/sourceLabel 不动，避免探测期间「演示模拟」标注闪断（AC-07）。
  probingBackend = true;
  dcimLoading.value = true;
  try {
    await Promise.all((Object.keys(SCOPE_LOADER) as DcimScope[]).map(scope => safe(SCOPE_LOADER[scope](), undefined)));
  } finally {
    probingBackend = false;
    dcimLoading.value = false;
  }
  if (hasAnyRealData()) {
    isDemoMode.value = false;
    sourceLabel.value = '真实数据';
  } else {
    // 空库或请求失败：自动降级演示种子，显式标注，绝不白屏或冒充真实
    seedAllDemo();
    isDemoMode.value = true;
    sourceLabel.value = '演示模拟';
  }
}

/** 顶栏演示开关切换后，DCIM 各域跟随重新解析数据源（演示=种子 / 后台=真实优先降级） */
watch(demoMode, () => {
  resolveDcimSource();
});

/** 兼容旧调用点：等价 resolveDcimSource */
export function loadAllDcim(): Promise<void> {
  return resolveDcimSource();
}

export function rackName(rackId?: string): string {
  if (!rackId) return '—';
  return dcimState.racks.find(r => r.id === rackId)?.rackCode || rackId;
}

export function deviceName(deviceId?: string): string {
  if (!deviceId) return '—';
  const hit = dcimState.devices.find(d => d.id === deviceId);
  return hit ? hit.name || hit.code || deviceId : deviceId;
}
