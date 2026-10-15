/**
 * 数据库管理页按钮权限点。
 * 约定见 docs/20261015-按钮权限开发规范.md：code 必须与 sys_menu 中 F 类型按钮节点的 perms 一致。
 * 注意：本页 code 以 `system:database:` 为前缀，与后端资源名一致。
 */
export const DATABASE_PERMS = {
  query: { code: 'system:database:query', name: '数据库查询' },
  add: { code: 'system:database:add', name: '新增数据库连接' },
  edit: { code: 'system:database:edit', name: '修改数据库连接' },
  remove: { code: 'system:database:remove', name: '删除数据库连接' },
  execute: { code: 'system:database:execute', name: '执行 SQL' }
} as const;

export type DatabasePermKey = keyof typeof DATABASE_PERMS;
