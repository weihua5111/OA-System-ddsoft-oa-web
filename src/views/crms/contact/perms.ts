/**
 * 联系人域按钮权限点。
 *
 * 20261026-chenweihua：集中声明而非在 hasAuth() 里写字面量 —— 项目门禁要求权限点归属到路由，
 * 且授权弹框按这些码渲染按钮；码与契约 §4.2 的 `crm:contact` 前缀一致。
 */
export const CONTACT_PERMS = {
  list: { code: 'crm:contact:list', name: '联系人查询' },
  query: { code: 'crm:contact:query', name: '联系人详情' },
  add: { code: 'crm:contact:add', name: '新增联系人' },
  edit: { code: 'crm:contact:edit', name: '修改联系人' },
  remove: { code: 'crm:contact:remove', name: '删除联系人' }
} as const;

export type ContactPermKey = keyof typeof CONTACT_PERMS;
