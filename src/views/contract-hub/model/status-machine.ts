/**
 * 合同状态机
 *
 * 依赖：types（ContractStatus / ContractMark）
 * 被依赖：工作台、台账、详情的状态流转与校验
 * 约束：状态主线唯一；审批/电子签相关状态仅为接入点预留，本轮不接审批引擎、不做电子签。
 */

import type { ContractMark, ContractStatus, ContractType } from './types';

/** 状态展示元数据 */
export interface StatusMeta {
  label: string;
  /** Naive NTag 语义色 */
  type: 'default' | 'info' | 'success' | 'warning' | 'error';
  /** 是否计入履约/收付款/到期统计 */
  counted: boolean;
}

export const STATUS_META: Record<ContractStatus, StatusMeta> = {
  DRAFT: { label: '草稿', type: 'default', counted: false },
  PENDING_APPROVAL: { label: '待审批', type: 'warning', counted: false },
  APPROVING: { label: '审批中', type: 'info', counted: false },
  REJECTED: { label: '已驳回', type: 'error', counted: false },
  APPROVED: { label: '已批准', type: 'info', counted: false },
  SIGNING: { label: '签署中', type: 'info', counted: false },
  EXECUTING: { label: '履行中', type: 'info', counted: true },
  SUSPENDED: { label: '已暂停', type: 'warning', counted: true },
  COMPLETED: { label: '已完成', type: 'success', counted: true },
  TERMINATED: { label: '已终止', type: 'error', counted: false },
  ARCHIVED: { label: '已归档', type: 'default', counted: false },
  VOID: { label: '已作废', type: 'default', counted: false }
};

/** 合法流转表：key 为当前状态，value 为允许流转到的状态 */
const TRANSITIONS: Record<ContractStatus, ContractStatus[]> = {
  DRAFT: ['PENDING_APPROVAL', 'VOID'],
  PENDING_APPROVAL: ['APPROVING', 'DRAFT'],
  APPROVING: ['APPROVED', 'REJECTED'],
  REJECTED: ['DRAFT'],
  APPROVED: ['SIGNING', 'VOID'],
  SIGNING: ['EXECUTING', 'VOID'],
  EXECUTING: ['SUSPENDED', 'COMPLETED', 'TERMINATED'],
  SUSPENDED: ['EXECUTING', 'TERMINATED'],
  COMPLETED: ['ARCHIVED', 'EXECUTING'],
  TERMINATED: ['ARCHIVED'],
  ARCHIVED: [],
  VOID: []
};

/** 需要填写原因才能流转的动作（驳回/终止/作废/重开） */
const REASON_REQUIRED: ContractStatus[] = ['REJECTED', 'TERMINATED', 'VOID', 'EXECUTING'];

/** 判断流转是否合法 */
export function canTransition(from: ContractStatus, to: ContractStatus): boolean {
  return TRANSITIONS[from]?.includes(to) ?? false;
}

/** 取当前状态的所有合法下一步 */
export function nextStatuses(from: ContractStatus): ContractStatus[] {
  return TRANSITIONS[from] ?? [];
}

/** 该流转是否必须填原因（重开 EXECUTING 仅在从 COMPLETED/SUSPENDED 来时需要） */
export function needsReason(from: ContractStatus, to: ContractStatus): boolean {
  if (!REASON_REQUIRED.includes(to)) return false;
  if (to === 'EXECUTING') return from === 'COMPLETED' || from === 'SUSPENDED';
  return true;
}

/** 合同类型展示元数据（筛选器与图表共用同一份标签） */
export const CONTRACT_TYPE_META: Record<ContractType, string> = {
  PURCHASE: '采购',
  SALES: '销售',
  SERVICE: '服务',
  LEASE: '租赁',
  ENGINEERING: '工程',
  FRAMEWORK: '框架',
  LABOR: '劳务',
  OTHER: '其他'
};

/** 标记展示元数据 */
export const MARK_META: Record<ContractMark, { label: string; type: 'error' | 'warning' | 'info' }> = {
  changed: { label: '有变更', type: 'info' },
  overdue: { label: '逾期', type: 'error' },
  risky: { label: '高风险', type: 'error' },
  disputed: { label: '有纠纷', type: 'warning' },
  blocked: { label: '受阻', type: 'warning' }
};

/** 状态主线的阶段分组（详情时间轴用） */
export const STATUS_STAGES: { key: string; label: string; statuses: ContractStatus[] }[] = [
  { key: 'pre', label: '起草审批', statuses: ['DRAFT', 'PENDING_APPROVAL', 'APPROVING', 'REJECTED'] },
  { key: 'sign', label: '签署', statuses: ['APPROVED', 'SIGNING'] },
  { key: 'exec', label: '履行', statuses: ['EXECUTING', 'SUSPENDED'] },
  { key: 'close', label: '结项归档', statuses: ['COMPLETED', 'TERMINATED', 'ARCHIVED', 'VOID'] }
];
