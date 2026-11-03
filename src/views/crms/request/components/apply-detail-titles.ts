/**
 * 申请单详情页标题（按类型 × 审批状态）
 *
 * 20261030-chenweihua：原型里五类申请单各有两张详情页（待审批 / 已通过），
 * 两张的标题**不一样，而且写法也不一样**：
 * 待审批那张是「xxx详情 (待审批)」（括号前有一个空格），
 * 已通过那张是「xxx详情(已通过)」（括号前没有空格）。
 * 请示那一类待审批页在原型里叫「请示审批详情」，已通过页叫「工作请示详情」——
 * 同一个业务类型在两张原型图上换了名字，这里两张都照抄，不替原型统一。
 *
 * 20261030-chenweihua：借款那一类原型把「申请」写成了「审请」——
 * 那是原型的错别字，但复刻口径是照抄原文（大小写、全角标点都照抄），
 * 所以这里原样保留，不自作主张改成「申请」。
 *
 * 20261103-chenweihua（BP-03）：这份字典被弹窗版式与独立详情页共用，
 * 所以放在 request/components 下 —— 原先放在 list/ 下，独立页要跨目录 import。
 */
import type { CrmApprovalStatus } from '@/types/api/crms';
import type { CrmApplyKind } from '@/views/crms/components/approval-fields';

/** 不带状态的基准标题（原型详情页正文里那行大标题） */
const BASE_TITLE: Record<CrmApplyKind, string> = {
  leave: '请假申请详情',
  travel: '出差申请详情',
  loan: '借款审请详情',
  instruct: '工作请示详情',
  visit: '客户拜访详情'
};

/** 各状态专属的标题（只有原型画出来的两种状态才有，其余状态用基准标题） */
const STATUS_TITLE: Record<CrmApplyKind, Partial<Record<CrmApprovalStatus, string>>> = {
  leave: {
    approving: '请假申请详情 (待审批)',
    approved: '请假申请详情(已通过)'
  },
  travel: {
    approving: '出差申请详情 (待审批)',
    approved: '出差申请详情(已通过)'
  },
  loan: {
    approving: '借款审请详情 (待审批)',
    approved: '借款申请详情(已通过)'
  },
  instruct: {
    approving: '请示审批详情 (待审批)',
    approved: '工作请示详情(已通过)'
  },
  visit: {
    approving: '客户拜访详情 (待审批)',
    approved: '客户拜访详情(已通过)'
  }
};

/**
 * 取申请单详情页的标题。
 *
 * @param kind 申请类型
 * @param status 审批状态
 */
export function getApplyDetailTitle(kind: CrmApplyKind, status?: CrmApprovalStatus | null): string {
  if (!status) return BASE_TITLE[kind];
  return STATUS_TITLE[kind][status] ?? BASE_TITLE[kind];
}
