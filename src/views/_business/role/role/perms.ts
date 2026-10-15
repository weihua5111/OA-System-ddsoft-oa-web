/**
 * 角色管理页按钮权限点。
 * 约定见 docs/20261015-按钮权限开发规范.md：code 必须与 sys_menu 中 F 类型按钮节点的 perms 一致。
 */
export const ROLE_PERMS = {
  query: { code: 'system:role:query', name: '角色查询' },
  add: { code: 'system:role:add', name: '新增角色' },
  edit: { code: 'system:role:edit', name: '修改角色' },
  remove: { code: 'system:role:remove', name: '删除角色' },
  export: { code: 'system:role:export', name: '导出角色' }
} as const;

export type RolePermKey = keyof typeof ROLE_PERMS;
