/**
 * 订单域按钮权限点
 *
 * 20261026-chenweihua：code 与 sys_menu 的 F 节点逐字符一致（V20261026_02__crm_permissions.sql）；
 * 「撤销审批」走的是审批单的撤销接口，所以用的是 crm:approval:revoke 而不是订单自己的权限。
 */
export const ORDER_PERMS = {
  list: { code: 'crm:order:list', name: '订单查询' },
  query: { code: 'crm:order:query', name: '订单详情' },
  add: { code: 'crm:order:add', name: '订单新增' },
  edit: { code: 'crm:order:edit', name: '订单修改' },
  remove: { code: 'crm:order:remove', name: '订单删除' },
  submit: { code: 'crm:order:submit', name: '订单提交审批' },
  approve: { code: 'crm:order:approve', name: '订单审批' },
  /**
   * 订单转移。
   * 20261030-chenweihua（BP-09）：独立权限码 —— 能改订单资料的人不一定有权把单子转给同事。
   */
  transfer: { code: 'crm:order:transfer', name: '订单转移' },
  /** 行内「跟进」用跟进域的权限 —— 跟进记录是跨实体的，统一走 crm:followup:add */
  followupAdd: { code: 'crm:followup:add', name: '跟进新增' },
  approvalRevoke: { code: 'crm:approval:revoke', name: '审批单撤销' }
} as const;
