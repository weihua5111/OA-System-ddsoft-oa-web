/**
 * 办工申请页按钮权限点
 *
 * 20261026-chenweihua：办工申请的数据来自审批单（契约 §4.3 的 /crm/approval），
 * 权限点也就沿用 crm:approval 前缀 —— 后端只认这一批码，
 * 另立一套 crm:request:* 只会让非超管在授权树上勾不到这个页面。
 */
export const REQUEST_PERMS = {
  list: { code: 'crm:approval:list', name: '办工申请查询' },
  query: { code: 'crm:approval:query', name: '办工申请详情' },
  add: { code: 'crm:approval:add', name: '办工申请新增' },
  edit: { code: 'crm:approval:edit', name: '办工申请修改' },
  remove: { code: 'crm:approval:remove', name: '办工申请删除' },
  approve: { code: 'crm:approval:approve', name: '办工申请审批' },
  revoke: { code: 'crm:approval:revoke', name: '办工申请撤销' }
} as const;
