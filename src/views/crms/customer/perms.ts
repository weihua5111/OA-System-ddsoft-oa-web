/**
 * 客户域按钮权限点。
 *
 * 20261026-chenweihua：项目门禁（eslint no-restricted-syntax）禁止在 hasAuth() 里写权限码字面量，
 * 权限点必须集中声明成常量，否则 scripts/scan-perms.mjs 无法把权限归属到路由、授权弹框里也看不到这个按钮。
 * 权限码与契约 §4.1 / 附录 B 的 `crm:customer` 前缀逐字对齐，后端 sys_menu 的 F 类型节点用的是同一批码。
 */
export const CUSTOMER_PERMS = {
  list: { code: 'crm:customer:list', name: '客户查询' },
  query: { code: 'crm:customer:query', name: '客户详情' },
  add: { code: 'crm:customer:add', name: '新增客户' },
  edit: { code: 'crm:customer:edit', name: '修改客户' },
  remove: { code: 'crm:customer:remove', name: '删除客户' },
  transfer: { code: 'crm:customer:transfer', name: '转移客户' },
  claim: { code: 'crm:customer:claim', name: '领取客户' },
  merge: { code: 'crm:customer:merge', name: '合并客户' }
} as const;

export type CustomerPermKey = keyof typeof CUSTOMER_PERMS;
