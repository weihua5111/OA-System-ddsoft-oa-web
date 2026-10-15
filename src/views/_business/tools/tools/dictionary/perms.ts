/**
 * 数据字典页按钮权限点。
 * 约定见 docs/20261015-按钮权限开发规范.md：code 必须与 sys_menu 中 F 类型按钮节点的 perms 一致。
 */
export const DICTIONARY_PERMS = {
  query: { code: 'system:dict:query', name: '字典查询' },
  add: { code: 'system:dict:add', name: '新增字典' },
  edit: { code: 'system:dict:edit', name: '修改字典' },
  remove: { code: 'system:dict:remove', name: '删除字典' },
  export: { code: 'system:dict:export', name: '导出字典' }
} as const;

export type DictionaryPermKey = keyof typeof DICTIONARY_PERMS;
