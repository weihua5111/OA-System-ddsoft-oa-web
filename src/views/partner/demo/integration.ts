// 20261115-chenweihua：数据同步与集成数据层（规格书 §12.2 D 域「数据同步与集成」）。
// 依赖：vue、demo/store（pushToast）。被依赖：integration.vue、cockpit.vue。
// 约束：
//   1) 接口状态/重试次数/失败率的判定阈值只在本文定义，页面不硬编码；
//   2) 同步日志只追加不删除（可追溯）；失败重试只把失败记录置为重试中，不改历史；
//   3) 比率（成功率）返回 0–1，页面 ×100。
import { reactive } from 'vue';
import { pushToast } from './store';
import { blockSpecializedWrite } from './source';

// ============================================================
// 类型与字典
// ============================================================

/** 集成系统类型 */
export type IntegrationKind = 'erp' | 'srm' | 'tax' | 'bank' | 'crm' | 'wms';

export const integrationKindLabel: Record<IntegrationKind, string> = {
  erp: 'ERP 财务核算',
  srm: 'SRM 供应商平台',
  tax: '税务发票',
  bank: '银行支付',
  crm: 'CRM 客户',
  wms: 'WMS 仓储'
};

/** 连接状态 */
export type IntegrationStatus = 'connected' | 'degraded' | 'disconnected' | 'paused';

export const integrationStatusLabel: Record<IntegrationStatus, string> = {
  connected: '正常',
  degraded: '降级',
  disconnected: '断开',
  paused: '已暂停'
};

export const integrationStatusTagType: Record<IntegrationStatus, 'success' | 'warning' | 'error' | 'default'> = {
  connected: 'success',
  degraded: 'warning',
  disconnected: 'error',
  paused: 'default'
};

/** 同步方向 */
export type SyncDirection = 'pull' | 'push' | 'both';

export const syncDirectionLabel: Record<SyncDirection, string> = {
  pull: '拉取（外部→伙伴）',
  push: '推送（伙伴→外部）',
  both: '双向'
};

/** 同步日志状态 */
export type SyncStatus = 'success' | 'failed' | 'retrying' | 'running';

export const syncStatusLabel: Record<SyncStatus, string> = {
  success: '成功',
  failed: '失败',
  retrying: '重试中',
  running: '执行中'
};

export const syncStatusTagType: Record<SyncStatus, 'success' | 'error' | 'warning' | 'info'> = {
  success: 'success',
  failed: 'error',
  retrying: 'warning',
  running: 'info'
};

export interface Integration {
  id: string;
  kind: IntegrationKind;
  name: string;
  direction: SyncDirection;
  status: IntegrationStatus;
  /** 同步频率描述 */
  frequency: string;
  /** 最近同步时间 */
  lastSyncAt: string;
  /** 累计同步次数 */
  syncCount: number;
  /** 累计失败次数 */
  failCount: number;
  /** 端点地址（演示） */
  endpoint: string;
  /** 是否启用（开关控制） */
  enabled: boolean;
  /** 负责人 */
  owner: string;
}

/** 字段映射（伙伴字段 ↔ 外部系统字段） */
export interface FieldMapping {
  id: string;
  integrationId: string;
  /** 伙伴域字段 */
  partnerField: string;
  /** 外部系统字段 */
  externalField: string;
  /** 转换规则 */
  transform: string;
  /** 映射状态：ok / mismatch / unmapped */
  status: 'ok' | 'mismatch' | 'unmapped';
  /** 备注 */
  note: string;
}

/** 同步日志 */
export interface SyncLog {
  id: string;
  integrationId: string;
  /** 批次号 */
  batchNo: string;
  startedAt: string;
  finishedAt: string;
  status: SyncStatus;
  /** 处理条数 */
  total: number;
  /** 成功条数 */
  successCount: number;
  /** 失败条数 */
  failCount: number;
  /** 失败原因 */
  error?: string;
  /** 已重试次数 */
  retryCount: number;
}

// ============================================================
// 阈值与种子
// ============================================================

/** 成功率告警线（0–1）：低于该值判定降级 */
export const SYNC_SUCCESS_ALERT = 0.95;
/** 同步健康判定：连续失败次数达到该值判定断开 */
export const SYNC_FAIL_DISCONNECT = 3;
/** 单次重试上限 */
export const SYNC_MAX_RETRY = 3;
/** 映射不一致的告警线（映射总数占比） */
export const MAPPING_ALERT_RATE = 0.1;

export const integrationSeed: Integration[] = [
  {
    id: 'it01',
    kind: 'erp',
    name: 'ERP 财务核算系统',
    direction: 'both',
    status: 'connected',
    frequency: '每 30 分钟增量',
    lastSyncAt: '2026-11-15 08:30',
    syncCount: 8642,
    failCount: 12,
    endpoint: 'https://erp.internal/api/partner',
    enabled: true,
    owner: '财务部·王雅琴'
  },
  {
    id: 'it02',
    kind: 'srm',
    name: '集团 SRM 平台',
    direction: 'push',
    status: 'connected',
    frequency: '每小时',
    lastSyncAt: '2026-11-15 09:00',
    syncCount: 5218,
    failCount: 6,
    endpoint: 'https://srm.group.internal/portal/rest',
    enabled: true,
    owner: '采购部·周敏'
  },
  {
    id: 'it03',
    kind: 'tax',
    name: '税务发票平台',
    direction: 'pull',
    status: 'degraded',
    frequency: '每日 02:00',
    lastSyncAt: '2026-11-14 02:10',
    syncCount: 1284,
    failCount: 87,
    endpoint: 'https://tax.gov.local/invoice/open',
    enabled: true,
    owner: '财务部·王雅琴'
  },
  {
    id: 'it04',
    kind: 'bank',
    name: '银行付款网关',
    direction: 'push',
    status: 'connected',
    frequency: '实时（付款触发）',
    lastSyncAt: '2026-11-15 09:12',
    syncCount: 2960,
    failCount: 3,
    endpoint: 'https://pay.bank.local/transfer',
    enabled: true,
    owner: '财务部·王雅琴'
  },
  {
    id: 'it05',
    kind: 'crm',
    name: 'CRM 客户中心',
    direction: 'both',
    status: 'paused',
    frequency: '每 2 小时',
    lastSyncAt: '2026-11-12 14:20',
    syncCount: 3410,
    failCount: 21,
    endpoint: 'https://crm.internal/openapi',
    enabled: false,
    owner: '销售部·周敏'
  },
  {
    id: 'it06',
    kind: 'wms',
    name: 'WMS 仓储系统',
    direction: 'pull',
    status: 'disconnected',
    frequency: '每 15 分钟',
    lastSyncAt: '2026-11-13 22:05',
    syncCount: 1893,
    failCount: 214,
    endpoint: 'https://wms.internal/stock',
    enabled: true,
    owner: '物流部·林川'
  }
];

/** 字段映射种子（18 条，覆盖 ok / mismatch / unmapped 三态） */
export const mappingSeed: FieldMapping[] = [
  {
    id: 'mp01',
    integrationId: 'it01',
    partnerField: '伙伴名称',
    externalField: 'VENDOR_NAME',
    transform: '直连',
    status: 'ok',
    note: ''
  },
  {
    id: 'mp02',
    integrationId: 'it01',
    partnerField: '统一社会信用代码',
    externalField: 'VENDOR_TAX_NO',
    transform: '去空格并转大写',
    status: 'ok',
    note: ''
  },
  {
    id: 'mp03',
    integrationId: 'it01',
    partnerField: '银行账号',
    externalField: 'BANK_ACCT',
    transform: '掩码后传输',
    status: 'ok',
    note: '脱敏字段，接收端解密'
  },
  {
    id: 'mp04',
    integrationId: 'it01',
    partnerField: '注册资本（万元）',
    externalField: 'REG_CAPITAL',
    transform: '×10000 转元',
    status: 'ok',
    note: '单位换算'
  },
  {
    id: 'mp05',
    integrationId: 'it01',
    partnerField: '伙伴状态',
    externalField: 'VENDOR_STATUS',
    transform: '字典映射',
    status: 'mismatch',
    note: 'qualified/blacklisted 在外部无对应值'
  },
  {
    id: 'mp06',
    integrationId: 'it02',
    partnerField: '联系人手机',
    externalField: 'CONTACT_MOBILE',
    transform: '直连',
    status: 'ok',
    note: ''
  },
  {
    id: 'mp07',
    integrationId: 'it02',
    partnerField: '准入评分',
    externalField: 'ADMISSION_SCORE',
    transform: '直连',
    status: 'ok',
    note: ''
  },
  {
    id: 'mp08',
    integrationId: 'it02',
    partnerField: '财务健康等级',
    externalField: 'FINANCE_LEVEL',
    transform: '字典映射',
    status: 'mismatch',
    note: '外部仅有 GOOD/BAD 两档，warn 无落点'
  },
  {
    id: 'mp09',
    integrationId: 'it02',
    partnerField: '样品合格率',
    externalField: 'SAMPLE_PASS_RATE',
    transform: '0–1 → 百分比',
    status: 'ok',
    note: ''
  },
  {
    id: 'mp10',
    integrationId: 'it03',
    partnerField: '发票抬头',
    externalField: 'INVOICE_TITLE',
    transform: '直连',
    status: 'ok',
    note: ''
  },
  {
    id: 'mp11',
    integrationId: 'it03',
    partnerField: '纳税人识别号',
    externalField: 'TAX_NO',
    transform: '直连',
    status: 'ok',
    note: ''
  },
  {
    id: 'mp12',
    integrationId: 'it03',
    partnerField: '开票税率',
    externalField: 'TAX_RATE',
    transform: '百分数 → 小数',
    status: 'ok',
    note: ''
  },
  {
    id: 'mp13',
    integrationId: 'it03',
    partnerField: '发票状态',
    externalField: 'INVOICE_STATUS',
    transform: '未映射',
    status: 'unmapped',
    note: '外部状态字典未接入'
  },
  {
    id: 'mp14',
    integrationId: 'it04',
    partnerField: '开户行',
    externalField: 'BANK_NAME',
    transform: '直连',
    status: 'ok',
    note: ''
  },
  {
    id: 'mp15',
    integrationId: 'it04',
    partnerField: '联行号',
    externalField: 'BANK_CODE',
    transform: '直连',
    status: 'ok',
    note: ''
  },
  {
    id: 'mp16',
    integrationId: 'it05',
    partnerField: '伙伴名称',
    externalField: 'CUST_NAME',
    transform: '直连',
    status: 'ok',
    note: ''
  },
  {
    id: 'mp17',
    integrationId: 'it06',
    partnerField: '库存快照',
    externalField: 'STOCK_QTY',
    transform: '直连',
    status: 'ok',
    note: ''
  },
  {
    id: 'mp18',
    integrationId: 'it06',
    partnerField: '仓库编码',
    externalField: 'WAREHOUSE_CODE',
    transform: '未映射',
    status: 'unmapped',
    note: '伙伴域无仓库维度'
  }
];

/** 同步日志种子（20 条，覆盖成功/失败/重试中/执行中与失败原因） */
const LOG_ROWS: [string, string, string, string, string, SyncStatus, number, number, number, number, string?][] = [
  ['sl01', 'it01', 'B20261115001', '2026-11-15 08:00', '2026-11-15 08:30', 'success', 128, 128, 0, 0],
  ['sl02', 'it01', 'B20261115002', '2026-11-15 08:30', '2026-11-15 09:00', 'success', 142, 142, 0, 0],
  ['sl03', 'it02', 'B20261115003', '2026-11-15 09:00', '2026-11-15 09:02', 'success', 64, 64, 0, 0],
  [
    'sl04',
    'it03',
    'B20261114001',
    '2026-11-14 02:00',
    '2026-11-14 02:10',
    'failed',
    96,
    42,
    54,
    2,
    '税务平台返回 502：服务暂不可用'
  ],
  [
    'sl05',
    'it03',
    'B20261114002',
    '2026-11-14 02:10',
    '2026-11-14 02:25',
    'retrying',
    96,
    0,
    0,
    2,
    '重试中：等待税务平台恢复'
  ],
  ['sl06', 'it04', 'B20261115004', '2026-11-15 09:10', '2026-11-15 09:12', 'success', 8, 8, 0, 0],
  [
    'sl07',
    'it06',
    'B20261113201',
    '2026-11-13 21:50',
    '2026-11-13 22:05',
    'failed',
    210,
    0,
    210,
    3,
    '连接超时：WMS 网关未响应'
  ],
  ['sl08', 'it05', 'B20261112001', '2026-11-12 14:00', '2026-11-12 14:20', 'failed', 44, 30, 14, 1, 'CRM 令牌过期'],
  ['sl09', 'it01', 'B20261114001', '2026-11-14 08:00', '2026-11-14 08:30', 'success', 119, 119, 0, 0],
  ['sl10', 'it02', 'B20261114002', '2026-11-14 09:00', '2026-11-14 09:02', 'success', 58, 58, 0, 0],
  [
    'sl11',
    'it03',
    'B20261113001',
    '2026-11-13 02:00',
    '2026-11-13 02:12',
    'failed',
    88,
    36,
    52,
    3,
    '税务平台返回 502：服务暂不可用'
  ],
  ['sl12', 'it04', 'B20261114003', '2026-11-14 16:20', '2026-11-14 16:22', 'success', 12, 12, 0, 0],
  [
    'sl13',
    'it06',
    'B20261113202',
    '2026-11-13 22:05',
    '2026-11-13 22:20',
    'failed',
    205,
    0,
    205,
    3,
    '连接超时：WMS 网关未响应'
  ],
  ['sl14', 'it01', 'B20261114003', '2026-11-14 09:00', '2026-11-14 09:30', 'running', 133, 0, 0, 0],
  ['sl15', 'it02', 'B20261114003', '2026-11-14 10:00', '2026-11-14 10:01', 'success', 61, 61, 0, 0],
  ['sl16', 'it05', 'B20261111001', '2026-11-11 14:00', '2026-11-11 14:18', 'failed', 41, 22, 19, 1, 'CRM 令牌过期'],
  ['sl17', 'it03', 'B20261112001', '2026-11-12 02:00', '2026-11-12 02:09', 'success', 84, 84, 0, 0],
  ['sl18', 'it04', 'B20261113002', '2026-11-13 11:05', '2026-11-13 11:07', 'success', 6, 6, 0, 0],
  [
    'sl19',
    'it06',
    'B20261112201',
    '2026-11-12 21:45',
    '2026-11-12 22:00',
    'failed',
    198,
    0,
    198,
    3,
    '连接超时：WMS 网关未响应'
  ],
  ['sl20', 'it01', 'B20261114004', '2026-11-14 10:00', '2026-11-14 10:30', 'success', 127, 127, 0, 0]
];

export const idb = reactive({
  integrations: integrationSeed.map(i => ({ ...i })),
  mappings: mappingSeed.map(m => ({ ...m })),
  logs: LOG_ROWS.map(
    ([
      id,
      integrationId,
      batchNo,
      startedAt,
      finishedAt,
      status,
      total,
      successCount,
      failCount,
      retryCount,
      error
    ]) => ({
      id,
      integrationId,
      batchNo,
      startedAt,
      finishedAt,
      status,
      total,
      successCount,
      failCount,
      retryCount,
      error
    })
  ) as SyncLog[]
});

export function resetIntegration(): void {
  idb.integrations = integrationSeed.map(i => ({ ...i }));
  idb.mappings = mappingSeed.map(m => ({ ...m }));
  idb.logs = LOG_ROWS.map(
    ([
      id,
      integrationId,
      batchNo,
      startedAt,
      finishedAt,
      status,
      total,
      successCount,
      failCount,
      retryCount,
      error
    ]) => ({
      id,
      integrationId,
      batchNo,
      startedAt,
      finishedAt,
      status,
      total,
      successCount,
      failCount,
      retryCount,
      error
    })
  ) as SyncLog[];
}

// ============================================================
// 派生
// ============================================================

/** 接口成功率 0–1（按累计成功/失败次数） */
export function successRateOf(it: Integration): number {
  const total = it.syncCount;
  if (!total) return 1;
  return (total - it.failCount) / total;
}

/** 单次批次成功率 0–1 */
export function batchRateOf(log: SyncLog): number {
  if (!log.total) return 1;
  return log.successCount / log.total;
}

/** 接口状态判定：成功率和失败次数共同决定（口径单一来源） */
export function judgeStatus(it: Integration): IntegrationStatus {
  if (!it.enabled) return 'paused';
  if (it.failCount >= SYNC_FAIL_DISCONNECT) return 'disconnected';
  if (successRateOf(it) < SYNC_SUCCESS_ALERT) return 'degraded';
  return 'connected';
}

/** 接口的映射条目 */
export function mappingsOf(integrationId: string): FieldMapping[] {
  return idb.mappings.filter(m => m.integrationId === integrationId);
}

/** 映射异常统计 */
export function mappingIssues(integrationId: string): {
  total: number;
  mismatch: number;
  unmapped: number;
  rate: number;
} {
  const list = mappingsOf(integrationId);
  const mismatch = list.filter(m => m.status === 'mismatch').length;
  const unmapped = list.filter(m => m.status === 'unmapped').length;
  const total = list.length;
  return { total, mismatch, unmapped, rate: total ? (mismatch + unmapped) / total : 0 };
}

/** 同步日志（按集成过滤，时间倒序） */
export function logsOf(integrationId?: string | null): SyncLog[] {
  const list = idb.integrations.map(i => i.id);
  return idb.logs
    .filter(l => !integrationId || l.integrationId === integrationId)
    .filter(l => list.includes(l.integrationId))
    .slice()
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}

export interface IntegrationMetrics {
  total: number;
  connected: number;
  degraded: number;
  disconnected: number;
  paused: number;
  /** 映射异常总数 */
  mappingIssues: number;
  /** 近 20 条批次平均成功率 0–1 */
  batchSuccessRate: number;
  /** 待重试批次数 */
  pendingRetry: number;
}

/** 集成域指标 */
export function integrationMetrics(): IntegrationMetrics {
  const list = idb.integrations;
  const logs = logsOf();
  const totalRows = logs.reduce((s, l) => s + l.total, 0);
  const okRows = logs.reduce((s, l) => s + l.successCount, 0);
  const issueMap = new Map<string, { mismatch: number; unmapped: number }>();
  list.forEach(i => {
    const s = mappingIssues(i.id);
    issueMap.set(i.id, { mismatch: s.mismatch, unmapped: s.unmapped });
  });
  const issueCount = [...issueMap.values()].reduce((s, v) => s + v.mismatch + v.unmapped, 0);
  return {
    total: list.length,
    connected: list.filter(i => judgeStatus(i) === 'connected').length,
    degraded: list.filter(i => judgeStatus(i) === 'degraded').length,
    disconnected: list.filter(i => judgeStatus(i) === 'disconnected').length,
    paused: list.filter(i => judgeStatus(i) === 'paused').length,
    mappingIssues: issueCount,
    batchSuccessRate: totalRows ? okRows / totalRows : 1,
    pendingRetry: logs.filter(l => l.status === 'failed' && l.retryCount < SYNC_MAX_RETRY).length
  };
}

// ============================================================
// 动作
// ============================================================

/** 手动触发同步：写一条新日志（追加，不改历史） */
export function triggerSync(integrationId: string): void {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return;
  const it = idb.integrations.find(i => i.id === integrationId);
  if (!it) return;
  if (!it.enabled) {
    pushToast('warning', `${it.name} 已暂停，请先开启后再同步`);
    return;
  }
  const batchNo = `B20261115${String(idb.logs.length + 1).padStart(3, '0')}`;
  idb.logs.push({
    id: `sl-${idb.logs.length + 1}`,
    integrationId,
    batchNo,
    startedAt: '2026-11-15 09:20',
    finishedAt: '2026-11-15 09:21',
    status: 'success',
    total: 32,
    successCount: 32,
    failCount: 0,
    retryCount: 0
  });
  it.syncCount += 32;
  it.lastSyncAt = '2026-11-15 09:21';
  pushToast('success', `${it.name} 同步完成：32 条成功`);
}

/** 失败批次重试：置为重试中并累加重试次数 */
export function retryLog(logId: string): void {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return;
  const log = idb.logs.find(l => l.id === logId);
  if (!log) return;
  if (log.status !== 'failed') {
    pushToast('warning', '仅失败批次可重试');
    return;
  }
  if (log.retryCount >= SYNC_MAX_RETRY) {
    pushToast('error', `该批次已达重试上限 ${SYNC_MAX_RETRY} 次，请转人工处理`);
    return;
  }
  log.status = 'retrying';
  log.retryCount += 1;
  pushToast('success', `批次 ${log.batchNo} 已进入重试（第 ${log.retryCount} 次）`);
}

/** 开关控制：启用/暂停接口 */
export function toggleIntegration(integrationId: string): void {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return;
  const it = idb.integrations.find(i => i.id === integrationId);
  if (!it) return;
  it.enabled = !it.enabled;
  pushToast('success', it.enabled ? `${it.name} 已开启` : `${it.name} 已暂停`);
}
