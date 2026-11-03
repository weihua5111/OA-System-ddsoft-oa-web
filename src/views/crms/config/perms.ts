/**
 * CRM 配置域（系统公告 / 内部消息）的权限码
 *
 * 20261027-chenweihua：这两页复用平台既有的公告与消息能力，权限码也沿用平台的
 * `system:notice:*`；但按规范，页面里不写权限码字面量 ——
 * 字面量会让 scripts/scan-perms.mjs 无法把权限点归属到路由，授权树上也就没有这两页的勾选项。
 */

/** 权限点 */
export interface CrmConfigPerm {
  /** 权限码 */
  code: string;
  /** 权限名称 */
  label: string;
}

/** 系统公告权限 */
export const CRM_NOTICE_PERMS = {
  list: { code: 'system:notice:list', label: '公告查询' } satisfies CrmConfigPerm,
  add: { code: 'system:notice:add', label: '发布公告' } satisfies CrmConfigPerm,
  remove: { code: 'system:notice:remove', label: '删除公告' } satisfies CrmConfigPerm
};

/** 内部消息权限 */
export const CRM_MESSAGE_PERMS = {
  list: { code: 'crm:message:list', label: '消息查询' } satisfies CrmConfigPerm,
  remove: { code: 'crm:message:remove', label: '删除消息' } satisfies CrmConfigPerm
};
