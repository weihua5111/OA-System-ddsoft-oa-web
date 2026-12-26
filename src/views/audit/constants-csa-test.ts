/**
 * 20261225-chenweihua：CSA + 控制测试 枚举字典与标签配色（FE-W01-07 / FE-W01-08）。
 * 取值与契约 w1-csa-test.md 第 0 节枚举字典一致；页面展示一律走本表，不另写中文映射。
 */
import type { Opt } from './constants';

export const CSA_METHOD_OPTIONS: Opt[] = [
  { value: 'QUESTIONNAIRE', label: '问卷' },
  { value: 'WORKSHOP', label: '研讨' },
  { value: 'INTERVIEW', label: '访谈' },
  { value: 'SELF_ASSESSMENT', label: '自评' }
];

export const CSA_DIMENSION_OPTIONS: Opt[] = [
  { value: 'CE', label: '控制环境' },
  { value: 'RA', label: '风险评估' },
  { value: 'CA', label: '控制活动' },
  { value: 'IC', label: '信息沟通' },
  { value: 'MO', label: '监控' }
];

export const CSA_SCHEME_STATUS_OPTIONS: Opt[] = [
  { value: 'DRAFT', label: '草稿' },
  { value: 'IN_PROGRESS', label: '进行中' },
  { value: 'COMPLETED', label: '已完成' },
  { value: 'CLOSED', label: '已关闭' }
];

export const CSA_TASK_STATUS_OPTIONS: Opt[] = [
  { value: 'DRAFT', label: '待填报' },
  { value: 'SUBMITTED', label: '已提交' },
  { value: 'REVIEWED', label: '已复核' },
  { value: 'RETURNED', label: '退回修改' }
];

export const TEST_TYPE_OPTIONS: Opt[] = [
  { value: 'WALKTHROUGH', label: '穿行' },
  { value: 'DESIGN', label: '设计' },
  { value: 'OPERATING', label: '运行' },
  { value: 'ITGC', label: 'ITGC' }
];

export const TEST_CONCLUSION_OPTIONS: Opt[] = [
  { value: 'EFFECTIVE', label: '有效' },
  { value: 'PARTIAL', label: '部分有效' },
  { value: 'INEFFECTIVE', label: '无效' },
  { value: 'NA', label: '不适用' }
];

export const SAMPLE_RESULT_OPTIONS: Opt[] = [
  { value: 'PASS', label: '通过' },
  { value: 'DEVIATION', label: '偏差' },
  { value: 'NA', label: '不适用' }
];

export const TEST_PLAN_STATUS_OPTIONS: Opt[] = [
  { value: 'DRAFT', label: '计划' },
  { value: 'EXECUTING', label: '执行中' },
  { value: 'SUBMITTED', label: '已提交' },
  { value: 'REVIEWED', label: '已复核' }
];

export const SAMPLING_METHOD_OPTIONS: Opt[] = [
  { value: 'RANDOM', label: '随机抽样' },
  { value: 'STRATIFIED', label: '分层抽样' },
  { value: 'INSPECTION', label: '检查法' },
  { value: 'INQUIRY', label: '询问法' }
];

function toMap(opts: Opt[]): Record<string, string> {
  const m: Record<string, string> = {};
  for (const o of opts) m[o.value] = o.label;
  return m;
}

export const CSA_METHOD_MAP = toMap(CSA_METHOD_OPTIONS);
export const CSA_DIMENSION_MAP = toMap(CSA_DIMENSION_OPTIONS);
export const CSA_SCHEME_STATUS_MAP = toMap(CSA_SCHEME_STATUS_OPTIONS);
export const CSA_TASK_STATUS_MAP = toMap(CSA_TASK_STATUS_OPTIONS);
export const TEST_TYPE_MAP = toMap(TEST_TYPE_OPTIONS);
export const TEST_CONCLUSION_MAP = toMap(TEST_CONCLUSION_OPTIONS);
export const SAMPLE_RESULT_MAP = toMap(SAMPLE_RESULT_OPTIONS);
export const TEST_PLAN_STATUS_MAP = toMap(TEST_PLAN_STATUS_OPTIONS);
export const SAMPLING_METHOD_MAP = toMap(SAMPLING_METHOD_OPTIONS);

type TagType = 'error' | 'warning' | 'info' | 'success' | 'default';

export function schemeTagType(status: string): TagType {
  if (status === 'IN_PROGRESS') return 'info';
  if (status === 'COMPLETED') return 'success';
  if (status === 'CLOSED') return 'default';
  return 'warning';
}

export function taskTagType(status: string): TagType {
  if (status === 'REVIEWED') return 'success';
  if (status === 'SUBMITTED') return 'info';
  if (status === 'RETURNED') return 'error';
  return 'warning';
}

export function conclusionTagType(conclusion: string): TagType {
  if (conclusion === 'EFFECTIVE') return 'success';
  if (conclusion === 'PARTIAL') return 'warning';
  if (conclusion === 'INEFFECTIVE') return 'error';
  return 'default';
}

export function resultTagType(result: string): TagType {
  if (result === 'PASS') return 'success';
  if (result === 'DEVIATION') return 'error';
  return 'default';
}

export function planTagType(status: string): TagType {
  if (status === 'REVIEWED') return 'success';
  if (status === 'SUBMITTED') return 'info';
  if (status === 'EXECUTING') return 'warning';
  return 'default';
}
