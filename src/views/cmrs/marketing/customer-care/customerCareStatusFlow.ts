/**
 * 客户关怀状态流转表
 *
 * 20261026-chenweihua：与后端 CustomerCareApplicationService 的 ALLOWED_TRANSITIONS 逐条对齐 ——
 * 未处理 → 已处理 / 已忽略；已处理可以撤销回未处理（送错了要能改回来）；
 * 已忽略与已过期是终态 —— 已忽略说明这次提醒明确不送，再送一次是骚扰客户；
 * 已过期说明生日已经过了，再补处理没有意义。
 *
 * 前端照这张表渲染，是为了不让用户点一个后端必然拒绝的状态。
 */
import type { CrmCareStatus } from '@/types/api/cmrs';

/** 当前状态 → 允许变更到的状态 */
export const CUSTOMER_CARE_STATUS_FLOW: Record<CrmCareStatus, CrmCareStatus[]> = {
  unhandled: ['handled', 'ignored'],
  handled: ['unhandled'],
  ignored: [],
  expired: []
};

/** 某状态是否还能处理（终态为 false） */
export function canCustomerCareTransition(status: CrmCareStatus): boolean {
  return (CUSTOMER_CARE_STATUS_FLOW[status] ?? []).length > 0;
}

/** 某状态允许变更到的状态列表 */
export function allowedCustomerCareTransitions(status: CrmCareStatus): CrmCareStatus[] {
  return CUSTOMER_CARE_STATUS_FLOW[status] ?? [];
}
