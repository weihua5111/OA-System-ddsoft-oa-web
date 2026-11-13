/**
 * Teable 多维表格权限点
 *
 * 20261113-chenweihua：code 与后端 TeableController @SaCheckPermission 及
 * sys_menu F 节点逐字符一致。字段/视图读写归入 table 权限（Teable 侧字段/视图
 * 是表的子资源），分享独立管控（shareId 是对外能力凭证）。
 */
export const TEABLE_PERMS = {
  spaceList: { code: 'teable:space:list', name: '空间列表' },
  baseList: { code: 'teable:base:list', name: '数据库列表' },
  baseQuery: { code: 'teable:base:query', name: '数据库详情' },
  baseAdd: { code: 'teable:base:add', name: '新建数据库' },
  baseEdit: { code: 'teable:base:edit', name: '编辑数据库' },
  baseRemove: { code: 'teable:base:remove', name: '删除数据库' },
  tableList: { code: 'teable:table:list', name: '表与字段视图查询' },
  tableAdd: { code: 'teable:table:add', name: '新建/复制表' },
  tableEdit: { code: 'teable:table:edit', name: '编辑表与字段' },
  tableRemove: { code: 'teable:table:remove', name: '删除表' },
  recordList: { code: 'teable:record:list', name: '记录列表' },
  recordQuery: { code: 'teable:record:query', name: '记录详情' },
  recordAdd: { code: 'teable:record:add', name: '新建记录' },
  recordEdit: { code: 'teable:record:edit', name: '编辑记录' },
  recordRemove: { code: 'teable:record:remove', name: '删除记录' },
  viewEdit: { code: 'teable:view:edit', name: '管理视图' },
  shareEdit: { code: 'teable:share:edit', name: '管理分享' }
} as const;
