/**
 * 用户管理页按钮权限点。
 * 约定见 docs/20261015-按钮权限开发规范.md：code 必须与 sys_menu 中 F 类型按钮节点的 perms 一致。
 */
export const USER_PERMS = {
  query: { code: 'system:user:query', name: '用户查询' },
  add: { code: 'system:user:add', name: '新增用户' },
  edit: { code: 'system:user:edit', name: '修改用户' },
  remove: { code: 'system:user:remove', name: '删除用户' },
  export: { code: 'system:user:export', name: '导出用户' },
  import: { code: 'system:user:import', name: '导入用户' },
  resetPwd: { code: 'system:user:resetPwd', name: '重置密码' }
} as const;

export type UserPermKey = keyof typeof USER_PERMS;
