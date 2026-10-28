/**
 * 跟进记录域按钮权限点。
 *
 * 20261026-chenweihua：集中声明而非在 hasAuth() 里写字面量 —— 项目门禁要求权限点归属到路由，
 * 且授权弹框按这些码渲染按钮；码与契约 §4.2 的 `crm:followup` 前缀一致。
 */
export const FOLLOWUP_PERMS = {
  list: { code: 'crm:followup:list', name: '跟进记录查询' },
  query: { code: 'crm:followup:query', name: '跟进记录详情' },
  add: { code: 'crm:followup:add', name: '新增跟进记录' },
  edit: { code: 'crm:followup:edit', name: '修改跟进记录' },
  remove: { code: 'crm:followup:remove', name: '删除跟进记录' }
} as const;

export type FollowupPermKey = keyof typeof FOLLOWUP_PERMS;
