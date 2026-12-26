/**
 * 20261225-chenweihua：FE-W06 数据审计（数据源 / 采集任务 / 数据治理 / 指标库 / 模型设计器 / 模型运行 /
 * 审计疑点 / 监测方案 / 预警中心 / 自助分析 / 数据安全脱敏）演示内存库。
 * 模块级 reactive 单例，切页回来数据保留；演示态新增 / 编辑 / 启停 / 流转 / 审批等操作实时改写本内存库，
 * resetAnalyticsCoreDemo() 复位。类型与校验口径在此复述，页面层不直接做口径计算。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';
import type { PageData } from '../../types';

function now(): string {
  return dayjs().format('YYYY-MM-DD HH:mm:ss');
}

let seq = 3000;
function uid(prefix: string): string {
  seq += 1;
  return `${prefix}-d${seq}`;
}

// ---------------- 类型定义 ----------------

export type SourceType = 'FINANCE' | 'ERP' | 'CONTRACT' | 'PURCHASE' | 'HR' | 'FUND' | 'IMAGE' | 'EXTERNAL';
export type ConnectMode = 'DB' | 'API' | 'FILE' | 'INTERMEDIATE';
export type SourceStatus = 'CONNECTED' | 'ERROR' | 'DISABLED' | 'PENDING';

export interface AuditSource {
  id: string;
  code: string;
  name: string;
  type: SourceType;
  connectMode: ConnectMode;
  system: string;
  dept: string;
  owner: string;
  syncFrequency: string;
  lastSyncAt: string;
  status: SourceStatus;
  remark: string;
}

export type CollectSchedule = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'MANUAL' | 'REALTIME';
export type CollectStatus = 'WAITING' | 'RUNNING' | 'SUCCESS' | 'FAILED' | 'PAUSED';

export interface CollectLog {
  time: string;
  level: 'INFO' | 'WARN' | 'ERROR';
  message: string;
}

export interface CollectTask {
  id: string;
  code: string;
  name: string;
  sourceId: string;
  sourceName: string;
  targetTable: string;
  schedule: CollectSchedule;
  lastRunAt: string;
  lastResult: 'SUCCESS' | 'FAILED' | '-';
  durationSec: number;
  rowCount: number;
  status: CollectStatus;
  logs: CollectLog[];
}

export type StandardStatus = 'ACTIVE' | 'DRAFT';

export interface DataStandard {
  id: string;
  code: string;
  field: string;
  caliber: string;
  dataType: string;
  dept: string;
  status: StandardStatus;
}

export type CleanStatus = 'ACTIVE' | 'DISABLED';

export interface CleanRule {
  id: string;
  code: string;
  description: string;
  hitAction: string;
  hitRate: number;
  status: CleanStatus;
}

export interface MasterAlign {
  id: string;
  object: string;
  systemMapping: string;
  alignRate: number;
}

export interface QualityIssue {
  id: string;
  dimension: string;
  description: string;
  severity: '高' | '中' | '低';
}

export interface QualityReport {
  id: string;
  period: string;
  scores: { dimension: string; score: number }[];
  issues: QualityIssue[];
}

export type IndicatorDomain = 'FINANCE' | 'PURCHASE' | 'SALES' | 'FUND' | 'PROJECT' | 'ASSET' | 'HR';
export type IndicatorStatus = 'ENABLED' | 'DRAFT' | 'DISABLED';

export interface AuditIndicator {
  id: string;
  code: string;
  name: string;
  domain: IndicatorDomain;
  caliber: string;
  formula: string;
  source: string;
  threshold: string;
  modelCount: number;
  status: IndicatorStatus;
}

export type ModelType = 'RULE' | 'STAT' | 'ML' | 'GRAPH';
export type ModelStatus = 'DRAFT' | 'TESTING' | 'PUBLISHED' | 'OFFLINE';

export interface AuditModel {
  id: string;
  code: string;
  name: string;
  type: ModelType;
  version: string;
  status: ModelStatus;
  fields: string[];
  filters: string;
  joinTables: string[];
  groupBy: string;
  threshold: string;
  sqlPreview: string;
  params: string[];
  backtested: boolean;
  backtestHitCount: number;
  backtestAccuracy: number;
}

export type RunMode = 'MANUAL' | 'BY_PROJECT' | 'BY_OBJECT' | 'SCHEDULED';
export type RunStatus = 'QUEUED' | 'RUNNING' | 'DONE' | 'FAILED';

export interface RunHit {
  object: string;
  amount: number;
  reason: string;
}

export interface ModelRun {
  id: string;
  code: string;
  modelId: string;
  modelName: string;
  runMode: RunMode;
  paramSummary: string;
  startedAt: string;
  durationSec: number;
  hitCount: number;
  suspectCount: number;
  status: RunStatus;
  hits: RunHit[];
}

export type DoubtStatus = 'PENDING' | 'DISPATCHED' | 'FEEDBACK' | 'TO_ISSUE' | 'TO_CLUE' | 'CLOSED';

export interface AuditDoubt {
  id: string;
  code: string;
  modelName: string;
  object: string;
  amount: number;
  riskScore: number;
  reason: string;
  hitDetails: string[];
  status: DoubtStatus;
  foundAt: string;
  assignee: string;
  dispatchedAt?: string;
  feedbackNote?: string;
  feedbackAt?: string;
  issueCode: string;
  clueCode: string;
}

export type TriggerKind = 'THRESHOLD' | 'PERIOD' | 'EVENT';

export interface MonitorRecord {
  time: string;
  condition: string;
  detail: string;
}

export interface MonitorScheme {
  id: string;
  code: string;
  name: string;
  object: string;
  triggerKind: TriggerKind;
  triggerCondition: string;
  frequency: string;
  dept: string;
  enabled: boolean;
  lastTriggerAt: string;
  triggerCount: number;
  records: MonitorRecord[];
}

export type AlertLevel = 'RED' | 'ORANGE' | 'YELLOW';
export type AlertStatus = 'PENDING' | 'PROCESSING' | 'DONE' | 'IGNORED';

export interface Alert {
  id: string;
  code: string;
  title: string;
  level: AlertLevel;
  source: string;
  unit: string;
  content: string;
  triggeredAt: string;
  status: AlertStatus;
  disposeNote: string;
  disposeAt?: string;
  ignoreReason: string;
  ignoreAt?: string;
}

/** 自助分析透视明细行：键为数据集维度/度量名称，另含通用下钻字段 unit / year */
export interface AnalysisRecord {
  unit: string;
  year: string;
  [key: string]: string | number;
}

export interface AnalysisDataset {
  id: string;
  name: string;
  dimensions: string[];
  measures: string[];
  rows: number;
  /** 演示态内存明细（仅取汇总样例，支撑透视/下钻/图表派生） */
  records?: AnalysisRecord[];
}

export interface SavedChart {
  id: string;
  name: string;
  dataset: string;
  chartType: 'bar' | 'line' | 'pie' | 'ring' | 'hbar';
  dim: string;
  measure: string;
  savedAt: string;
}

export type MaskAlgorithm = 'MASK' | 'ENCRYPT' | 'HASH' | 'REPLACE' | 'TRUNCATE';
export type MaskStatus = 'ACTIVE' | 'DISABLED';

export interface MaskRule {
  id: string;
  code: string;
  field: string;
  algorithm: MaskAlgorithm;
  roleExempt: string;
  status: MaskStatus;
}

export type ExportStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface ExportApproval {
  id: string;
  code: string;
  applicant: string;
  dataset: string;
  rowCount: number;
  purpose: string;
  status: ExportStatus;
}

export interface AccessLog {
  id: string;
  time: string;
  user: string;
  dataset: string;
  operation: string;
  result: '成功' | '失败';
  ip: string;
}

export type AnomalyType = 'OFF_HOUR' | 'OVER_EXPORT' | 'HIGH_FREQ' | 'AUTH_TRY';
export type AnomalyStatus = 'OPEN' | 'RESOLVED';

export interface Anomaly {
  id: string;
  code: string;
  user: string;
  type: AnomalyType;
  riskLevel: '高' | '中' | '低';
  status: AnomalyStatus;
  detail: string;
}

// ---------------- 枚举中文映射 ----------------

export const SOURCE_TYPE_MAP: Record<SourceType, string> = {
  FINANCE: '财务核算',
  ERP: 'ERP',
  CONTRACT: '合同',
  PURCHASE: '采购',
  HR: 'HR',
  FUND: '资金',
  IMAGE: '影像',
  EXTERNAL: '外部'
};
export const SOURCE_TYPE_OPTIONS = Object.entries(SOURCE_TYPE_MAP).map(([value, label]) => ({ label, value }));

export const CONNECT_MODE_MAP: Record<ConnectMode, string> = {
  DB: '直连数据库',
  API: 'API',
  FILE: '文件',
  INTERMEDIATE: '中间库'
};
export const CONNECT_MODE_OPTIONS = Object.entries(CONNECT_MODE_MAP).map(([value, label]) => ({ label, value }));

export const SOURCE_STATUS_MAP: Record<SourceStatus, string> = {
  CONNECTED: '已连接',
  ERROR: '连接异常',
  DISABLED: '停用',
  PENDING: '待配置'
};
export const SOURCE_STATUS_OPTIONS = Object.entries(SOURCE_STATUS_MAP).map(([value, label]) => ({ label, value }));

export const COLLECT_SCHEDULE_MAP: Record<CollectSchedule, string> = {
  DAILY: '每日',
  WEEKLY: '每周',
  MONTHLY: '每月',
  MANUAL: '手动',
  REALTIME: '实时'
};
export const COLLECT_SCHEDULE_OPTIONS = Object.entries(COLLECT_SCHEDULE_MAP).map(([value, label]) => ({
  label,
  value
}));

export const COLLECT_STATUS_MAP: Record<CollectStatus, string> = {
  WAITING: '待运行',
  RUNNING: '运行中',
  SUCCESS: '成功',
  FAILED: '失败',
  PAUSED: '已暂停'
};
export const COLLECT_STATUS_OPTIONS = Object.entries(COLLECT_STATUS_MAP).map(([value, label]) => ({ label, value }));

export const INDICATOR_DOMAIN_MAP: Record<IndicatorDomain, string> = {
  FINANCE: '财务',
  PURCHASE: '采购',
  SALES: '销售',
  FUND: '资金',
  PROJECT: '工程',
  ASSET: '资产',
  HR: '人力'
};
export const INDICATOR_DOMAIN_OPTIONS = Object.entries(INDICATOR_DOMAIN_MAP).map(([value, label]) => ({
  label,
  value
}));

export const INDICATOR_STATUS_MAP: Record<IndicatorStatus, string> = {
  ENABLED: '启用',
  DRAFT: '草稿',
  DISABLED: '停用'
};
export const INDICATOR_STATUS_OPTIONS = Object.entries(INDICATOR_STATUS_MAP).map(([value, label]) => ({
  label,
  value
}));

export const MODEL_TYPE_MAP: Record<ModelType, string> = {
  RULE: '规则型',
  STAT: '统计型',
  ML: '机器学习',
  GRAPH: '图分析'
};
export const MODEL_TYPE_OPTIONS = Object.entries(MODEL_TYPE_MAP).map(([value, label]) => ({ label, value }));

export const MODEL_STATUS_MAP: Record<ModelStatus, string> = {
  DRAFT: '草稿',
  TESTING: '测试中',
  PUBLISHED: '已发布',
  OFFLINE: '已下线'
};
export const MODEL_STATUS_OPTIONS = Object.entries(MODEL_STATUS_MAP).map(([value, label]) => ({ label, value }));

export const RUN_MODE_MAP: Record<RunMode, string> = {
  MANUAL: '手动',
  BY_PROJECT: '按项目',
  BY_OBJECT: '按对象',
  SCHEDULED: '定时'
};
export const RUN_MODE_OPTIONS = Object.entries(RUN_MODE_MAP).map(([value, label]) => ({ label, value }));

export const RUN_STATUS_MAP: Record<RunStatus, string> = {
  QUEUED: '排队中',
  RUNNING: '运行中',
  DONE: '已完成',
  FAILED: '失败'
};
export const RUN_STATUS_OPTIONS = Object.entries(RUN_STATUS_MAP).map(([value, label]) => ({ label, value }));

export const DOUBT_STATUS_MAP: Record<DoubtStatus, string> = {
  PENDING: '待核实',
  DISPATCHED: '已派单',
  FEEDBACK: '已反馈',
  TO_ISSUE: '已转问题',
  TO_CLUE: '已转线索',
  CLOSED: '已关闭'
};
export const DOUBT_STATUS_OPTIONS = Object.entries(DOUBT_STATUS_MAP).map(([value, label]) => ({ label, value }));

export const TRIGGER_KIND_MAP: Record<TriggerKind, string> = {
  THRESHOLD: '阈值',
  PERIOD: '周期',
  EVENT: '事件'
};
export const TRIGGER_KIND_OPTIONS = Object.entries(TRIGGER_KIND_MAP).map(([value, label]) => ({ label, value }));

export const ALERT_LEVEL_MAP: Record<AlertLevel, string> = {
  RED: '红色',
  ORANGE: '橙色',
  YELLOW: '黄色'
};
export const ALERT_LEVEL_OPTIONS = Object.entries(ALERT_LEVEL_MAP).map(([value, label]) => ({ label, value }));

export const ALERT_STATUS_MAP: Record<AlertStatus, string> = {
  PENDING: '待处置',
  PROCESSING: '处置中',
  DONE: '已处置',
  IGNORED: '已忽略'
};
export const ALERT_STATUS_OPTIONS = Object.entries(ALERT_STATUS_MAP).map(([value, label]) => ({ label, value }));

export const MASK_ALGORITHM_MAP: Record<MaskAlgorithm, string> = {
  MASK: '掩码',
  ENCRYPT: '加密',
  HASH: '哈希',
  REPLACE: '替换',
  TRUNCATE: '截断'
};
export const MASK_ALGORITHM_OPTIONS = Object.entries(MASK_ALGORITHM_MAP).map(([value, label]) => ({ label, value }));

export const EXPORT_STATUS_MAP: Record<ExportStatus, string> = {
  PENDING: '待审批',
  APPROVED: '已批准',
  REJECTED: '已驳回'
};
export const EXPORT_STATUS_OPTIONS = Object.entries(EXPORT_STATUS_MAP).map(([value, label]) => ({ label, value }));

export const ANOMALY_TYPE_MAP: Record<AnomalyType, string> = {
  OFF_HOUR: '非工作时间',
  OVER_EXPORT: '超量导出',
  HIGH_FREQ: '高频查询',
  AUTH_TRY: '越权尝试'
};
export const ANOMALY_TYPE_OPTIONS = Object.entries(ANOMALY_TYPE_MAP).map(([value, label]) => ({ label, value }));

// ---------------- 内存状态 ----------------

export const analyticsCoreState = reactive({
  sources: [] as AuditSource[],
  collectTasks: [] as CollectTask[],
  standards: [] as DataStandard[],
  cleanRules: [] as CleanRule[],
  masterAligns: [] as MasterAlign[],
  qualityReport: null as QualityReport | null,
  indicators: [] as AuditIndicator[],
  models: [] as AuditModel[],
  runs: [] as ModelRun[],
  doubts: [] as AuditDoubt[],
  monitorSchemes: [] as MonitorScheme[],
  alerts: [] as Alert[],
  datasets: [] as AnalysisDataset[],
  savedCharts: [] as SavedChart[],
  maskRules: [] as MaskRule[],
  exportApprovals: [] as ExportApproval[],
  accessLogs: [] as AccessLog[],
  anomalies: [] as Anomaly[]
});

const seedSources: AuditSource[] = [
  {
    id: 'src-01',
    code: 'DS-2026-01',
    name: '财务总账核算系统',
    type: 'FINANCE',
    connectMode: 'DB',
    system: 'SAP S/4HANA',
    dept: '财务部',
    owner: '陈静',
    syncFrequency: '每日 02:00',
    lastSyncAt: '2026-12-25 02:00',
    status: 'CONNECTED',
    remark: '只读账号接入，覆盖 2018 年至今凭证'
  },
  {
    id: 'src-02',
    code: 'DS-2026-02',
    name: '集团 ERP 业务台账',
    type: 'ERP',
    connectMode: 'DB',
    system: '用友 NC Cloud',
    dept: '运营管理部',
    owner: '刘伟',
    syncFrequency: '每日 03:30',
    lastSyncAt: '2026-12-25 03:30',
    status: 'CONNECTED',
    remark: '物料、采购、库存模块同步'
  },
  {
    id: 'src-03',
    code: 'DS-2026-03',
    name: '合同管理系统',
    type: 'CONTRACT',
    connectMode: 'API',
    system: '合同管理平台 V3',
    dept: '法务合规部',
    owner: '赵敏',
    syncFrequency: '每周一 01:00',
    lastSyncAt: '2026-12-22 01:00',
    status: 'CONNECTED',
    remark: '含合同正本扫描件索引'
  },
  {
    id: 'src-04',
    code: 'DS-2026-04',
    name: '采购订单与供应商库',
    type: 'PURCHASE',
    connectMode: 'INTERMEDIATE',
    system: 'SRM 供应商管理平台',
    dept: '采购部',
    owner: '孙强',
    syncFrequency: '每日 04:00',
    lastSyncAt: '2026-12-25 04:00',
    status: 'ERROR',
    remark: '中间库字段映射异常，待运维处理'
  },
  {
    id: 'src-05',
    code: 'DS-2026-05',
    name: '人力资源花名册',
    type: 'HR',
    connectMode: 'DB',
    system: 'e-HR 人力系统',
    dept: '人力资源部',
    owner: '周琳',
    syncFrequency: '每月 1 日',
    lastSyncAt: '2026-12-01 00:30',
    status: 'CONNECTED',
    remark: '含岗位、职级、入离职日期'
  },
  {
    id: 'src-06',
    code: 'DS-2026-06',
    name: '资金支付与银企直连',
    type: 'FUND',
    connectMode: 'API',
    system: '资金管理平台',
    dept: '资金部',
    owner: '吴鹏',
    syncFrequency: '实时',
    lastSyncAt: '2026-12-25 10:12',
    status: 'CONNECTED',
    remark: '支付流水 T+0 同步'
  },
  {
    id: 'src-07',
    code: 'DS-2026-07',
    name: '影像档案管理系统',
    type: 'IMAGE',
    connectMode: 'FILE',
    system: '档案影像库',
    dept: '综合档案室',
    owner: '郑芳',
    syncFrequency: '每日 05:00',
    lastSyncAt: '2026-12-25 05:00',
    status: 'DISABLED',
    remark: '影像 OCR 字段暂不开放'
  },
  {
    id: 'src-08',
    code: 'DS-2026-08',
    name: '外部工商资信库',
    type: 'EXTERNAL',
    connectMode: 'API',
    system: '企查查资信接口',
    dept: '审计部',
    owner: '审计组',
    syncFrequency: '按需',
    lastSyncAt: '2026-12-20 16:40',
    status: 'PENDING',
    remark: '接口配额与账号待确认'
  },
  {
    id: 'src-09',
    code: 'DS-2026-09',
    name: '费用报销系统',
    type: 'FINANCE',
    connectMode: 'DB',
    system: '费控报销平台',
    dept: '财务部',
    owner: '陈静',
    syncFrequency: '每日 02:30',
    lastSyncAt: '2026-12-25 02:30',
    status: 'CONNECTED',
    remark: '报销单、发票、审批轨迹'
  },
  {
    id: 'src-10',
    code: 'DS-2026-10',
    name: '工程项目台账',
    type: 'ERP',
    connectMode: 'INTERMEDIATE',
    system: '工程项管系统',
    dept: '工程管理部',
    owner: '林峰',
    syncFrequency: '每周五 22:00',
    lastSyncAt: '2026-12-19 22:00',
    status: 'ERROR',
    remark: '中间库连接超时，已记录工单'
  },
  {
    id: 'src-11',
    code: 'DS-2026-11',
    name: '销售订单与客户库',
    type: 'ERP',
    connectMode: 'API',
    system: 'CRM 客户管理平台',
    dept: '市场销售部',
    owner: '黄涛',
    syncFrequency: '每日 04:30',
    lastSyncAt: '2026-12-25 04:30',
    status: 'CONNECTED',
    remark: '客户主数据与销售订单'
  }
];

const seedCollectTasks: CollectTask[] = [
  {
    id: 'col-01',
    code: 'COL-2026-01',
    name: '总账凭证全量采集',
    sourceId: 'src-01',
    sourceName: '财务总账核算系统',
    targetTable: 'gl_voucher',
    schedule: 'DAILY',
    lastRunAt: '2026-12-25 02:05',
    lastResult: 'SUCCESS',
    durationSec: 86,
    rowCount: 48620,
    status: 'SUCCESS',
    logs: [{ time: '2026-12-25 02:05', level: 'INFO', message: '采集完成，写入 48620 行凭证' }]
  },
  {
    id: 'col-02',
    code: 'COL-2026-02',
    name: 'ERP 物料台账采集',
    sourceId: 'src-02',
    sourceName: '集团 ERP 业务台账',
    targetTable: 'erp_material',
    schedule: 'DAILY',
    lastRunAt: '2026-12-25 03:35',
    lastResult: 'SUCCESS',
    durationSec: 54,
    rowCount: 12048,
    status: 'SUCCESS',
    logs: [{ time: '2026-12-25 03:35', level: 'INFO', message: '物料台账增量同步完成' }]
  },
  {
    id: 'col-03',
    code: 'COL-2026-03',
    name: '合同台账周采集',
    sourceId: 'src-03',
    sourceName: '合同管理系统',
    targetTable: 'contract_main',
    schedule: 'WEEKLY',
    lastRunAt: '2026-12-22 01:05',
    lastResult: 'SUCCESS',
    durationSec: 120,
    rowCount: 3560,
    status: 'SUCCESS',
    logs: [{ time: '2026-12-22 01:05', level: 'INFO', message: '本周合同增量 216 份' }]
  },
  {
    id: 'col-04',
    code: 'COL-2026-04',
    name: '采购订单与供应商采集',
    sourceId: 'src-04',
    sourceName: '采购订单与供应商库',
    targetTable: 'srm_order',
    schedule: 'DAILY',
    lastRunAt: '2026-12-25 04:02',
    lastResult: 'FAILED',
    durationSec: 18,
    rowCount: 0,
    status: 'FAILED',
    logs: [{ time: '2026-12-25 04:02', level: 'ERROR', message: '中间库字段映射异常，写入中断' }]
  },
  {
    id: 'col-05',
    code: 'COL-2026-05',
    name: '花名册月度采集',
    sourceId: 'src-05',
    sourceName: '人力资源花名册',
    targetTable: 'hr_employee',
    schedule: 'MONTHLY',
    lastRunAt: '2026-12-01 00:35',
    lastResult: 'SUCCESS',
    durationSec: 32,
    rowCount: 2860,
    status: 'SUCCESS',
    logs: [{ time: '2026-12-01 00:35', level: 'INFO', message: '在职人员花名册同步完成' }]
  },
  {
    id: 'col-06',
    code: 'COL-2026-06',
    name: '支付流水实时接入',
    sourceId: 'src-06',
    sourceName: '资金支付与银企直连',
    targetTable: 'fund_payment',
    schedule: 'REALTIME',
    lastRunAt: '2026-12-25 10:12',
    lastResult: 'SUCCESS',
    durationSec: 4,
    rowCount: 1320,
    status: 'RUNNING',
    logs: [{ time: '2026-12-25 10:12', level: 'INFO', message: '实时流接入中，累计 1320 笔' }]
  },
  {
    id: 'col-07',
    code: 'COL-2026-07',
    name: '影像档案索引采集',
    sourceId: 'src-07',
    sourceName: '影像档案管理系统',
    targetTable: 'archive_image',
    schedule: 'DAILY',
    lastRunAt: '2026-12-24 05:00',
    lastResult: 'FAILED',
    durationSec: 9,
    rowCount: 0,
    status: 'PAUSED',
    logs: [{ time: '2026-12-24 05:00', level: 'WARN', message: '任务已暂停，等待影像接口开放' }]
  },
  {
    id: 'col-08',
    code: 'COL-2026-08',
    name: '外部资信按需采集',
    sourceId: 'src-08',
    sourceName: '外部工商资信库',
    targetTable: 'ext_credit',
    schedule: 'MANUAL',
    lastRunAt: '2026-12-20 16:40',
    lastResult: '-',
    durationSec: 0,
    rowCount: 0,
    status: 'WAITING',
    logs: [{ time: '2026-12-20 16:40', level: 'INFO', message: '等待接口配额确认后手动触发' }]
  },
  {
    id: 'col-09',
    code: 'COL-2026-09',
    name: '报销单据采集',
    sourceId: 'src-09',
    sourceName: '费用报销系统',
    targetTable: 'expense_report',
    schedule: 'DAILY',
    lastRunAt: '2026-12-25 02:35',
    lastResult: 'SUCCESS',
    durationSec: 41,
    rowCount: 6890,
    status: 'SUCCESS',
    logs: [{ time: '2026-12-25 02:35', level: 'INFO', message: '报销单与发票明细同步完成' }]
  },
  {
    id: 'col-10',
    code: 'COL-2026-10',
    name: '工程台账周采集',
    sourceId: 'src-10',
    sourceName: '工程项目台账',
    targetTable: 'project_ledger',
    schedule: 'WEEKLY',
    lastRunAt: '2026-12-19 22:05',
    lastResult: 'FAILED',
    durationSec: 15,
    rowCount: 0,
    status: 'FAILED',
    logs: [{ time: '2026-12-19 22:05', level: 'ERROR', message: '中间库连接超时，任务中断' }]
  },
  {
    id: 'col-11',
    code: 'COL-2026-11',
    name: '销售订单日采集',
    sourceId: 'src-11',
    sourceName: '销售订单与客户库',
    targetTable: 'crm_order',
    schedule: 'DAILY',
    lastRunAt: '2026-12-25 04:35',
    lastResult: 'SUCCESS',
    durationSec: 38,
    rowCount: 9420,
    status: 'SUCCESS',
    logs: [{ time: '2026-12-25 04:35', level: 'INFO', message: '客户主数据与销售订单同步完成' }]
  }
];

const seedStandards: DataStandard[] = [
  {
    id: 'std-01',
    code: 'STD-2026-01',
    field: '凭证日期',
    caliber: '记账凭证制单日期，YYYY-MM-DD',
    dataType: '日期',
    dept: '财务部',
    status: 'ACTIVE'
  },
  {
    id: 'std-02',
    code: 'STD-2026-02',
    field: '供应商编码',
    caliber: '统一社会信用代码，18 位',
    dataType: '文本',
    dept: '采购部',
    status: 'ACTIVE'
  },
  {
    id: 'std-03',
    code: 'STD-2026-03',
    field: '合同金额',
    caliber: '含税人民币金额，单位元，保留两位小数',
    dataType: '数值',
    dept: '法务合规部',
    status: 'ACTIVE'
  },
  {
    id: 'std-04',
    code: 'STD-2026-04',
    field: '员工工号',
    caliber: '员工唯一编号，字母+数字组合',
    dataType: '文本',
    dept: '人力资源部',
    status: 'ACTIVE'
  },
  {
    id: 'std-05',
    code: 'STD-2026-05',
    field: '付款币种',
    caliber: '人民币 CNY，外币须标注币种与汇率',
    dataType: '枚举',
    dept: '资金部',
    status: 'ACTIVE'
  },
  {
    id: 'std-06',
    code: 'STD-2026-06',
    field: '项目编号',
    caliber: '项目主数据编号，与工程项管系统一致',
    dataType: '文本',
    dept: '工程管理部',
    status: 'DRAFT'
  },
  {
    id: 'std-07',
    code: 'STD-2026-07',
    field: '客户编码',
    caliber: 'CRM 客户唯一编码，含客户分级标识',
    dataType: '文本',
    dept: '市场销售部',
    status: 'ACTIVE'
  },
  {
    id: 'std-08',
    code: 'STD-2026-08',
    field: '发票号码',
    caliber: '增值税发票号码，8-20 位数字',
    dataType: '文本',
    dept: '财务部',
    status: 'DRAFT'
  }
];

const seedCleanRules: CleanRule[] = [
  {
    id: 'cln-01',
    code: 'CLN-01',
    description: '凭证号空值或重复编号剔除',
    hitAction: '标记异常并进入质量问题清单',
    hitRate: 12.4,
    status: 'ACTIVE'
  },
  {
    id: 'cln-02',
    code: 'CLN-02',
    description: '供应商名称与信用代码不一致对齐',
    hitAction: '按主数据规则匹配并回填编码',
    hitRate: 8.7,
    status: 'ACTIVE'
  },
  {
    id: 'cln-03',
    code: 'CLN-03',
    description: '合同金额非数值字符清洗',
    hitAction: '去除千分位逗号与空格后转数值',
    hitRate: 21.3,
    status: 'ACTIVE'
  },
  {
    id: 'cln-04',
    code: 'CLN-04',
    description: '日期格式统一为 YYYY-MM-DD',
    hitAction: '解析多种格式后标准化落库',
    hitRate: 6.1,
    status: 'ACTIVE'
  },
  {
    id: 'cln-05',
    code: 'CLN-05',
    description: '往来单位简称与全称对齐',
    hitAction: '按别名表映射并保留原始名称',
    hitRate: 15.8,
    status: 'ACTIVE'
  },
  {
    id: 'cln-06',
    code: 'CLN-06',
    description: '离职人员单据归属复核',
    hitAction: '标记离职人员名下未结单据',
    hitRate: 3.4,
    status: 'DISABLED'
  },
  {
    id: 'cln-07',
    code: 'CLN-07',
    description: '重复报销单据识别',
    hitAction: '按发票号码+金额+日期聚类查重',
    hitRate: 4.9,
    status: 'ACTIVE'
  },
  {
    id: 'cln-08',
    code: 'CLN-08',
    description: '外币汇率缺失补录',
    hitAction: '挂起待财务确认币种与汇率',
    hitRate: 2.2,
    status: 'ACTIVE'
  }
];

const seedMasterAligns: MasterAlign[] = [
  { id: 'mal-01', object: '供应商主数据', systemMapping: 'ERP 供应商 ↔ SRM 供应商 ↔ 合同对方', alignRate: 96.2 },
  { id: 'mal-02', object: '客户主数据', systemMapping: 'CRM 客户 ↔ 销售订单客户 ↔ 开票抬头', alignRate: 93.8 },
  { id: 'mal-03', object: '员工主数据', systemMapping: 'e-HR 员工 ↔ 报销经办人 ↔ 审批人', alignRate: 98.1 },
  { id: 'mal-04', object: '项目主数据', systemMapping: '工程项管项目 ↔ 总账成本中心 ↔ 合同项目', alignRate: 88.4 },
  { id: 'mal-05', object: '物料主数据', systemMapping: 'ERP 物料 ↔ SRM 采购物料 ↔ 库存台账', alignRate: 91.6 },
  { id: 'mal-06', object: '组织架构主数据', systemMapping: 'HR 部门 ↔ 财务成本中心 ↔ 审批组织', alignRate: 94.7 }
];

const seedQualityReport: QualityReport = {
  id: 'qrep-01',
  period: '2026 年 12 月',
  scores: [
    { dimension: '完整性', score: 92.4 },
    { dimension: '准确性', score: 88.6 },
    { dimension: '一致性', score: 90.1 },
    { dimension: '及时性', score: 95.3 }
  ],
  issues: [
    { id: 'qis-01', dimension: '完整性', description: '采购订单供应商编码缺失 326 条', severity: '中' },
    { id: 'qis-02', dimension: '准确性', description: '合同金额含非数值字符 174 条', severity: '中' },
    { id: 'qis-03', dimension: '一致性', description: '项目编号跨系统口径不一致 58 条', severity: '高' },
    { id: 'qis-04', dimension: '及时性', description: '影像档案索引延迟超过 24 小时', severity: '低' }
  ]
};

const seedIndicators: AuditIndicator[] = [
  {
    id: 'idc-01',
    code: 'IDC-2026-01',
    name: '大额费用报销占比',
    domain: 'FINANCE',
    caliber: '单笔 5 万元及以上报销金额占当月报销总额比例',
    formula: 'Σ(单笔≥5万元报销金额) / Σ(全部报销金额)',
    source: '费用报销系统',
    threshold: '占比 > 20% 预警',
    modelCount: 3,
    status: 'ENABLED'
  },
  {
    id: 'idc-02',
    code: 'IDC-2026-02',
    name: '供应商集中度',
    domain: 'PURCHASE',
    caliber: '前 10 大供应商采购额占年度采购总额比例',
    formula: 'TOP10 供应商采购额 / 年度采购总额',
    source: 'SRM 供应商管理平台',
    threshold: '占比 > 60% 关注',
    modelCount: 2,
    status: 'ENABLED'
  },
  {
    id: 'idc-03',
    code: 'IDC-2026-03',
    name: '关联交易占比',
    domain: 'SALES',
    caliber: '与关联方发生的购销金额占同期购销总额比例',
    formula: '关联方交易金额 / 购销总额',
    source: 'CRM + 合同系统',
    threshold: '占比 > 15% 预警',
    modelCount: 4,
    status: 'ENABLED'
  },
  {
    id: 'idc-04',
    code: 'IDC-2026-04',
    name: '资金支付集中度',
    domain: 'FUND',
    caliber: '单日向同一收款方支付金额占当日支付总额比例',
    formula: '单收款方支付额 / 当日支付总额',
    source: '资金管理平台',
    threshold: '占比 > 30% 预警',
    modelCount: 2,
    status: 'ENABLED'
  },
  {
    id: 'idc-05',
    code: 'IDC-2026-05',
    name: '工程变更签证率',
    domain: 'PROJECT',
    caliber: '工程变更签证金额占合同初始金额比例',
    formula: '签证变更总额 / 合同初始金额',
    source: '工程项管系统',
    threshold: '比例 > 10% 关注',
    modelCount: 2,
    status: 'ENABLED'
  },
  {
    id: 'idc-06',
    code: 'IDC-2026-06',
    name: '资产盘亏差异率',
    domain: 'ASSET',
    caliber: '盘点盘亏资产原值占账面资产原值比例',
    formula: '盘亏原值 / 账面资产原值',
    source: '固定资产台账',
    threshold: '比例 > 2% 预警',
    modelCount: 1,
    status: 'DRAFT'
  },
  {
    id: 'idc-07',
    code: 'IDC-2026-07',
    name: '关键岗位人员变动率',
    domain: 'HR',
    caliber: '采购、财务、资金等关键岗位年度离职人数占比',
    formula: '关键岗位离职人数 / 关键岗位编制人数',
    source: 'e-HR 人力系统',
    threshold: '比例 > 15% 关注',
    modelCount: 1,
    status: 'ENABLED'
  },
  {
    id: 'idc-08',
    code: 'IDC-2026-08',
    name: '长期挂账往来款占比',
    domain: 'FINANCE',
    caliber: '账龄超过 1 年的往来款项占往来款总额比例',
    formula: '1 年以上往来款 / 往来款总额',
    source: '财务总账系统',
    threshold: '占比 > 25% 预警',
    modelCount: 3,
    status: 'ENABLED'
  },
  {
    id: 'idc-09',
    code: 'IDC-2026-09',
    name: '单笔超预算采购占比',
    domain: 'PURCHASE',
    caliber: '超预算采购订单金额占同期采购总额比例',
    formula: '超预算订单金额 / 采购总额',
    source: 'SRM 采购平台',
    threshold: '占比 > 8% 关注',
    modelCount: 2,
    status: 'ENABLED'
  },
  {
    id: 'idc-10',
    code: 'IDC-2026-10',
    name: '销售折让异常率',
    domain: 'SALES',
    caliber: '折让金额占销售合同金额比例超出历史区间的订单占比',
    formula: '折让异常订单额 / 销售总额',
    source: 'CRM 客户管理平台',
    threshold: '占比 > 5% 预警',
    modelCount: 1,
    status: 'DRAFT'
  },
  {
    id: 'idc-11',
    code: 'IDC-2026-11',
    name: '付款审批越级率',
    domain: 'FUND',
    caliber: '付款审批人级别低于制度要求的支付笔数占比',
    formula: '越级审批笔数 / 付款总笔数',
    source: '资金管理平台',
    threshold: '比例 > 1% 预警',
    modelCount: 2,
    status: 'DISABLED'
  },
  {
    id: 'idc-12',
    code: 'IDC-2026-12',
    name: '费用跨期入账金额',
    domain: 'FINANCE',
    caliber: '次月及以后入账的当期费用金额合计',
    formula: 'Σ(跨期入账费用金额)',
    source: '费用报销系统',
    threshold: '金额 > 50 万元 预警',
    modelCount: 2,
    status: 'ENABLED'
  }
];

const seedModels: AuditModel[] = [
  {
    id: 'mdl-01',
    code: 'MDL-2026-01',
    name: '大额异常费用报销模型',
    type: 'RULE',
    version: 'V1.3',
    status: 'PUBLISHED',
    fields: ['报销单号', '金额', '经办人', '费用类型', '审批人', '报销日期'],
    filters: '金额 ≥ 5 万元 且 审批人级别低于部门负责人',
    joinTables: ['expense_report', 'hr_employee'],
    groupBy: '经办人',
    threshold: '金额 ≥ 50000',
    sqlPreview:
      'SELECT applicant, SUM(amount) AS total\nFROM expense_report\nWHERE amount >= 50000\nGROUP BY applicant\nHAVING COUNT(*) >= 3;',
    params: ['amountThreshold', 'minCount'],
    backtested: true,
    backtestHitCount: 86,
    backtestAccuracy: 82.5
  },
  {
    id: 'mdl-02',
    code: 'MDL-2026-02',
    name: '供应商围标串标识别模型',
    type: 'GRAPH',
    version: 'V0.9',
    status: 'TESTING',
    fields: ['供应商', '中标项目', '联系人', '银行账户', '注册地址'],
    filters: '同一联系人 / 账户 / 地址关联多个投标主体',
    joinTables: ['srm_order', 'supplier_contact'],
    groupBy: '中标项目',
    threshold: '关联主体数 ≥ 2',
    sqlPreview:
      'SELECT project_id, supplier_id, contact, bank_account\nFROM supplier_contact\nGROUP BY project_id, contact, bank_account\nHAVING COUNT(DISTINCT supplier_id) >= 2;',
    params: ['minSuppliers'],
    backtested: true,
    backtestHitCount: 14,
    backtestAccuracy: 76.0
  },
  {
    id: 'mdl-03',
    code: 'MDL-2026-03',
    name: '长期挂账往来款筛查模型',
    type: 'RULE',
    version: 'V1.0',
    status: 'PUBLISHED',
    fields: ['往来单位', '账龄', '余额', '发生时间'],
    filters: '账龄 > 365 天 且 余额 ≠ 0',
    joinTables: ['gl_voucher', 'ar_ap_balance'],
    groupBy: '往来单位',
    threshold: '账龄 > 365 天',
    sqlPreview: 'SELECT partner, balance, aging_days\nFROM ar_ap_balance\nWHERE aging_days > 365 AND balance <> 0;',
    params: ['agingDays'],
    backtested: true,
    backtestHitCount: 132,
    backtestAccuracy: 88.2
  },
  {
    id: 'mdl-04',
    code: 'MDL-2026-04',
    name: '采购价格偏离度模型',
    type: 'STAT',
    version: 'V0.7',
    status: 'TESTING',
    fields: ['物料', '采购单价', '历史均价', '采购数量'],
    filters: '单价偏离历史均价 ±20% 以上',
    joinTables: ['erp_material', 'srm_order'],
    groupBy: '物料',
    threshold: '偏离度 > 20%',
    sqlPreview:
      'SELECT material_id, price, avg_price, (price - avg_price) / avg_price AS dev\nFROM srm_order o JOIN material_price p ON o.material_id = p.id;',
    params: ['devThreshold'],
    backtested: true,
    backtestHitCount: 58,
    backtestAccuracy: 71.4
  },
  {
    id: 'mdl-05',
    code: 'MDL-2026-05',
    name: '异常资金支付模型',
    type: 'RULE',
    version: 'V1.1',
    status: 'PUBLISHED',
    fields: ['收款方', '支付金额', '支付时间', '审批人'],
    filters: '非工作时间支付 或 单日累计支付超阈值',
    joinTables: ['fund_payment'],
    groupBy: '收款方',
    threshold: '金额 ≥ 100 万',
    sqlPreview:
      'SELECT payee, SUM(amount) AS pay_total\nFROM fund_payment\nGROUP BY payee\nHAVING SUM(amount) >= 1000000;',
    params: ['amountThreshold', 'offHour'],
    backtested: true,
    backtestHitCount: 41,
    backtestAccuracy: 79.8
  },
  {
    id: 'mdl-06',
    code: 'MDL-2026-06',
    name: '工程签证异常模型',
    type: 'STAT',
    version: 'V0.5',
    status: 'DRAFT',
    fields: ['项目', '合同金额', '签证金额', '变更次数'],
    filters: '签证金额占合同金额 > 10%',
    joinTables: ['project_ledger', 'contract_main'],
    groupBy: '项目',
    threshold: '签证占比 > 10%',
    sqlPreview:
      'SELECT project_id, contract_amount, visa_amount,\n  visa_amount / contract_amount AS ratio\nFROM project_ledger\nWHERE visa_amount / contract_amount > 0.1;',
    params: ['ratioThreshold'],
    backtested: false,
    backtestHitCount: 0,
    backtestAccuracy: 0
  },
  {
    id: 'mdl-07',
    code: 'MDL-2026-07',
    name: '关联交易识别模型',
    type: 'ML',
    version: 'V0.3',
    status: 'DRAFT',
    fields: ['交易双方', '股权关系', '交易金额', '定价区间'],
    filters: '股权 / 任职 / 资金往来关联的双方交易',
    joinTables: ['crm_order', 'relation_graph'],
    groupBy: '交易双方',
    threshold: '关联置信度 ≥ 0.7',
    sqlPreview: 'SELECT a, b, amount, confidence\nFROM relation_graph\nWHERE confidence >= 0.7;',
    params: ['confidence'],
    backtested: false,
    backtestHitCount: 0,
    backtestAccuracy: 0
  },
  {
    id: 'mdl-08',
    code: 'MDL-2026-08',
    name: '重复报销查重模型',
    type: 'RULE',
    version: 'V1.2',
    status: 'PUBLISHED',
    fields: ['发票号码', '金额', '报销日期', '经办人'],
    filters: '发票号码 + 金额 + 日期重复出现',
    joinTables: ['expense_report', 'invoice'],
    groupBy: '发票号码',
    threshold: '同发票出现 ≥ 2 次',
    sqlPreview: 'SELECT invoice_no, COUNT(*) AS cnt\nFROM expense_report\nGROUP BY invoice_no\nHAVING COUNT(*) >= 2;',
    params: ['minCount'],
    backtested: true,
    backtestHitCount: 23,
    backtestAccuracy: 91.3
  },
  {
    id: 'mdl-09',
    code: 'MDL-2026-09',
    name: '客户折让异常模型',
    type: 'STAT',
    version: 'V0.6',
    status: 'TESTING',
    fields: ['客户', '折让率', '历史区间', '订单金额'],
    filters: '折让率超出历史均值 ±3 倍标准差',
    joinTables: ['crm_order'],
    groupBy: '客户',
    threshold: '折让率 > μ+3σ',
    sqlPreview:
      'SELECT customer_id, discount_rate, avg_rate, std_rate\nFROM customer_discount\nWHERE discount_rate > avg_rate + 3 * std_rate;',
    params: ['sigma'],
    backtested: true,
    backtestHitCount: 17,
    backtestAccuracy: 68.9
  },
  {
    id: 'mdl-10',
    code: 'MDL-2026-10',
    name: '离职人员挂账模型',
    type: 'RULE',
    version: 'V0.4',
    status: 'OFFLINE',
    fields: ['经办人', '离职日期', '未结单据金额'],
    filters: '已离职经办人名下仍有未结单据',
    joinTables: ['expense_report', 'hr_employee'],
    groupBy: '经办人',
    threshold: '离职后仍有单据',
    sqlPreview:
      'SELECT applicant, amount\nFROM expense_report e\nJOIN hr_employee h ON e.applicant = h.emp_no\nWHERE h.leave_date IS NOT NULL;',
    params: [],
    backtested: true,
    backtestHitCount: 9,
    backtestAccuracy: 85.6
  }
];

const seedRuns: ModelRun[] = [
  {
    id: 'run-01',
    code: 'RUN-2026-001',
    modelId: 'mdl-01',
    modelName: '大额异常费用报销模型',
    runMode: 'MANUAL',
    paramSummary: '金额阈值 5 万元；最少命中 3 笔',
    startedAt: '2026-12-25 09:12',
    durationSec: 24,
    hitCount: 38,
    suspectCount: 12,
    status: 'DONE',
    hits: [
      { object: '华南分公司 · 李明', amount: 68.4, reason: '半月内 4 笔 5 万元以上报销' },
      { object: '营销中心 · 王芳', amount: 52.7, reason: '费用类型与发票内容不符' }
    ]
  },
  {
    id: 'run-02',
    code: 'RUN-2026-002',
    modelId: 'mdl-03',
    modelName: '长期挂账往来款筛查模型',
    runMode: 'BY_PROJECT',
    paramSummary: '账龄阈值 365 天；按项目归集',
    startedAt: '2026-12-25 08:40',
    durationSec: 31,
    hitCount: 56,
    suspectCount: 19,
    status: 'DONE',
    hits: [{ object: '设备采购部 · 华信贸易', amount: 210.0, reason: '账龄 486 天挂账' }]
  },
  {
    id: 'run-03',
    code: 'RUN-2026-003',
    modelId: 'mdl-05',
    modelName: '异常资金支付模型',
    runMode: 'SCHEDULED',
    paramSummary: '金额阈值 100 万元；非工作时间识别',
    startedAt: '2026-12-25 06:00',
    durationSec: 18,
    hitCount: 22,
    suspectCount: 8,
    status: 'DONE',
    hits: [{ object: '资金部 · 恒通建材', amount: 320.5, reason: '周六晚间累计支付超阈值' }]
  },
  {
    id: 'run-04',
    code: 'RUN-2026-004',
    modelId: 'mdl-08',
    modelName: '重复报销查重模型',
    runMode: 'MANUAL',
    paramSummary: '同发票出现 ≥ 2 次',
    startedAt: '2026-12-25 07:55',
    durationSec: 12,
    hitCount: 9,
    suspectCount: 4,
    status: 'DONE',
    hits: [{ object: '综合管理部 · 张伟', amount: 1.8, reason: '发票号码重复报销' }]
  },
  {
    id: 'run-05',
    code: 'RUN-2026-005',
    modelId: 'mdl-02',
    modelName: '供应商围标串标识别模型',
    runMode: 'BY_OBJECT',
    paramSummary: '关联主体数 ≥ 2；按联系人 / 账户 / 地址',
    startedAt: '2026-12-25 10:05',
    durationSec: 42,
    hitCount: 6,
    suspectCount: 3,
    status: 'RUNNING',
    hits: []
  },
  {
    id: 'run-06',
    code: 'RUN-2026-006',
    modelId: 'mdl-04',
    modelName: '采购价格偏离度模型',
    runMode: 'SCHEDULED',
    paramSummary: '偏离度 ±20%；近 90 天订单',
    startedAt: '2026-12-25 05:30',
    durationSec: 27,
    hitCount: 0,
    suspectCount: 0,
    status: 'FAILED',
    hits: []
  },
  {
    id: 'run-07',
    code: 'RUN-2026-007',
    modelId: 'mdl-01',
    modelName: '大额异常费用报销模型',
    runMode: 'BY_OBJECT',
    paramSummary: '按分公司对象归集',
    startedAt: '2026-12-24 17:20',
    durationSec: 22,
    hitCount: 31,
    suspectCount: 10,
    status: 'DONE',
    hits: [{ object: '华东分公司 · 陈勇', amount: 44.2, reason: '差旅费票据集中在月末' }]
  },
  {
    id: 'run-08',
    code: 'RUN-2026-008',
    modelId: 'mdl-09',
    modelName: '客户折让异常模型',
    runMode: 'MANUAL',
    paramSummary: '折让率超出 μ+3σ',
    startedAt: '2026-12-24 15:48',
    durationSec: 19,
    hitCount: 5,
    suspectCount: 2,
    status: 'QUEUED',
    hits: []
  },
  {
    id: 'run-09',
    code: 'RUN-2026-009',
    modelId: 'mdl-03',
    modelName: '长期挂账往来款筛查模型',
    runMode: 'SCHEDULED',
    paramSummary: '账龄阈值 365 天',
    startedAt: '2026-12-24 06:00',
    durationSec: 29,
    hitCount: 49,
    suspectCount: 16,
    status: 'DONE',
    hits: [{ object: '工程一部 · 城建院', amount: 356.8, reason: '账龄 612 天挂账未清理' }]
  },
  {
    id: 'run-10',
    code: 'RUN-2026-010',
    modelId: 'mdl-05',
    modelName: '异常资金支付模型',
    runMode: 'BY_PROJECT',
    paramSummary: '按项目归集支付流水',
    startedAt: '2026-12-24 09:14',
    durationSec: 16,
    hitCount: 18,
    suspectCount: 6,
    status: 'DONE',
    hits: [{ object: '基建项目 · 路桥分包商', amount: 187.3, reason: '预付款未按节点支付' }]
  },
  {
    id: 'run-11',
    code: 'RUN-2026-011',
    modelId: 'mdl-08',
    modelName: '重复报销查重模型',
    runMode: 'SCHEDULED',
    paramSummary: '同发票出现 ≥ 2 次',
    startedAt: '2026-12-24 05:30',
    durationSec: 11,
    hitCount: 7,
    suspectCount: 3,
    status: 'DONE',
    hits: [{ object: '财务部 · 刘洋', amount: 0.9, reason: '同一餐饮发票两次提交' }]
  }
];

const seedDoubts: AuditDoubt[] = [
  {
    id: 'dbt-01',
    code: 'DBT-2026-01',
    modelName: '大额异常费用报销模型',
    object: '华南分公司 · 李明',
    amount: 68.4,
    riskScore: 86,
    reason: '半月内 4 笔 5 万元以上报销，费用类型集中在业务招待',
    hitDetails: [
      '报销单 BX-2026-1187 金额 18.6 万',
      '报销单 BX-2026-1192 金额 16.2 万',
      '报销单 BX-2026-1204 金额 17.9 万'
    ],
    status: 'PENDING',
    foundAt: '2026-12-25 09:15',
    assignee: '',
    issueCode: '',
    clueCode: ''
  },
  {
    id: 'dbt-02',
    code: 'DBT-2026-02',
    modelName: '长期挂账往来款筛查模型',
    object: '设备采购部 · 华信贸易',
    amount: 210.0,
    riskScore: 78,
    reason: '账龄 486 天挂账，长期未清理且无对账记录',
    hitDetails: ['往来款余额 210.0 万元', '最近一次发生 2025-08-12'],
    status: 'DISPATCHED',
    foundAt: '2026-12-25 08:42',
    assignee: '王建国',
    issueCode: '',
    clueCode: ''
  },
  {
    id: 'dbt-03',
    code: 'DBT-2026-03',
    modelName: '异常资金支付模型',
    object: '资金部 · 恒通建材',
    amount: 320.5,
    riskScore: 91,
    reason: '周六晚间累计支付超阈值，收款方为新设供应商',
    hitDetails: [
      '支付流水 PAY-2026-0881 120.0 万',
      '支付流水 PAY-2026-0884 105.5 万',
      '支付流水 PAY-2026-0889 95.0 万'
    ],
    status: 'FEEDBACK',
    foundAt: '2026-12-25 06:02',
    assignee: '陈晓梅',
    issueCode: '',
    clueCode: ''
  },
  {
    id: 'dbt-04',
    code: 'DBT-2026-04',
    modelName: '重复报销查重模型',
    object: '综合管理部 · 张伟',
    amount: 1.8,
    riskScore: 64,
    reason: '同一餐饮发票号码在两次报销中重复出现',
    hitDetails: ['发票号码 0441700012345', '两次报销金额均为 0.9 万'],
    status: 'TO_ISSUE',
    foundAt: '2026-12-25 07:58',
    assignee: '李慧',
    issueCode: 'ISS-2026-017',
    clueCode: ''
  },
  {
    id: 'dbt-05',
    code: 'DBT-2026-05',
    modelName: '供应商围标串标识别模型',
    object: '办公家具采购项目',
    amount: 456.0,
    riskScore: 82,
    reason: '三家投标主体联系电话与银行账户存在交叉',
    hitDetails: ['供应商 A 与 B 共用联系人', '供应商 B 与 C 收款账户一致'],
    status: 'PENDING',
    foundAt: '2026-12-25 10:08',
    assignee: '',
    issueCode: '',
    clueCode: ''
  },
  {
    id: 'dbt-06',
    code: 'DBT-2026-06',
    modelName: '长期挂账往来款筛查模型',
    object: '工程一部 · 城建院',
    amount: 356.8,
    riskScore: 74,
    reason: '账龄 612 天挂账未清理，合同已验收',
    hitDetails: ['往来款余额 356.8 万元', '验收日期 2025-06-30'],
    status: 'TO_CLUE',
    foundAt: '2026-12-24 06:05',
    assignee: '王建国',
    issueCode: '',
    clueCode: 'CLUE-2026-009'
  },
  {
    id: 'dbt-07',
    code: 'DBT-2026-07',
    modelName: '大额异常费用报销模型',
    object: '华东分公司 · 陈勇',
    amount: 44.2,
    riskScore: 71,
    reason: '差旅费票据集中在月末，连号发票占比高',
    hitDetails: ['报销单 BX-2026-1045 金额 15.1 万', '报销单 BX-2026-1049 金额 14.3 万'],
    status: 'DISPATCHED',
    foundAt: '2026-12-24 17:22',
    assignee: '赵磊',
    issueCode: '',
    clueCode: ''
  },
  {
    id: 'dbt-08',
    code: 'DBT-2026-08',
    modelName: '异常资金支付模型',
    object: '基建项目 · 路桥分包商',
    amount: 187.3,
    riskScore: 69,
    reason: '预付款支付进度超出合同节点约定',
    hitDetails: ['预付款占合同额 40%', '节点进度 25%'],
    status: 'FEEDBACK',
    foundAt: '2026-12-24 09:16',
    assignee: '陈晓梅',
    issueCode: '',
    clueCode: ''
  },
  {
    id: 'dbt-09',
    code: 'DBT-2026-09',
    modelName: '重复报销查重模型',
    object: '财务部 · 刘洋',
    amount: 0.9,
    riskScore: 58,
    reason: '同一餐饮发票两次提交，金额一致',
    hitDetails: ['发票号码 0441700098765'],
    status: 'CLOSED',
    foundAt: '2026-12-24 05:33',
    assignee: '李慧',
    issueCode: '',
    clueCode: ''
  },
  {
    id: 'dbt-10',
    code: 'DBT-2026-10',
    modelName: '采购价格偏离度模型',
    object: '钢材采购 · 一批',
    amount: 96.5,
    riskScore: 67,
    reason: '单价偏离近 90 天历史均价 24%',
    hitDetails: ['采购单价 4850 元/吨', '历史均价 3910 元/吨'],
    status: 'PENDING',
    foundAt: '2026-12-23 16:40',
    assignee: '',
    issueCode: '',
    clueCode: ''
  },
  {
    id: 'dbt-11',
    code: 'DBT-2026-11',
    modelName: '关联交易识别模型',
    object: '贸易板块 · 关联方往来',
    amount: 520.0,
    riskScore: 88,
    reason: '双方存在任职与资金往来关联，定价偏离市场区间',
    hitDetails: ['关联置信度 0.82', '定价偏离区间 18%'],
    status: 'PENDING',
    foundAt: '2026-12-23 14:12',
    assignee: '',
    issueCode: '',
    clueCode: ''
  },
  {
    id: 'dbt-12',
    code: 'DBT-2026-12',
    modelName: '工程签证异常模型',
    object: '宿舍楼改造项目',
    amount: 128.6,
    riskScore: 73,
    reason: '签证变更金额占合同金额 13.5%，超出关注阈值',
    hitDetails: ['合同金额 952.0 万', '签证金额 128.6 万'],
    status: 'TO_ISSUE',
    foundAt: '2026-12-22 11:26',
    assignee: '孙建华',
    issueCode: 'ISS-2026-015',
    clueCode: ''
  }
];

const seedMonitorSchemes: MonitorScheme[] = [
  {
    id: 'mon-01',
    code: 'MON-2026-01',
    name: '大额支付阈值监测',
    object: '资金支付流水',
    triggerKind: 'THRESHOLD',
    triggerCondition: '单笔支付 ≥ 100 万元',
    frequency: '实时',
    dept: '资金部',
    enabled: true,
    lastTriggerAt: '2026-12-25 10:02',
    triggerCount: 18,
    records: [{ time: '2026-12-25 10:02', condition: '单笔 100 万元', detail: '恒通建材支付 120.0 万触发阈值' }]
  },
  {
    id: 'mon-02',
    code: 'MON-2026-02',
    name: '采购订单超预算监测',
    object: '采购订单',
    triggerKind: 'THRESHOLD',
    triggerCondition: '订单金额超部门预算 8%',
    frequency: '每日',
    dept: '采购部',
    enabled: true,
    lastTriggerAt: '2026-12-25 04:20',
    triggerCount: 7,
    records: [{ time: '2026-12-25 04:20', condition: '超预算 8%', detail: '办公设备采购超预算 12.4%' }]
  },
  {
    id: 'mon-03',
    code: 'MON-2026-03',
    name: '往来款账龄周期监测',
    object: '往来款余额',
    triggerKind: 'PERIOD',
    triggerCondition: '每月 1 日扫描账龄 ≥ 365 天款项',
    frequency: '每月',
    dept: '财务部',
    enabled: true,
    lastTriggerAt: '2026-12-01 00:10',
    triggerCount: 12,
    records: [{ time: '2026-12-01 00:10', condition: '账龄 365 天', detail: '筛查出长期挂账 49 笔' }]
  },
  {
    id: 'mon-04',
    code: 'MON-2026-04',
    name: '新供应商首单监测',
    object: '供应商主数据',
    triggerKind: 'EVENT',
    triggerCondition: '新注册供应商产生首笔订单时触发',
    frequency: '事件驱动',
    dept: '采购部',
    enabled: true,
    lastTriggerAt: '2026-12-24 15:36',
    triggerCount: 5,
    records: [{ time: '2026-12-24 15:36', condition: '新供应商首单', detail: '恒通建材首单 120.0 万' }]
  },
  {
    id: 'mon-05',
    code: 'MON-2026-05',
    name: '报销连号发票监测',
    object: '报销单据',
    triggerKind: 'THRESHOLD',
    triggerCondition: '同经办人连号发票 ≥ 3 张',
    frequency: '每日',
    dept: '财务部',
    enabled: false,
    lastTriggerAt: '2026-12-20 02:40',
    triggerCount: 3,
    records: [{ time: '2026-12-20 02:40', condition: '连号发票 3 张', detail: '业务招待发票连号 4 张' }]
  },
  {
    id: 'mon-06',
    code: 'MON-2026-06',
    name: '工程签证变更监测',
    object: '工程签证单',
    triggerKind: 'THRESHOLD',
    triggerCondition: '签证金额占合同额 > 10%',
    frequency: '每周',
    dept: '工程管理部',
    enabled: true,
    lastTriggerAt: '2026-12-22 18:00',
    triggerCount: 6,
    records: [{ time: '2026-12-22 18:00', condition: '签证占比 10%', detail: '宿舍楼改造项目签证占比 13.5%' }]
  },
  {
    id: 'mon-07',
    code: 'MON-2026-07',
    name: '关键岗位人员变动监测',
    object: '员工花名册',
    triggerKind: 'EVENT',
    triggerCondition: '采购 / 财务 / 资金岗位离职触发',
    frequency: '事件驱动',
    dept: '人力资源部',
    enabled: true,
    lastTriggerAt: '2026-12-18 10:20',
    triggerCount: 2,
    records: [{ time: '2026-12-18 10:20', condition: '关键岗位离职', detail: '采购部采购员离职名下尚有未结单据' }]
  },
  {
    id: 'mon-08',
    code: 'MON-2026-08',
    name: '异常折让率监测',
    object: '销售订单',
    triggerKind: 'PERIOD',
    triggerCondition: '每周扫描折让率超出 μ+3σ 订单',
    frequency: '每周',
    dept: '市场销售部',
    enabled: false,
    lastTriggerAt: '2026-12-19 22:00',
    triggerCount: 4,
    records: [{ time: '2026-12-19 22:00', condition: '折让率 μ+3σ', detail: '两笔客户折让超出历史区间' }]
  }
];

const seedAlerts: Alert[] = [
  {
    id: 'alr-01',
    code: 'ALR-2026-001',
    title: '恒通建材单笔大额支付超阈值',
    level: 'RED',
    source: '监测方案 · MON-2026-01',
    unit: '资金部',
    content: '收款方恒通建材单笔支付 120.0 万元，超过 100 万元监测阈值，且为新设供应商首单。',
    triggeredAt: '2026-12-25 10:02',
    status: 'PENDING',
    disposeNote: '',
    ignoreReason: ''
  },
  {
    id: 'alr-02',
    code: 'ALR-2026-002',
    title: '宿舍改造项目签证占比超关注线',
    level: 'ORANGE',
    source: '监测方案 · MON-2026-06',
    unit: '工程管理部',
    content: '签证变更金额 128.6 万元，占合同金额 13.5%，超出 10% 关注阈值。',
    triggeredAt: '2026-12-22 18:05',
    status: 'PROCESSING',
    disposeNote: '已转工程一部核实签证变更依据。',
    ignoreReason: ''
  },
  {
    id: 'alr-03',
    code: 'ALR-2026-003',
    title: '长期挂账往来款集中到期未清理',
    level: 'ORANGE',
    source: '监测方案 · MON-2026-03',
    unit: '财务部',
    content: '账龄超 365 天往来款 49 笔，合计余额 1,860 万元，本月新增 11 笔。',
    triggeredAt: '2026-12-01 00:12',
    status: 'DONE',
    disposeNote: '已下发清理台账，逐笔核对对账记录。',
    ignoreReason: ''
  },
  {
    id: 'alr-04',
    code: 'ALR-2026-004',
    title: '采购订单超预算 12.4%',
    level: 'YELLOW',
    source: '监测方案 · MON-2026-02',
    unit: '采购部',
    content: '办公设备采购订单超部门年度预算 12.4%，需补充预算审批。',
    triggeredAt: '2026-12-25 04:22',
    status: 'PENDING',
    disposeNote: '',
    ignoreReason: ''
  },
  {
    id: 'alr-05',
    code: 'ALR-2026-005',
    title: '新供应商首单金额偏大',
    level: 'ORANGE',
    source: '监测方案 · MON-2026-04',
    unit: '采购部',
    content: '恒通建材注册 20 天内产生首笔 120.0 万元订单，资信材料待补全。',
    triggeredAt: '2026-12-24 15:38',
    status: 'PENDING',
    disposeNote: '',
    ignoreReason: ''
  },
  {
    id: 'alr-06',
    code: 'ALR-2026-006',
    title: '业务招待发票连号集中报销',
    level: 'YELLOW',
    source: '监测方案 · MON-2026-05',
    unit: '财务部',
    content: '同经办人 4 张连号业务招待发票，合计 3.6 万元，需核实业务真实性。',
    triggeredAt: '2026-12-20 02:42',
    status: 'IGNORED',
    disposeNote: '',
    ignoreReason: '发票已核实为正常会议接待，无违规事项'
  },
  {
    id: 'alr-07',
    code: 'ALR-2026-007',
    title: '关键岗位采购员离职名下有未结单据',
    level: 'YELLOW',
    source: '监测方案 · MON-2026-07',
    unit: '人力资源部',
    content: '采购部一名采购员离职，名下尚有 6 笔未结采购单据待交接。',
    triggeredAt: '2026-12-18 10:22',
    status: 'DONE',
    disposeNote: '单据已交接至部门主管，清单归档。',
    ignoreReason: ''
  },
  {
    id: 'alr-08',
    code: 'ALR-2026-008',
    title: '客户折让率偏离历史区间',
    level: 'YELLOW',
    source: '监测方案 · MON-2026-08',
    unit: '市场销售部',
    content: '两笔客户订单折让率超出近 12 个月 μ+3σ，需复核折让审批依据。',
    triggeredAt: '2026-12-19 22:05',
    status: 'PROCESSING',
    disposeNote: '销售部已调取折让审批单复核。',
    ignoreReason: ''
  },
  {
    id: 'alr-09',
    code: 'ALR-2026-009',
    title: '钢材采购单价偏离历史均价 24%',
    level: 'ORANGE',
    source: '模型 · 采购价格偏离度模型',
    unit: '采购部',
    content: '一批钢材采购单价 4850 元/吨，偏离近 90 天均价 3910 元/吨约 24%。',
    triggeredAt: '2026-12-23 16:42',
    status: 'PENDING',
    disposeNote: '',
    ignoreReason: ''
  },
  {
    id: 'alr-10',
    code: 'ALR-2026-010',
    title: '关联方交易定价偏离市场区间',
    level: 'RED',
    source: '模型 · 关联交易识别模型',
    unit: '审计部',
    content: '与关联方贸易往来 520.0 万元，定价偏离市场区间 18%，关联置信度 0.82。',
    triggeredAt: '2026-12-23 14:15',
    status: 'PENDING',
    disposeNote: '',
    ignoreReason: ''
  },
  {
    id: 'alr-11',
    code: 'ALR-2026-011',
    title: '重复报销发票命中',
    level: 'YELLOW',
    source: '模型 · 重复报销查重模型',
    unit: '财务部',
    content: '发票号码 0441700012345 在两次报销中重复出现，金额均为 0.9 万元。',
    triggeredAt: '2026-12-25 07:59',
    status: 'DONE',
    disposeNote: '重复报销款项已追回，当事人说明情况。',
    ignoreReason: ''
  },
  {
    id: 'alr-12',
    code: 'ALR-2026-012',
    title: '周末晚间异常资金支付',
    level: 'ORANGE',
    source: '模型 · 异常资金支付模型',
    unit: '资金部',
    content: '周六晚间向同一收款方累计支付 225.5 万元，超出非工作时间支付关注线。',
    triggeredAt: '2026-12-24 21:10',
    status: 'PROCESSING',
    disposeNote: '正在核对付款审批与合同节点。',
    ignoreReason: ''
  }
];

const seedDatasets: AnalysisDataset[] = [
  {
    id: 'ds-01',
    name: '凭证明细',
    dimensions: ['单位', '月份', '科目', '凭证类型', '部门'],
    measures: ['金额', '凭证张数'],
    rows: 12864320
  },
  {
    id: 'ds-02',
    name: '合同台账',
    dimensions: ['单位', '合同类型', '签订月份', '对方单位'],
    measures: ['合同金额', '合同份数'],
    rows: 186420
  },
  {
    id: 'ds-03',
    name: '采购订单',
    dimensions: ['单位', '物料类别', '采购月份', '供应商'],
    measures: ['采购金额', '订单笔数'],
    rows: 428960
  },
  {
    id: 'ds-04',
    name: '报销单据',
    dimensions: ['单位', '费用类型', '报销月份', '经办人'],
    measures: ['报销金额', '单据张数'],
    rows: 2368540
  },
  {
    id: 'ds-05',
    name: '供应商',
    dimensions: ['供应商类别', '地区', '合作年限'],
    measures: ['交易金额', '订单笔数'],
    rows: 46280
  }
];

/** 确定性伪随机（Park-Miller LCG，无位运算），保证演示透视明细每次复位一致且非空 */
function seededRandom(seed: number): () => number {
  let a = seed % 2147483647;
  if (a <= 0) a += 2147483646;
  return () => {
    a = (a * 16807) % 2147483647;
    return (a - 1) / 2147483646;
  };
}

const ANALYSIS_UNITS = [
  '集团总部',
  '华南板块',
  '华东板块',
  '华北板块',
  '西南板块',
  '华中板块',
  '华南区域子公司',
  '海南区域子公司'
];
const ANALYSIS_YEARS = ['2024', '2025', '2026'];

/** 为每个数据集生成覆盖全部维度/度量的透视样例明细（超大型央企多板块口径） */
function buildAnalysisRecords(ds: AnalysisDataset, seed: number): AnalysisRecord[] {
  const rand = seededRandom(seed);
  const pick = <T>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];
  const month = (): string => `2026-${String(1 + Math.floor(rand() * 12)).padStart(2, '0')}`;
  const money = (min: number, max: number): number => Math.round((min + rand() * (max - min)) * 100) / 100;
  const int = (min: number, max: number): number => Math.floor(min + rand() * (max - min + 1));
  const records: AnalysisRecord[] = [];
  for (let i = 0; i < 56; i += 1) {
    const r: AnalysisRecord = { unit: pick(ANALYSIS_UNITS), year: pick(ANALYSIS_YEARS) };
    if (ds.id === 'ds-01') {
      r['月份'] = month();
      r['科目'] = pick([
        '银行存款',
        '应收账款',
        '应付账款',
        '主营业务收入',
        '管理费用',
        '固定资产',
        '在建工程',
        '其他应收款'
      ]);
      r['凭证类型'] = pick(['记账凭证', '收款凭证', '付款凭证', '转账凭证']);
      r['部门'] = pick(['财务部', '资金部', '采购部', '销售部', '工程管理部', '综合管理部']);
      r['金额'] = money(8, 980);
      r['凭证张数'] = int(1, 36);
    } else if (ds.id === 'ds-02') {
      r['合同类型'] = pick(['工程施工', '货物采购', '服务外包', '房屋租赁', '借款担保', '技术开发']);
      r['签订月份'] = month();
      r['对方单位'] = pick([
        '中建华通建设集团',
        '南方电网物资公司',
        '中海油能源发展',
        '华电工程设计院',
        '用友网络科技',
        '华为技术有限公司',
        '省路桥工程公司',
        '恒信会计师事务所'
      ]);
      r['合同金额'] = money(20, 5200);
      r['合同份数'] = int(1, 8);
    } else if (ds.id === 'ds-03') {
      r['物料类别'] = pick(['钢材', '水泥', '电缆', '设备配件', '办公物资', '燃料动力', '信息化设备']);
      r['采购月份'] = month();
      r['供应商'] = pick([
        '鞍钢华南销售',
        '华润水泥',
        '远东电缆',
        '三一重工',
        '京东企业购',
        '浪潮信息',
        '中石化广东石油'
      ]);
      r['采购金额'] = money(15, 3600);
      r['订单笔数'] = int(1, 24);
    } else if (ds.id === 'ds-04') {
      r['费用类型'] = pick(['差旅费', '业务招待费', '办公费', '交通费', '会议费', '培训费', '通讯费']);
      r['报销月份'] = month();
      r['经办人'] = pick(['王建国', '陈晓梅', '李慧', '赵磊', '孙建华', '林峰', '周敏', '吴海涛']);
      r['报销金额'] = money(0.2, 48);
      r['单据张数'] = int(1, 12);
    } else {
      r['供应商类别'] = pick(['核心供应商', '合格供应商', '备选供应商', '战略供应商']);
      r['地区'] = pick(['华南', '华东', '华北', '西南', '华中', '西北', '东北']);
      r['合作年限'] = pick(['1 年以内', '1-3 年', '3-5 年', '5-10 年', '10 年以上']);
      r['交易金额'] = money(30, 8600);
      r['订单笔数'] = int(2, 120);
    }
    records.push(r);
  }
  return records;
}

seedDatasets.forEach((ds, idx) => {
  ds.records = buildAnalysisRecords(ds, 20261226 + idx * 97);
});

const seedSavedCharts: SavedChart[] = [
  {
    id: 'sch-01',
    name: '各单位凭证金额分布',
    dataset: '凭证明细',
    chartType: 'bar',
    dim: '单位',
    measure: '金额',
    savedAt: '2026-12-24 10:20'
  },
  {
    id: 'sch-02',
    name: '合同类型金额占比',
    dataset: '合同台账',
    chartType: 'pie',
    dim: '合同类型',
    measure: '合同金额',
    savedAt: '2026-12-23 15:10'
  },
  {
    id: 'sch-03',
    name: '近 6 个月采购金额趋势',
    dataset: '采购订单',
    chartType: 'line',
    dim: '采购月份',
    measure: '采购金额',
    savedAt: '2026-12-22 09:44'
  },
  {
    id: 'sch-04',
    name: '报销费用类型对比',
    dataset: '报销单据',
    chartType: 'hbar',
    dim: '费用类型',
    measure: '报销金额',
    savedAt: '2026-12-21 16:32'
  },
  {
    id: 'sch-05',
    name: '供应商交易金额排名',
    dataset: '供应商',
    chartType: 'bar',
    dim: '供应商类别',
    measure: '交易金额',
    savedAt: '2026-12-20 14:05'
  },
  {
    id: 'sch-06',
    name: '合同份数环形分布',
    dataset: '合同台账',
    chartType: 'ring',
    dim: '单位',
    measure: '合同份数',
    savedAt: '2026-12-19 11:18'
  }
];

const seedMaskRules: MaskRule[] = [
  {
    id: 'msk-01',
    code: 'MSK-01',
    field: '身份证号',
    algorithm: 'MASK',
    roleExempt: '审计负责人、合规管理员',
    status: 'ACTIVE'
  },
  { id: 'msk-02', code: 'MSK-02', field: '银行账号', algorithm: 'MASK', roleExempt: '资金部管理员', status: 'ACTIVE' },
  {
    id: 'msk-03',
    code: 'MSK-03',
    field: '手机号码',
    algorithm: 'MASK',
    roleExempt: '人力资源部管理员',
    status: 'ACTIVE'
  },
  {
    id: 'msk-04',
    code: 'MSK-04',
    field: '供应商税务登记号',
    algorithm: 'HASH',
    roleExempt: '采购部管理员',
    status: 'ACTIVE'
  },
  {
    id: 'msk-05',
    code: 'MSK-05',
    field: '合同签署意见',
    algorithm: 'TRUNCATE',
    roleExempt: '法务合规部管理员',
    status: 'DISABLED'
  },
  {
    id: 'msk-06',
    code: 'MSK-06',
    field: '联系人地址',
    algorithm: 'REPLACE',
    roleExempt: '采购部管理员',
    status: 'ACTIVE'
  },
  {
    id: 'msk-07',
    code: 'MSK-07',
    field: '报销人银行卡号',
    algorithm: 'ENCRYPT',
    roleExempt: '财务部管理员',
    status: 'ACTIVE'
  },
  {
    id: 'msk-08',
    code: 'MSK-08',
    field: '客户联系邮箱',
    algorithm: 'MASK',
    roleExempt: '市场销售部管理员',
    status: 'DISABLED'
  }
];

const seedExportApprovals: ExportApproval[] = [
  {
    id: 'exp-01',
    code: 'EXP-2026-001',
    applicant: '王建国',
    dataset: '凭证明细',
    rowCount: 12800,
    purpose: '年度财务决算审计取数',
    status: 'PENDING'
  },
  {
    id: 'exp-02',
    code: 'EXP-2026-002',
    applicant: '陈晓梅',
    dataset: '资金支付流水',
    rowCount: 3620,
    purpose: '异常资金支付专项核查',
    status: 'PENDING'
  },
  {
    id: 'exp-03',
    code: 'EXP-2026-003',
    applicant: '李慧',
    dataset: '报销单据',
    rowCount: 8900,
    purpose: '费用合规专项检查',
    status: 'APPROVED'
  },
  {
    id: 'exp-04',
    code: 'EXP-2026-004',
    applicant: '赵磊',
    dataset: '合同台账',
    rowCount: 2140,
    purpose: '合同履行情况抽样复核',
    status: 'REJECTED'
  },
  {
    id: 'exp-05',
    code: 'EXP-2026-005',
    applicant: '孙建华',
    dataset: '采购订单',
    rowCount: 15600,
    purpose: '采购价格偏离度分析',
    status: 'APPROVED'
  },
  {
    id: 'exp-06',
    code: 'EXP-2026-006',
    applicant: '周琳',
    dataset: '供应商主数据',
    rowCount: 860,
    purpose: '供应商资信复核',
    status: 'PENDING'
  },
  {
    id: 'exp-07',
    code: 'EXP-2026-007',
    applicant: '林峰',
    dataset: '工程签证单',
    rowCount: 430,
    purpose: '工程变更签证抽样核查',
    status: 'APPROVED'
  },
  {
    id: 'exp-08',
    code: 'EXP-2026-008',
    applicant: '黄涛',
    dataset: '销售订单',
    rowCount: 9200,
    purpose: '客户折让情况分析',
    status: 'REJECTED'
  }
];

const seedAccessLogs: AccessLog[] = [
  {
    id: 'log-01',
    time: '2026-12-25 10:12',
    user: '陈静',
    dataset: '凭证明细',
    operation: '查询',
    result: '成功',
    ip: '10.20.8.31'
  },
  {
    id: 'log-02',
    time: '2026-12-25 10:08',
    user: '王建国',
    dataset: '资金支付流水',
    operation: '导出',
    result: '成功',
    ip: '10.20.8.42'
  },
  {
    id: 'log-03',
    time: '2026-12-25 09:55',
    user: '李慧',
    dataset: '报销单据',
    operation: '查询',
    result: '成功',
    ip: '10.20.9.17'
  },
  {
    id: 'log-04',
    time: '2026-12-25 09:40',
    user: '赵磊',
    dataset: '合同台账',
    operation: '导出',
    result: '失败',
    ip: '10.20.9.25'
  },
  {
    id: 'log-05',
    time: '2026-12-25 09:22',
    user: '孙建华',
    dataset: '采购订单',
    operation: '查询',
    result: '成功',
    ip: '10.20.10.6'
  },
  {
    id: 'log-06',
    time: '2026-12-25 08:58',
    user: '周琳',
    dataset: '供应商主数据',
    operation: '查询',
    result: '成功',
    ip: '10.20.10.11'
  },
  {
    id: 'log-07',
    time: '2026-12-25 02:14',
    user: '访客账号',
    dataset: '客户联系邮箱',
    operation: '导出',
    result: '失败',
    ip: '10.20.12.88'
  },
  {
    id: 'log-08',
    time: '2026-12-24 23:47',
    user: '黄涛',
    dataset: '销售订单',
    operation: '查询',
    result: '成功',
    ip: '10.20.11.33'
  },
  {
    id: 'log-09',
    time: '2026-12-24 17:30',
    user: '林峰',
    dataset: '工程签证单',
    operation: '导出',
    result: '成功',
    ip: '10.20.10.19'
  },
  {
    id: 'log-10',
    time: '2026-12-24 16:12',
    user: '张伟',
    dataset: '报销单据',
    operation: '查询',
    result: '成功',
    ip: '10.20.9.30'
  },
  {
    id: 'log-11',
    time: '2026-12-24 15:48',
    user: '陈静',
    dataset: '银行账号',
    operation: '查询',
    result: '失败',
    ip: '10.20.8.31'
  },
  {
    id: 'log-12',
    time: '2026-12-24 14:20',
    user: '王建国',
    dataset: '凭证明细',
    operation: '导出',
    result: '成功',
    ip: '10.20.8.42'
  }
];

const seedAnomalies: Anomaly[] = [
  {
    id: 'anm-01',
    code: 'ANM-01',
    user: '访客账号',
    type: 'OFF_HOUR',
    riskLevel: '高',
    status: 'OPEN',
    detail: '凌晨 02:14 尝试导出客户联系邮箱数据集，权限不足被拦截'
  },
  {
    id: 'anm-02',
    code: 'ANM-02',
    user: '黄涛',
    type: 'OFF_HOUR',
    riskLevel: '中',
    status: 'OPEN',
    detail: '23:47 查询销售订单，非工作时间高频访问'
  },
  {
    id: 'anm-03',
    code: 'ANM-03',
    user: '王建国',
    type: 'OVER_EXPORT',
    riskLevel: '中',
    status: 'RESOLVED',
    detail: '单次导出资金支付流水 3620 条，已走导出审批'
  },
  {
    id: 'anm-04',
    code: 'ANM-04',
    user: '赵磊',
    type: 'HIGH_FREQ',
    riskLevel: '低',
    status: 'RESOLVED',
    detail: '10 分钟内连续查询合同台账 24 次'
  },
  {
    id: 'anm-05',
    code: 'ANM-05',
    user: '陈静',
    type: 'AUTH_TRY',
    riskLevel: '高',
    status: 'OPEN',
    detail: '尝试查询银行账号字段，超出其数据权限范围'
  },
  {
    id: 'anm-06',
    code: 'ANM-06',
    user: '张伟',
    type: 'HIGH_FREQ',
    riskLevel: '低',
    status: 'OPEN',
    detail: '当日查询报销单据 31 次，频次高于同类角色均值'
  },
  {
    id: 'anm-07',
    code: 'ANM-07',
    user: '林峰',
    type: 'OVER_EXPORT',
    riskLevel: '中',
    status: 'RESOLVED',
    detail: '导出工程签证单 430 条，用途已备案'
  },
  {
    id: 'anm-08',
    code: 'ANM-08',
    user: '周琳',
    type: 'AUTH_TRY',
    riskLevel: '中',
    status: 'OPEN',
    detail: '尝试访问供应商税务登记号脱敏字段，已被脱敏规则拦截'
  }
];

// ---------------- 通用工具 ----------------

function kw(v?: string | null): string {
  return (v || '').trim().toLowerCase();
}

function paginate<T>(list: T[], pageNum = 1, pageSize = 20): PageData<T> {
  const p = Math.max(1, Number(pageNum) || 1);
  const s = Math.max(1, Number(pageSize) || 20);
  const start = (p - 1) * s;
  return { rows: list.slice(start, start + s), total: list.length, pageNum: p, pageSize: s };
}

// ---------------- 数据源 ----------------

export function sourcePage(params: {
  keyword?: string;
  type?: string;
  status?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<AuditSource> {
  const text = kw(params.keyword);
  const list = analyticsCoreState.sources.filter(s => {
    if (params.type && s.type !== params.type) return false;
    if (params.status && s.status !== params.status) return false;
    if (text && ![s.name, s.system, s.owner, s.dept, s.code].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function sourceDetail(id: string): AuditSource {
  const s = analyticsCoreState.sources.find(x => x.id === id);
  if (!s) throw new Error('数据源不存在');
  return { ...s };
}

export function sourceCreate(cmd: Partial<AuditSource>): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('数据源名称不能为空');
  const code = cmd.code?.trim() || `DS-2026-${String(analyticsCoreState.sources.length + 1).padStart(2, '0')}`;
  if (analyticsCoreState.sources.some(x => x.code === code)) throw new Error('数据源编号已存在');
  const id = uid('src');
  analyticsCoreState.sources.push({
    id,
    code,
    name,
    type: (cmd.type || 'EXTERNAL') as SourceType,
    connectMode: (cmd.connectMode || 'API') as ConnectMode,
    system: cmd.system || '',
    dept: cmd.dept || '',
    owner: cmd.owner || '',
    syncFrequency: cmd.syncFrequency || '按需',
    lastSyncAt: '-',
    status: 'PENDING',
    remark: cmd.remark || ''
  });
  return id;
}

export function sourceUpdate(id: string, cmd: Partial<AuditSource>): void {
  const s = analyticsCoreState.sources.find(x => x.id === id);
  if (!s) throw new Error('数据源不存在');
  if (cmd.name !== undefined) s.name = cmd.name.trim() || s.name;
  if (cmd.type) s.type = cmd.type;
  if (cmd.connectMode) s.connectMode = cmd.connectMode;
  if (cmd.system !== undefined) s.system = cmd.system;
  if (cmd.dept !== undefined) s.dept = cmd.dept;
  if (cmd.owner !== undefined) s.owner = cmd.owner;
  if (cmd.syncFrequency !== undefined) s.syncFrequency = cmd.syncFrequency;
  if (cmd.remark !== undefined) s.remark = cmd.remark;
}

/** 测试连接：按编号尾号奇偶模拟成功 / 失败，演示内存态更新状态 */
export function sourceTestConnection(id: string): { ok: boolean; message: string } {
  const s = analyticsCoreState.sources.find(x => x.id === id);
  if (!s) throw new Error('数据源不存在');
  const ok = Number(s.code.slice(-2)) % 2 !== 0;
  if (ok) {
    s.status = 'CONNECTED';
    s.lastSyncAt = now();
    return { ok: true, message: '连接测试成功，只读账号校验通过，数据链路正常' };
  }
  s.status = 'ERROR';
  return { ok: false, message: '连接测试失败：无法建立数据库链路，请检查账号与网络配置' };
}

export function sourceToggle(id: string): void {
  const s = analyticsCoreState.sources.find(x => x.id === id);
  if (!s) throw new Error('数据源不存在');
  s.status = s.status === 'DISABLED' ? 'CONNECTED' : 'DISABLED';
}

// ---------------- 采集任务 ----------------

export function collectPage(params: {
  keyword?: string;
  status?: string;
  sourceId?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<CollectTask> {
  const text = kw(params.keyword);
  const list = analyticsCoreState.collectTasks.filter(t => {
    if (params.status && t.status !== params.status) return false;
    if (params.sourceId && t.sourceId !== params.sourceId) return false;
    if (text && ![t.name, t.targetTable, t.sourceName, t.code].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function collectDetail(id: string): CollectTask {
  const t = analyticsCoreState.collectTasks.find(x => x.id === id);
  if (!t) throw new Error('采集任务不存在');
  return JSON.parse(JSON.stringify(t)) as CollectTask;
}

export function collectCreate(cmd: Partial<CollectTask>): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('任务名称不能为空');
  const source = analyticsCoreState.sources.find(x => x.id === cmd.sourceId);
  const id = uid('col');
  analyticsCoreState.collectTasks.push({
    id,
    code: cmd.code || `COL-2026-${String(analyticsCoreState.collectTasks.length + 1).padStart(2, '0')}`,
    name,
    sourceId: cmd.sourceId || '',
    sourceName: source?.name || '',
    targetTable: cmd.targetTable || '',
    schedule: (cmd.schedule || 'MANUAL') as CollectSchedule,
    lastRunAt: '-',
    lastResult: '-',
    durationSec: 0,
    rowCount: 0,
    status: 'WAITING',
    logs: [{ time: now(), level: 'INFO', message: '任务已创建，等待首次调度' }]
  });
  return id;
}

export function collectRunNow(id: string): void {
  const t = analyticsCoreState.collectTasks.find(x => x.id === id);
  if (!t) throw new Error('采集任务不存在');
  if (String(t.status) === 'DISABLED') throw new Error('任务已停用，不能运行');
  t.status = 'RUNNING';
  t.logs.push({ time: now(), level: 'INFO', message: '任务手动触发，开始拉取数据' });
  const ok = Number(t.code.slice(-2)) % 3 !== 0;
  if (ok) {
    t.status = 'SUCCESS';
    t.lastRunAt = now();
    t.lastResult = 'SUCCESS';
    t.durationSec = Math.floor(10 + Math.random() * 60);
    t.rowCount = Math.floor(500 + Math.random() * 8000);
    t.logs.push({ time: now(), level: 'INFO', message: `采集完成，写入 ${t.rowCount} 行` });
  } else {
    t.status = 'FAILED';
    t.lastRunAt = now();
    t.lastResult = 'FAILED';
    t.durationSec = Math.floor(5 + Math.random() * 15);
    t.rowCount = 0;
    t.logs.push({ time: now(), level: 'ERROR', message: '采集中断：数据源链路异常，写入失败' });
  }
}

export function collectRetry(id: string): void {
  const t = analyticsCoreState.collectTasks.find(x => x.id === id);
  if (!t) throw new Error('采集任务不存在');
  if (t.status !== 'FAILED') throw new Error('仅失败任务可重试');
  t.status = 'RUNNING';
  t.logs.push({ time: now(), level: 'INFO', message: '失败任务重新排队，开始重试' });
  t.status = 'SUCCESS';
  t.lastRunAt = now();
  t.lastResult = 'SUCCESS';
  t.durationSec = Math.floor(10 + Math.random() * 40);
  t.rowCount = Math.floor(300 + Math.random() * 5000);
  t.logs.push({ time: now(), level: 'INFO', message: `重试成功，写入 ${t.rowCount} 行` });
}

export function collectTogglePause(id: string): void {
  const t = analyticsCoreState.collectTasks.find(x => x.id === id);
  if (!t) throw new Error('采集任务不存在');
  if (t.status === 'PAUSED') {
    t.status = 'WAITING';
    t.logs.push({ time: now(), level: 'INFO', message: '任务已恢复启用' });
  } else {
    t.status = 'PAUSED';
    t.logs.push({ time: now(), level: 'WARN', message: '任务已暂停，暂停后不再自动调度' });
  }
}

// ---------------- 数据治理 ----------------

export function standardPage(params: {
  keyword?: string;
  status?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<DataStandard> {
  const text = kw(params.keyword);
  const list = analyticsCoreState.standards.filter(s => {
    if (params.status && s.status !== params.status) return false;
    if (text && ![s.field, s.caliber, s.dept, s.code].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function standardCreate(cmd: Partial<DataStandard>): string {
  const field = (cmd.field || '').trim();
  if (!field) throw new Error('标准字段名称不能为空');
  const id = uid('std');
  analyticsCoreState.standards.push({
    id,
    code: cmd.code || `STD-2026-${String(analyticsCoreState.standards.length + 1).padStart(2, '0')}`,
    field,
    caliber: cmd.caliber || '',
    dataType: cmd.dataType || '文本',
    dept: cmd.dept || '',
    status: 'ACTIVE'
  });
  return id;
}

export function cleanRulePage(params: {
  keyword?: string;
  status?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<CleanRule> {
  const text = kw(params.keyword);
  const list = analyticsCoreState.cleanRules.filter(r => {
    if (params.status && r.status !== params.status) return false;
    if (text && ![r.description, r.hitAction, r.code].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function cleanRuleCreate(cmd: Partial<CleanRule>): string {
  const description = (cmd.description || '').trim();
  if (!description) throw new Error('规则描述不能为空');
  const id = uid('cln');
  analyticsCoreState.cleanRules.push({
    id,
    code: cmd.code || `CLN-${String(analyticsCoreState.cleanRules.length + 1).padStart(2, '0')}`,
    description,
    hitAction: cmd.hitAction || '标记异常并进入质量问题清单',
    hitRate: 0,
    status: 'ACTIVE'
  });
  return id;
}

/** 执行清洗：按规则编号模拟命中率更新 */
export function cleanRuleExecute(id: string): { hitRate: number; scanned: number } {
  const r = analyticsCoreState.cleanRules.find(x => x.id === id);
  if (!r) throw new Error('清洗规则不存在');
  const hitRate = Math.max(1, Math.min(35, Math.round((r.hitRate + Math.random() * 4) * 10) / 10));
  r.hitRate = hitRate;
  return { hitRate, scanned: Math.floor(3000 + Math.random() * 12000) };
}

export function masterAlignList(): MasterAlign[] {
  return [...analyticsCoreState.masterAligns];
}

export function qualityReportGet(): QualityReport {
  if (!analyticsCoreState.qualityReport) throw new Error('质量报告不存在');
  return JSON.parse(JSON.stringify(analyticsCoreState.qualityReport)) as QualityReport;
}

// ---------------- 指标库 ----------------

export function indicatorPage(params: {
  keyword?: string;
  domain?: string;
  status?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<AuditIndicator> {
  const text = kw(params.keyword);
  const list = analyticsCoreState.indicators.filter(i => {
    if (params.domain && i.domain !== params.domain) return false;
    if (params.status && i.status !== params.status) return false;
    if (text && ![i.name, i.caliber, i.formula, i.source, i.code].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function indicatorDetail(id: string): AuditIndicator {
  const i = analyticsCoreState.indicators.find(x => x.id === id);
  if (!i) throw new Error('指标不存在');
  return { ...i };
}

export function indicatorCreate(cmd: Partial<AuditIndicator>): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('指标名称不能为空');
  const id = uid('idc');
  analyticsCoreState.indicators.push({
    id,
    code: cmd.code || `IDC-2026-${String(analyticsCoreState.indicators.length + 1).padStart(2, '0')}`,
    name,
    domain: (cmd.domain || 'FINANCE') as IndicatorDomain,
    caliber: cmd.caliber || '',
    formula: cmd.formula || '',
    source: cmd.source || '',
    threshold: cmd.threshold || '',
    modelCount: 0,
    status: 'DRAFT'
  });
  return id;
}

export function indicatorUpdate(id: string, cmd: Partial<AuditIndicator>): void {
  const i = analyticsCoreState.indicators.find(x => x.id === id);
  if (!i) throw new Error('指标不存在');
  if (cmd.name !== undefined) i.name = cmd.name.trim() || i.name;
  if (cmd.domain) i.domain = cmd.domain;
  if (cmd.caliber !== undefined) i.caliber = cmd.caliber;
  if (cmd.formula !== undefined) i.formula = cmd.formula;
  if (cmd.source !== undefined) i.source = cmd.source;
  if (cmd.threshold !== undefined) i.threshold = cmd.threshold;
}

export function indicatorToggle(id: string): void {
  const i = analyticsCoreState.indicators.find(x => x.id === id);
  if (!i) throw new Error('指标不存在');
  i.status = i.status === 'ENABLED' ? 'DISABLED' : 'ENABLED';
}

// ---------------- 模型设计器 ----------------

export function modelList(): AuditModel[] {
  return [...analyticsCoreState.models];
}

export function modelDetail(id: string): AuditModel {
  const m = analyticsCoreState.models.find(x => x.id === id);
  if (!m) throw new Error('审计模型不存在');
  return JSON.parse(JSON.stringify(m)) as AuditModel;
}

export function modelCreate(cmd: Partial<AuditModel>): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('模型名称不能为空');
  const id = uid('mdl');
  analyticsCoreState.models.push({
    id,
    code: cmd.code || `MDL-2026-${String(analyticsCoreState.models.length + 1).padStart(2, '0')}`,
    name,
    type: (cmd.type || 'RULE') as ModelType,
    version: 'V0.1',
    status: 'DRAFT',
    fields: cmd.fields || [],
    filters: cmd.filters || '',
    joinTables: cmd.joinTables || [],
    groupBy: cmd.groupBy || '',
    threshold: cmd.threshold || '',
    sqlPreview: cmd.sqlPreview || '',
    params: cmd.params || [],
    backtested: false,
    backtestHitCount: 0,
    backtestAccuracy: 0
  });
  return id;
}

export function modelUpdate(id: string, cmd: Partial<AuditModel>): void {
  const m = analyticsCoreState.models.find(x => x.id === id);
  if (!m) throw new Error('审计模型不存在');
  if (cmd.name !== undefined) m.name = cmd.name.trim() || m.name;
  if (cmd.type) m.type = cmd.type;
  if (cmd.fields) m.fields = cmd.fields;
  if (cmd.filters !== undefined) m.filters = cmd.filters;
  if (cmd.joinTables) m.joinTables = cmd.joinTables;
  if (cmd.groupBy !== undefined) m.groupBy = cmd.groupBy;
  if (cmd.threshold !== undefined) m.threshold = cmd.threshold;
  if (cmd.sqlPreview !== undefined) m.sqlPreview = cmd.sqlPreview;
  if (cmd.params) m.params = cmd.params;
}

export function modelSaveDraft(id: string): void {
  const m = analyticsCoreState.models.find(x => x.id === id);
  if (!m) throw new Error('审计模型不存在');
  if (m.status === 'OFFLINE') throw new Error('已下线模型不可保存草稿');
  m.status = 'DRAFT';
}

export function modelBacktest(id: string): { hitCount: number; accuracy: number } {
  const m = analyticsCoreState.models.find(x => x.id === id);
  if (!m) throw new Error('审计模型不存在');
  const hitCount = Math.floor(5 + Math.random() * 90);
  const accuracy = Math.round((60 + Math.random() * 30) * 10) / 10;
  m.backtested = true;
  m.backtestHitCount = hitCount;
  m.backtestAccuracy = accuracy;
  if (m.status === 'DRAFT') m.status = 'TESTING';
  return { hitCount, accuracy };
}

export function modelPublish(id: string): void {
  const m = analyticsCoreState.models.find(x => x.id === id);
  if (!m) throw new Error('审计模型不存在');
  if (!m.backtested) throw new Error('模型尚未完成样例回测，不能发布');
  m.status = 'PUBLISHED';
}

// ---------------- 模型运行 ----------------

export function runPage(params: {
  keyword?: string;
  status?: string;
  modelId?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<ModelRun> {
  const text = kw(params.keyword);
  const list = analyticsCoreState.runs.filter(r => {
    if (params.status && r.status !== params.status) return false;
    if (params.modelId && r.modelId !== params.modelId) return false;
    if (text && ![r.modelName, r.paramSummary, r.code].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function runDetail(id: string): ModelRun {
  const r = analyticsCoreState.runs.find(x => x.id === id);
  if (!r) throw new Error('运行记录不存在');
  return JSON.parse(JSON.stringify(r)) as ModelRun;
}

export function runStart(cmd: { modelId: string; runMode: RunMode; paramSummary: string }): string {
  const model = analyticsCoreState.models.find(x => x.id === cmd.modelId);
  if (!model) throw new Error('请选择要运行的模型');
  const id = uid('run');
  analyticsCoreState.runs.unshift({
    id,
    code: `RUN-2026-${String(analyticsCoreState.runs.length + 1).padStart(3, '0')}`,
    modelId: model.id,
    modelName: model.name,
    runMode: cmd.runMode,
    paramSummary: cmd.paramSummary || '默认参数',
    startedAt: now(),
    durationSec: Math.floor(5 + Math.random() * 30),
    hitCount: Math.floor(0 + Math.random() * 40),
    suspectCount: Math.floor(0 + Math.random() * 15),
    status: 'DONE',
    hits: [
      {
        object: `${model.name} · 抽样对象`,
        amount: Math.round(Math.random() * 200 * 10) / 10,
        reason: '模型规则命中，进入疑点复核'
      }
    ]
  });
  return id;
}

// ---------------- 审计疑点 ----------------

export function doubtPage(params: {
  keyword?: string;
  status?: string;
  modelName?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<AuditDoubt> {
  const text = kw(params.keyword);
  const list = analyticsCoreState.doubts.filter(d => {
    if (params.status && d.status !== params.status) return false;
    if (params.modelName && d.modelName !== params.modelName) return false;
    if (text && ![d.object, d.reason, d.code, d.modelName].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function doubtDetail(id: string): AuditDoubt {
  const d = analyticsCoreState.doubts.find(x => x.id === id);
  if (!d) throw new Error('审计疑点不存在');
  return JSON.parse(JSON.stringify(d)) as AuditDoubt;
}

export function doubtDispatch(id: string, assignee: string): void {
  const d = analyticsCoreState.doubts.find(x => x.id === id);
  if (!d) throw new Error('审计疑点不存在');
  const name = (assignee || '').trim();
  if (!name) throw new Error('请选择承办人');
  d.assignee = name;
  d.dispatchedAt = now();
  d.status = 'DISPATCHED';
}

export function doubtFeedback(id: string, note: string): void {
  const d = analyticsCoreState.doubts.find(x => x.id === id);
  if (!d) throw new Error('审计疑点不存在');
  const text = (note || '').trim();
  if (!text) throw new Error('请填写反馈说明');
  d.feedbackNote = text;
  d.feedbackAt = now();
  d.status = 'FEEDBACK';
}

export function doubtToIssue(id: string): string {
  const d = analyticsCoreState.doubts.find(x => x.id === id);
  if (!d) throw new Error('审计疑点不存在');
  if (d.status === 'TO_ISSUE') throw new Error('该疑点已转问题库');
  d.status = 'TO_ISSUE';
  d.issueCode = `ISS-2026-${String(analyticsCoreState.doubts.filter(x => x.status === 'TO_ISSUE').length + 1).padStart(3, '0')}`;
  return d.issueCode;
}

export function doubtToClue(id: string): string {
  const d = analyticsCoreState.doubts.find(x => x.id === id);
  if (!d) throw new Error('审计疑点不存在');
  if (d.status === 'TO_CLUE') throw new Error('该疑点已转线索库');
  d.status = 'TO_CLUE';
  d.clueCode = `CLUE-2026-${String(analyticsCoreState.doubts.filter(x => x.status === 'TO_CLUE').length + 1).padStart(3, '0')}`;
  return d.clueCode;
}

export function doubtClose(id: string): void {
  const d = analyticsCoreState.doubts.find(x => x.id === id);
  if (!d) throw new Error('审计疑点不存在');
  d.status = 'CLOSED';
}

// ---------------- 监测方案 ----------------

export function monitorPage(params: {
  keyword?: string;
  enabled?: boolean | null;
  pageNum?: number;
  pageSize?: number;
}): PageData<MonitorScheme> {
  const text = kw(params.keyword);
  const list = analyticsCoreState.monitorSchemes.filter(m => {
    if (params.enabled !== null && params.enabled !== undefined && m.enabled !== params.enabled) return false;
    if (text && ![m.name, m.object, m.dept, m.code].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function monitorDetail(id: string): MonitorScheme {
  const m = analyticsCoreState.monitorSchemes.find(x => x.id === id);
  if (!m) throw new Error('监测方案不存在');
  return JSON.parse(JSON.stringify(m)) as MonitorScheme;
}

export function monitorCreate(cmd: Partial<MonitorScheme>): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('方案名称不能为空');
  const id = uid('mon');
  analyticsCoreState.monitorSchemes.push({
    id,
    code: cmd.code || `MON-2026-${String(analyticsCoreState.monitorSchemes.length + 1).padStart(2, '0')}`,
    name,
    object: cmd.object || '',
    triggerKind: (cmd.triggerKind || 'THRESHOLD') as TriggerKind,
    triggerCondition: cmd.triggerCondition || '',
    frequency: cmd.frequency || '每日',
    dept: cmd.dept || '',
    enabled: true,
    lastTriggerAt: '-',
    triggerCount: 0,
    records: []
  });
  return id;
}

export function monitorUpdate(id: string, cmd: Partial<MonitorScheme>): void {
  const m = analyticsCoreState.monitorSchemes.find(x => x.id === id);
  if (!m) throw new Error('监测方案不存在');
  if (cmd.name !== undefined) m.name = cmd.name.trim() || m.name;
  if (cmd.object !== undefined) m.object = cmd.object;
  if (cmd.triggerKind) m.triggerKind = cmd.triggerKind;
  if (cmd.triggerCondition !== undefined) m.triggerCondition = cmd.triggerCondition;
  if (cmd.frequency !== undefined) m.frequency = cmd.frequency;
  if (cmd.dept !== undefined) m.dept = cmd.dept;
}

export function monitorToggle(id: string): void {
  const m = analyticsCoreState.monitorSchemes.find(x => x.id === id);
  if (!m) throw new Error('监测方案不存在');
  m.enabled = !m.enabled;
}

// ---------------- 预警中心 ----------------

export function alertPage(params: {
  keyword?: string;
  level?: string;
  status?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<Alert> {
  const text = kw(params.keyword);
  const list = analyticsCoreState.alerts.filter(a => {
    if (params.level && a.level !== params.level) return false;
    if (params.status && a.status !== params.status) return false;
    if (text && ![a.title, a.content, a.unit, a.source, a.code].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function alertDetail(id: string): Alert {
  const a = analyticsCoreState.alerts.find(x => x.id === id);
  if (!a) throw new Error('预警记录不存在');
  return { ...a };
}

export function alertDispose(id: string, note: string): void {
  const a = analyticsCoreState.alerts.find(x => x.id === id);
  if (!a) throw new Error('预警记录不存在');
  if (!(note || '').trim()) throw new Error('请填写处置说明');
  a.disposeNote = note.trim();
  a.disposeAt = now();
  a.status = 'DONE';
}

export function alertIgnore(id: string, reason: string): void {
  const a = analyticsCoreState.alerts.find(x => x.id === id);
  if (!a) throw new Error('预警记录不存在');
  if (!(reason || '').trim()) throw new Error('忽略预警必须填写原因');
  a.ignoreReason = reason.trim();
  a.ignoreAt = now();
  a.status = 'IGNORED';
}

// ---------------- 自助分析 ----------------

export function analysisDatasets(): AnalysisDataset[] {
  return [...analyticsCoreState.datasets];
}

export function savedCharts(): SavedChart[] {
  return [...analyticsCoreState.savedCharts];
}

export function saveChart(cmd: Partial<SavedChart>): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('图表名称不能为空');
  const id = uid('sch');
  analyticsCoreState.savedCharts.unshift({
    id,
    name,
    dataset: cmd.dataset || '',
    chartType: (cmd.chartType || 'bar') as SavedChart['chartType'],
    dim: cmd.dim || '',
    measure: cmd.measure || '',
    savedAt: now()
  });
  return id;
}

// ---------------- 数据安全 ----------------

export function maskRuleList(): MaskRule[] {
  return [...analyticsCoreState.maskRules];
}

export function maskRuleCreate(cmd: Partial<MaskRule>): string {
  const field = (cmd.field || '').trim();
  if (!field) throw new Error('脱敏字段不能为空');
  const id = uid('msk');
  analyticsCoreState.maskRules.push({
    id,
    code: cmd.code || `MSK-${String(analyticsCoreState.maskRules.length + 1).padStart(2, '0')}`,
    field,
    algorithm: (cmd.algorithm || 'MASK') as MaskAlgorithm,
    roleExempt: cmd.roleExempt || '',
    status: 'ACTIVE'
  });
  return id;
}

export function exportApprovalPage(params: {
  keyword?: string;
  status?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<ExportApproval> {
  const text = kw(params.keyword);
  const list = analyticsCoreState.exportApprovals.filter(e => {
    if (params.status && e.status !== params.status) return false;
    if (text && ![e.applicant, e.dataset, e.purpose, e.code].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function exportApprove(id: string): void {
  const e = analyticsCoreState.exportApprovals.find(x => x.id === id);
  if (!e) throw new Error('导出审批单不存在');
  if (e.status !== 'PENDING') throw new Error('仅待审批单据可操作');
  e.status = 'APPROVED';
}

export function exportReject(id: string): void {
  const e = analyticsCoreState.exportApprovals.find(x => x.id === id);
  if (!e) throw new Error('导出审批单不存在');
  if (e.status !== 'PENDING') throw new Error('仅待审批单据可操作');
  e.status = 'REJECTED';
}

export function accessLogList(): AccessLog[] {
  return [...analyticsCoreState.accessLogs];
}

export function anomalyList(): Anomaly[] {
  return [...analyticsCoreState.anomalies];
}

export function anomalyResolve(id: string): void {
  const a = analyticsCoreState.anomalies.find(x => x.id === id);
  if (!a) throw new Error('异常记录不存在');
  if (a.status === 'RESOLVED') throw new Error('该异常已处置');
  a.status = 'RESOLVED';
}

// ---------------- 播种 / 复位 ----------------

export function resetAnalyticsCoreDemo(): void {
  const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
  analyticsCoreState.sources = clone(seedSources);
  analyticsCoreState.collectTasks = clone(seedCollectTasks);
  analyticsCoreState.standards = clone(seedStandards);
  analyticsCoreState.cleanRules = clone(seedCleanRules);
  analyticsCoreState.masterAligns = clone(seedMasterAligns);
  analyticsCoreState.qualityReport = clone(seedQualityReport);
  analyticsCoreState.indicators = clone(seedIndicators);
  analyticsCoreState.models = clone(seedModels);
  analyticsCoreState.runs = clone(seedRuns);
  analyticsCoreState.doubts = clone(seedDoubts);
  analyticsCoreState.monitorSchemes = clone(seedMonitorSchemes);
  analyticsCoreState.alerts = clone(seedAlerts);
  analyticsCoreState.datasets = clone(seedDatasets);
  analyticsCoreState.savedCharts = clone(seedSavedCharts);
  analyticsCoreState.maskRules = clone(seedMaskRules);
  analyticsCoreState.exportApprovals = clone(seedExportApprovals);
  analyticsCoreState.accessLogs = clone(seedAccessLogs);
  analyticsCoreState.anomalies = clone(seedAnomalies);
}

resetAnalyticsCoreDemo();
