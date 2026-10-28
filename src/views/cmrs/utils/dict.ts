/**
 * CMR 模块公共字典工具
 *
 * 20261026-chenweihua：把 `src/types/api/cmrs.ts` 里的 label 表转成 NSelect 的 options，
 * 让「下拉选项」这一层只有一个来源 —— 后端枚举改了 label，前端所有下拉同步变，
 * 不会出现某个页面手写一份中文标签而与别的页面对不上。
 */

/**
 * NSelect 单个选项。
 *
 * 20261026-chenweihua：用 `type` 而不是 `interface` ——
 * Naive UI 的 `SelectBaseOption` 带 `[k: string]: unknown` 索引签名，
 * 而 TypeScript 只给**类型别名**隐式索引签名，interface 没有。
 * 用 interface 时 `CrmDictOption[]` 赋给 `:options` 会报
 * 「not assignable to type 'SelectMixedOption[]'」，页面还编不过。
 */
export type CrmDictOption = {
  label: string;
  value: string;
};

/**
 * 由 label 表生成下拉选项。
 *
 * @param labelMap 形如 `{ potential: '潜在客户' }` 的 label 表
 * @param valueAsNumber 值为数字的枚举（如客户星级 1~5）传 true
 */
export function buildCrmOptions<T extends string | number>(
  labelMap: Record<T, string>,
  valueAsNumber = false
): CrmDictOption[] {
  return (Object.keys(labelMap) as T[]).map(key => ({
    label: labelMap[key],
    value: valueAsNumber ? (Number(key) as unknown as string) : (key as unknown as string)
  }));
}

/** 客户星级的固定选项（1~5 星不在 label 表里） */
export const CRM_LEVEL_OPTIONS: CrmDictOption[] = [
  { label: '一星', value: '1' },
  { label: '二星', value: '2' },
  { label: '三星', value: '3' },
  { label: '四星', value: '4' },
  { label: '五星', value: '5' }
];

/** 按 label 表取值，取不到时回落到原值（脏数据不至于渲染成空白） */
export function crmLabel<T extends string | number>(labelMap: Record<T, string>, value?: T | null): string {
  if (value === null || value === undefined) return '—';
  return labelMap[value] ?? String(value);
}

/**
 * CRM 模块标识 → 中文名。
 *
 * 20261027-chenweihua：导入 / 导出记录里的「导入类型 / 导出类型」存的是模块标识
 * （customer / lead / payment …），直接显示英文代码在列表里没法看。
 * 这里给一份映射，取不到时回落成原值 —— 新增模块忘了配文案时显示代码，
 * 而不是显示空白或「未知」。
 */
export const CRM_MODULE_LABEL: Record<string, string> = {
  customer: '客户数据',
  lead: '线索数据',
  contact: '联系人数据',
  opportunity: '商机数据',
  order: '订单数据',
  payment: '回款数据',
  'payment-plan': '回款计划',
  invoice: '发票数据',
  expense: '费用数据',
  refund: '退款数据',
  reimbursement: '报销数据',
  'work-order': '工单数据',
  task: '任务数据',
  schedule: '日程数据',
  'work-report': '工作报告',
  followup: '跟进数据',
  campaign: '营销活动',
  competitor: '竞争对手',
  'customer-care': '客户关怀',
  'sms-task': '短信任务',
  'email-task': '邮件任务',
  target: '目标管理',
  approval: '审批数据',
  'call-record': '通话记录',
  'sms-record': '短信记录',
  'import-record': '导入记录',
  'export-record': '导出记录'
};

/** 模块标识 → 中文名（取不到回落原值） */
export function crmModuleLabel(module?: string | null): string {
  if (!module) return '—';
  return CRM_MODULE_LABEL[module] ?? module;
}
