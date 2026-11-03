/**
 * 审批管理页按钮权限点
 *
 * 20261026-chenweihua：code 与 sys_menu 的 F 节点逐字符一致（V20261026_02__crm_permissions.sql）。
 */
export const APPROVAL_PERMS = {
  list: { code: 'crm:approval:list', name: '审批单查询' },
  query: { code: 'crm:approval:query', name: '审批单详情' },
  add: { code: 'crm:approval:add', name: '审批单新增' },
  edit: { code: 'crm:approval:edit', name: '审批单修改' },
  remove: { code: 'crm:approval:remove', name: '审批单删除' },
  approve: { code: 'crm:approval:approve', name: '审批单审批' },
  revoke: { code: 'crm:approval:revoke', name: '审批单撤销' }
} as const;
