/**
 * 工单域枚举下拉选项
 *
 * 20261027-chenweihua：选项**逐条照抄原型《工单管理》的 Axure 注释**：
 * - 工单状态：全部 / 处理中 / 已完结 / 被退回；
 * - 工单类型：全部 / 普通工单 / 售后工单 / 维修工单；
 * - 紧急程度：全部 / 非常紧急 / 紧急 / 一般；
 * - 等待时间：全部 / 1小时 / 2小时 / 4小时 / 8小时 / 12小时 / 24小时 / 3天 / 7天 / 7天以上。
 *
 * <p>20261027-chenweihua：原型的**筛选下拉**与**表格状态标签**措辞不一致 ——
 * 筛选下拉写「处理中」，表格标签写「待处理」，指的是同一状态（后端 pending）。
 * 这里保留原型措辞（筛选下拉用「处理中」），并在注释里写清对应关系。
 */
import { CRM_WORK_ORDER_STATUS_LABEL, CRM_WORK_ORDER_TYPE_LABEL } from '@/types/api/crms';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';

export type WorkOrderDictOption = {
  label: string;
  value: string;
};

/** 工单状态（筛选下拉用；「处理中」= 后端 pending） */
export const WORK_ORDER_STATUS_OPTIONS: WorkOrderDictOption[] = [
  { label: '全部', value: '' },
  { label: '处理中', value: 'pending' },
  { label: '已完结', value: 'finished' },
  { label: '被退回', value: 'returned' }
];

/** 工单类型 */
export const WORK_ORDER_TYPE_OPTIONS: WorkOrderDictOption[] = [
  { label: '全部', value: '' },
  { label: '普通工单', value: 'normal' },
  { label: '售后工单', value: 'after_sale' },
  { label: '维修工单', value: 'repair' }
];

/**
 * 紧急程度。
 *
 * 20261027-chenweihua：原型只有三档（非常紧急 / 紧急 / 一般），
 * 后端枚举有四档（urgent/high/normal/low）——
 * `low`（低）没有对应的原型选项，仍保留在字典里，
 * 以便历史数据里 priority=low 的工单不会在表格里显示成空。
 */
export const WORK_ORDER_PRIORITY_OPTIONS: WorkOrderDictOption[] = [
  { label: '全部', value: '' },
  { label: '非常紧急', value: 'urgent' },
  { label: '紧急', value: 'high' },
  { label: '一般', value: 'normal' },
  { label: '低', value: 'low' }
];

/** 等待时间（后端暂无对应入参，控件保留但禁用） */
export const WORK_ORDER_WAIT_TIME_OPTIONS: WorkOrderDictOption[] = [
  { label: '全部', value: '' },
  { label: '1小时', value: '1' },
  { label: '2小时', value: '2' },
  { label: '4小时', value: '4' },
  { label: '8小时', value: '8' },
  { label: '12小时', value: '12' },
  { label: '24小时', value: '24' },
  { label: '3天', value: '72' },
  { label: '7天', value: '168' },
  { label: '7天以上', value: '999' }
];

/**
 * 工单分类（高级搜索面板的「工单分类」）。
 *
 * 20261027-chenweihua：原型选项是 全部工单 / 我发起的 / 我处理的 / 抄送给我的；
 * 其中「抄送给我的」后端没有对应字段（fe_crm_work_order 无抄送人列），
 * 该页签在页面上保留但标注为暂不可用。
 */
export const WORK_ORDER_CATEGORY_OPTIONS: WorkOrderDictOption[] = [
  { label: '全部工单', value: 'all' },
  { label: '我发起的', value: 'created' },
  { label: '我处理的', value: 'handled' },
  { label: '抄送给我的', value: 'cc' }
];

/** 表格状态标签用的 label（与筛选下拉的措辞不同，按原型各说各的） */
export const WORK_ORDER_STATUS_TAG_LABEL = CRM_WORK_ORDER_STATUS_LABEL;

/**
 * 紧急程度的中文文案。
 *
 * 20261027-chenweihua：原型用的是 非常紧急 / 紧急 / 一般 三档，
 * 后端枚举还有一档「低」—— 表格与详情页都走这一个函数，措辞不会两处不一样。
 */
export function workOrderPriorityLabel(priority?: string | null): string {
  if (priority === 'urgent') return '非常紧急';
  if (priority === 'high') return '紧急';
  if (priority === 'normal') return '一般';
  if (priority === 'low') return '低';
  return '—';
}

/** 工单类型 label */
export const WORK_ORDER_TYPE_TAG_LABEL = CRM_WORK_ORDER_TYPE_LABEL;

/**
 * 联系人下拉选项：保留 customerId，工单按客户收敛联系人
 *
 * 20261026-chenweihua：用 `type` 而不是 `interface` ——
 * interface 没有隐式索引签名，赋给 Naive UI 的 `:options` 会报类型不兼容。
 */
export type WorkOrderContactOption = CrmPickerOption & {
  customerId: string;
};
