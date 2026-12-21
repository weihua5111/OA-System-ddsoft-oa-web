/**
 * DCIM 公共枚举/色板与格式化：状态口径集中在这里，避免各页各写一套中文映射。
 * 依赖：无。被依赖：DCIM 各业务页。
 */
export type NTagType = 'default' | 'error' | 'info' | 'success' | 'warning' | 'primary';

/** 通用表单弹框的字段描述 */
export interface FormField {
  key: string;
  label: string;
  type?: 'text' | 'textarea' | 'number' | 'select' | 'date' | 'datetime' | 'checkbox';
  options?: { label: string; value: string | number }[];
  placeholder?: string;
  span?: 1 | 2;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  required?: boolean;
}

export const DEVICE_STATUS_OPTIONS = ['在用', '闲置', '维修', '待上架', '报废'].map(v => ({ label: v, value: v }));

export const DEVICE_STATUS_TONE: Record<string, NTagType> = {
  在用: 'success',
  待上架: 'info',
  闲置: 'default',
  维修: 'warning',
  报废: 'error'
};

export const CRITICALITY_OPTIONS = ['A', 'B', 'C'].map(v => ({ label: `${v} 级`, value: v }));

export const CRITICALITY_TONE: Record<string, NTagType> = { A: 'error', B: 'warning', C: 'default' };

export const RACK_STATUS_OPTIONS = [
  { label: '在线', value: 'ACTIVE' },
  { label: '维护', value: 'MAINTAIN' },
  { label: '离线', value: 'OFFLINE' }
];

export const MONITOR_TYPE_OPTIONS = [
  '温湿度',
  '漏水',
  '烟感',
  '门禁',
  'UPS',
  '电池',
  '精密空调',
  '配电柜',
  'PDU',
  '其他'
].map(v => ({
  label: v,
  value: v
}));

export const MONITOR_STATUS_OPTIONS = ['正常', '告警', '离线'].map(v => ({ label: v, value: v }));
export const MONITOR_STATUS_TONE: Record<string, NTagType> = { 正常: 'success', 告警: 'error', 离线: 'default' };

export const ALERT_LEVEL_OPTIONS = ['紧急', '重要', '次要', '提示'].map(v => ({ label: v, value: v }));
export const ALERT_LEVEL_TONE: Record<string, NTagType> = {
  紧急: 'error',
  重要: 'error',
  次要: 'warning',
  提示: 'info',
  P1: 'error',
  P2: 'warning',
  P3: 'info',
  P4: 'default'
};

export const ALERT_STATUS_OPTIONS = ['未确认', '已确认', '已派单', '已关闭'].map(v => ({ label: v, value: v }));
export const ALERT_STATUS_TONE: Record<string, NTagType> = {
  未确认: 'error',
  已确认: 'warning',
  已派单: 'info',
  已关闭: 'success'
};

export const CHANGE_TYPE_OPTIONS = ['上架', '下架', '迁移', '割接', '硬件更换', '配置变更', '巡检工单'].map(v => ({
  label: v,
  value: v
}));
export const CHANGE_STATUS_TONE: Record<string, NTagType> = {
  草稿: 'default',
  审批中: 'warning',
  已批准: 'info',
  已执行: 'success',
  已驳回: 'error'
};

export const SHIFT_OPTIONS = ['白班', '夜班'].map(v => ({ label: v, value: v }));

export const RISK_OPTIONS = ['高', '中', '低'].map(v => ({ label: v, value: v }));
export const RISK_TONE: Record<string, NTagType> = { 高: 'error', 中: 'warning', 低: 'default' };

export const DUAL_STATUS_TONE: Record<string, NTagType> = { 待复核: 'warning', 通过: 'success', 驳回: 'error' };
export const APPROVAL_TONE: Record<string, NTagType> = { 待审批: 'warning', 已批准: 'success', 已拒绝: 'error' };
export const ACCESS_TONE: Record<string, NTagType> = { 未到访: 'default', 已进入: 'info', 已离开: 'success' };

export const PORT_TYPE_OPTIONS = ['电口', '光口', 'SFP+', 'QSFP+', 'QSFP28', '管理口'].map(v => ({
  label: v,
  value: v
}));
export const PORT_STATUS_OPTIONS = [
  { label: '已连接', value: 'CONNECTED' },
  { label: '空闲', value: 'IDLE' },
  { label: '故障', value: 'FAULT' }
];
export const CABLE_TYPE_OPTIONS = ['光纤', '双绞线', 'DAC', 'AOC'].map(v => ({ label: v, value: v }));
export const IP_STATUS_OPTIONS = [
  { label: '空闲', value: 'FREE' },
  { label: '已用', value: 'USED' },
  { label: '预留', value: 'RESERVED' },
  { label: '冲突', value: 'CONFLICT' }
];
export const IP_VERSION_OPTIONS = ['IPv4', 'IPv6'].map(v => ({ label: v, value: v }));

/** 截断长文本用于表格展示 */
export function shortText(value?: string, max = 28): string {
  if (!value) return '—';
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

export function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** 当前时间：yyyy-MM-dd HH:mm:ss（后端 LocalDateTime 统一口径） */
export function nowDateTime(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function numberText(value?: number | string | null, digits = 2): string {
  if (value === null || value === undefined || value === '') return '—';
  const n = Number(value);
  return Number.isFinite(n) ? String(Number(n.toFixed(digits))) : '—';
}
