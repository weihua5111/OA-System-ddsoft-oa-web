/**
 * 财务域枚举下拉选项
 *
 * 20261026-chenweihua：财务六个页面的下拉全部走 label 表生成，
 * 这样后端改了枚举文案，六个页面一起变；手写 label 映射迟早会有一个页面漏改，
 * 联调时表现为「同一个状态在回款页显示待回款、在回款计划页显示 pending」。
 */
import {
  CRM_EXPENSE_STATUS_LABEL,
  CRM_EXPENSE_TYPE_LABEL,
  CRM_FINANCE_DOC_STATUS_LABEL,
  CRM_INVOICE_TYPE_LABEL,
  CRM_PAYMENT_METHOD_LABEL,
  CRM_PAYMENT_PLAN_STATUS_LABEL
} from '@/types/api/crms';
import { buildCrmOptions } from '@/views/crms/utils/dict';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';

/**
 * 订单下拉选项：保留 customerId，财务单据按客户收敛，避免选到别的客户的订单
 *
 * 20261026-chenweihua：用 `type` 而不是 `interface` ——
 * interface 没有隐式索引签名，赋给 Naive UI 的 `:options` 会报类型不兼容。
 */
export type FinanceOrderOption = CrmPickerOption & {
  customerId: string;
  /** 订单负责人（原型「订单所属人员」列取的是订单的 owner_name，不是单据自己的） */
  ownerName?: string | null;
};

/**
 * 商机下拉选项：保留 customerId，费用挂商机时同理
 *
 * 20261026-chenweihua：同上，必须用 type 别名而不是 interface。
 */
export type FinanceOpportunityOption = CrmPickerOption & {
  customerId: string;
};

export const FINANCE_PAYMENT_PLAN_STATUS_OPTIONS = buildCrmOptions(CRM_PAYMENT_PLAN_STATUS_LABEL);

export const FINANCE_PAYMENT_METHOD_OPTIONS = buildCrmOptions(CRM_PAYMENT_METHOD_LABEL);

export const FINANCE_INVOICE_TYPE_OPTIONS = buildCrmOptions(CRM_INVOICE_TYPE_LABEL);

export const FINANCE_EXPENSE_TYPE_OPTIONS = buildCrmOptions(CRM_EXPENSE_TYPE_LABEL);

export const FINANCE_EXPENSE_STATUS_OPTIONS = buildCrmOptions(CRM_EXPENSE_STATUS_LABEL);

/** 回款单 / 退款单 / 报销单共用审批状态口径（契约 §3.6，多一个「未提交」草稿态） */
export const FINANCE_APPROVAL_STATUS_OPTIONS = buildCrmOptions(CRM_FINANCE_DOC_STATUS_LABEL);

/**
 * 逾期状态（原型《回款管理》的筛选位与列表列）。
 *
 * 20261027-chenweihua：取值来自原型示例数据（正常 / 逾期）。
 * 但 `fe_crm_payment` **没有逾期字段**，也没有「逾期天数」阈值配置 ——
 * 所以这两个值目前只能作为筛选词存在，页面上标了「后端暂未接入」，
 * 真的判逾期要按「该订单的回款计划里已过计划日且未收齐的期次」聚合，那是 BP 包的事。
 */
export const FINANCE_OVERDUE_OPTIONS = [
  { label: '正常', value: 'normal' },
  { label: '逾期', value: 'overdue' }
];

/**
 * 回款类型（原型《回款管理》高级搜索面板的一个条件）。
 *
 * 20261027-chenweihua：原型没给出这个下拉的取值（Axure 导出 HTML 里只有控件没有选项），
 * 这里按「全款 / 部分回款」实现，并明确写进页面的口径说明 ——
 * 与其默默编一个值域让人以为原型就是这么定的，不如把不确定的地方摆出来。
 * 另外 `fe_crm_payment` 没有回款类型字段，后端同样未接入。
 */
export const FINANCE_PAYMENT_TYPE_OPTIONS = [
  { label: '全款', value: 'full' },
  { label: '部分回款', value: 'partial' }
];

/**
 * 报销部门（原型《全部报销单》的筛选位）。
 *
 * 20261027-chenweihua：部门下拉**不写死选项** —— 部门来自人员目录里的 deptId/deptName，
 * 写死一份「销售一部/销售二部」就是编数据，用户一选就查不到东西。
 * 真正的选项由 {@link buildFinanceDeptOptions} 从人员选项里去重生成。
 */
export function buildFinanceDeptOptions(userOptions: CrmPickerOption[]): { label: string; value: string }[] {
  const map = new Map<string, string>();
  userOptions.forEach(item => {
    if (!item.deptId || !item.deptName) return;
    map.set(String(item.deptId), item.deptName);
  });
  return [...map.entries()].map(([value, label]) => ({ label, value }));
}
