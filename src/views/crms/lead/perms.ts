/**
 * 销售线索域按钮权限点。
 *
 * 20261026-chenweihua：集中声明而非在 hasAuth() 里写字面量 —— 项目门禁要求权限点归属到路由，
 * 且授权弹框按这些码渲染按钮；码与契约 §4.2 的 `crm:lead` 前缀一致。
 */
export const LEAD_PERMS = {
  list: { code: 'crm:lead:list', name: '线索查询' },
  query: { code: 'crm:lead:query', name: '线索详情' },
  add: { code: 'crm:lead:add', name: '新增线索' },
  edit: { code: 'crm:lead:edit', name: '修改线索' },
  remove: { code: 'crm:lead:remove', name: '删除线索' },
  convert: { code: 'crm:lead:convert', name: '线索转客户' },
  claim: { code: 'crm:lead:claim', name: '领取线索' },
  transfer: { code: 'crm:lead:transfer', name: '转移线索' }
} as const;

export type LeadPermKey = keyof typeof LEAD_PERMS;
