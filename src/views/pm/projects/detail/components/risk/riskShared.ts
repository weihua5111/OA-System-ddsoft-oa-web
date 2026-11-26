/**
 * 风险/问题/变更簇共享口径（20261127-chenweihua）
 * 枚举中文映射与评分阈值统一放这里：三个 tab 与弹窗必须同一套文案，
 * 避免列表与弹窗对同一枚举出现两种翻译；评分口径与后端 RiskMatrix 对齐。
 */
import dayjs from 'dayjs';
import { pmTaskApi } from '@/service/api/pm';
import type { PmIssue } from '@/types/api/pm';
import { pmSettle } from '../../../components/pm-data';

/** type 别名（非 interface）才有隐式索引签名，可赋给 naive-ui SelectMixedOption（含 [k:string]:unknown） */
export type EnumOption = {
  label: string;
  value: string;
};

export const RISK_STATUS_OPTIONS: EnumOption[] = [
  { label: '开放', value: 'open' },
  { label: '已发生', value: 'occurred' },
  { label: '已关闭', value: 'closed' }
];

export const RISK_STRATEGY_OPTIONS: EnumOption[] = [
  { label: '规避', value: 'avoid' },
  { label: '减轻', value: 'mitigate' },
  { label: '转移', value: 'transfer' },
  { label: '接受', value: 'accept' }
];

/** 分类库内为自由文本（seed 有「资源」「供应链」），给常用项 + 允许自定义 */
export const RISK_CATEGORY_OPTIONS: EnumOption[] = ['技术', '进度', '成本', '资源', '供应链', '外部', '管理'].map(
  c => ({
    label: c,
    value: c
  })
);

export const RISK_LEVEL_CN: Record<string, string> = { red: '高', yellow: '中', green: '低' };

export const ISSUE_STATUS_OPTIONS: EnumOption[] = [
  { label: '待处理', value: 'open' },
  { label: '处理中', value: 'in_progress' },
  { label: '已解决', value: 'resolved' },
  { label: '已关闭', value: 'closed' }
];

export const ISSUE_TYPE_OPTIONS: EnumOption[] = [
  { label: '一般问题', value: 'general' },
  { label: '变更请求', value: 'change_request' },
  { label: '不符合项', value: 'nonconformity' }
];

export const ISSUE_PRIORITY_OPTIONS: EnumOption[] = [
  { label: 'P0 紧急', value: 'P0' },
  { label: 'P1 高', value: 'P1' },
  { label: 'P2 中', value: 'P2' },
  { label: 'P3 低', value: 'P3' }
];

export const CHANGE_STATUS_OPTIONS: EnumOption[] = [
  { label: '待决议', value: 'pending' },
  { label: '已批准', value: 'approved' },
  { label: '已驳回', value: 'rejected' },
  { label: '已搁置', value: 'deferred' }
];

export const CHANGE_DECISION_OPTIONS: EnumOption[] = [
  { label: '批准', value: 'approved' },
  { label: '驳回', value: 'rejected' },
  { label: '搁置', value: 'deferred' }
];

export function cnOf(options: EnumOption[], value?: string | null): string {
  if (!value) return '—';
  return options.find(o => o.value === value)?.label ?? value;
}

/** 与后端 RiskMatrix 同口径：≥red 红 / ≥yellow 黄 / 其余绿 */
export function riskLevelOf(score: number, red: number, yellow: number): 'red' | 'yellow' | 'green' {
  if (score >= red) return 'red';
  if (score >= yellow) return 'yellow';
  return 'green';
}

export function riskLevelTagType(level?: string | null): 'error' | 'warning' | 'success' | 'default' {
  if (level === 'red') return 'error';
  if (level === 'yellow') return 'warning';
  if (level === 'green') return 'success';
  return 'default';
}

export function riskStatusTagType(status?: string | null): 'error' | 'warning' | 'default' {
  if (status === 'occurred') return 'error';
  if (status === 'open') return 'warning';
  return 'default';
}

export function issueStatusTagType(status?: string | null): 'error' | 'warning' | 'info' | 'success' | 'default' {
  if (status === 'open') return 'warning';
  if (status === 'in_progress') return 'info';
  if (status === 'resolved') return 'success';
  return 'default';
}

export function changeStatusTagType(status?: string | null): 'error' | 'warning' | 'success' | 'default' {
  if (status === 'pending') return 'warning';
  if (status === 'approved') return 'success';
  if (status === 'rejected') return 'error';
  return 'default';
}

/** 超期口径：目标解决日早于今天且未解决/未关闭 */
export function isIssueOverdue(row: PmIssue): boolean {
  if (!row.targetDate) return false;
  if (row.status === 'resolved' || row.status === 'closed') return false;
  return row.targetDate < dayjs().format('YYYY-MM-DD');
}

export interface TaskOption {
  label: string;
  value: string;
}

/**
 * 应对/实施任务下拉数据源：pmTaskApi.page 前 200 条（任务分页上限 1000，
 * 下拉取 200 已覆盖常规项目；超大项目靠 filterable 本地过滤）。
 * 失败返回空数组不阻塞表单主体（全局已提示）。
 */
export async function loadTaskOptions(projectId: string): Promise<TaskOption[]> {
  const res = await pmSettle(() => pmTaskApi.page({ projectId, pageNum: 1, pageSize: 200 }));
  if (!res.ok) return [];
  const rows = res.data?.rows ?? [];
  return rows.map(t => ({
    label: `${t.taskCode ? `${t.taskCode} ` : ''}${t.title}`,
    value: String(t.id)
  }));
}
