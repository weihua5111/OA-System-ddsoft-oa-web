/**
 * 财务域按钮权限点
 *
 * 20261026-chenweihua：code 与后端 @SaCheckPermission 逐字符一致
 * （oa-service flowengine-crm-api 的 PaymentPlan / Payment / Refund / Invoice / Expense / Reimbursement Controller），
 * 页面里禁止出现权限码字面量（ESLint no-restricted-syntax 会拦），统一从这里引用常量。
 *
 * 「提交审批」「审批」是后端单独的动作接口（契约 §4.4 只写了 `crm:xxx:*` 通配），
 * 因此这里按 Controller 上实际标注的 code 单独声明，而不是复用 edit ——
 * 复用 edit 会让「能改单据的人」自动获得「能替财务裁决」的权限。
 */
export const PAYMENT_PLAN_PERMS = {
  list: { code: 'crm:payment-plan:list', name: '回款计划查询' },
  query: { code: 'crm:payment-plan:query', name: '回款计划详情' },
  add: { code: 'crm:payment-plan:add', name: '回款计划新增' },
  edit: { code: 'crm:payment-plan:edit', name: '回款计划修改' },
  remove: { code: 'crm:payment-plan:remove', name: '回款计划删除' }
} as const;

export const PAYMENT_PERMS = {
  list: { code: 'crm:payment:list', name: '回款单查询' },
  query: { code: 'crm:payment:query', name: '回款单详情' },
  add: { code: 'crm:payment:add', name: '回款单新增' },
  edit: { code: 'crm:payment:edit', name: '回款单修改' },
  remove: { code: 'crm:payment:remove', name: '回款单删除' },
  submit: { code: 'crm:payment:submit', name: '回款单提交审批' },
  approve: { code: 'crm:payment:approve', name: '回款单审批' }
} as const;

export const REFUND_PERMS = {
  list: { code: 'crm:refund:list', name: '退款单查询' },
  query: { code: 'crm:refund:query', name: '退款单详情' },
  add: { code: 'crm:refund:add', name: '退款单新增' },
  edit: { code: 'crm:refund:edit', name: '退款单修改' },
  remove: { code: 'crm:refund:remove', name: '退款单删除' },
  submit: { code: 'crm:refund:submit', name: '退款单提交审批' },
  approve: { code: 'crm:refund:approve', name: '退款单审批' }
} as const;

export const INVOICE_PERMS = {
  list: { code: 'crm:invoice:list', name: '发票查询' },
  query: { code: 'crm:invoice:query', name: '发票详情' },
  add: { code: 'crm:invoice:add', name: '发票新增' },
  edit: { code: 'crm:invoice:edit', name: '发票修改' },
  remove: { code: 'crm:invoice:remove', name: '发票删除' },
  void: { code: 'crm:invoice:edit', name: '发票作废' }
} as const;

export const EXPENSE_PERMS = {
  list: { code: 'crm:expense:list', name: '费用查询' },
  query: { code: 'crm:expense:query', name: '费用详情' },
  add: { code: 'crm:expense:add', name: '费用新增' },
  edit: { code: 'crm:expense:edit', name: '费用修改' },
  remove: { code: 'crm:expense:remove', name: '费用删除' },
  reimburse: { code: 'crm:expense:edit', name: '费用关联报销单' }
} as const;

export const REIMBURSEMENT_PERMS = {
  list: { code: 'crm:reimbursement:list', name: '报销单查询' },
  query: { code: 'crm:reimbursement:query', name: '报销单详情' },
  add: { code: 'crm:reimbursement:add', name: '报销单新增' },
  edit: { code: 'crm:reimbursement:edit', name: '报销单修改' },
  remove: { code: 'crm:reimbursement:remove', name: '报销单删除' },
  submit: { code: 'crm:reimbursement:submit', name: '报销单提交审批' },
  approve: { code: 'crm:reimbursement:approve', name: '报销单审批' }
} as const;
