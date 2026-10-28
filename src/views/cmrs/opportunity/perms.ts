/**
 * 商机域按钮权限点
 *
 * 20261026-chenweihua：code 必须与 sys_menu 中 F 类型按钮节点的 perms 逐字符一致
 * （见 docs/20261015-按钮权限开发规范.md §3 与 V20261026_02__crm_permissions.sql）。
 * 页面里禁止出现权限码字面量（ESLint 会拦），统一从这里引用常量。
 *
 * 「添加协作」「添加产品报价」复用 edit：它们都落回商机本身（team / products 两个 jsonb 列），
 * 后端也只认 edit 这一个修改入口；拆成两个 code 会让授权树上出现两个语义相同的按钮节点。
 */
export const OPPORTUNITY_PERMS = {
  list: { code: 'crm:opportunity:list', name: '商机查询' },
  query: { code: 'crm:opportunity:query', name: '商机详情' },
  add: { code: 'crm:opportunity:add', name: '商机新增' },
  edit: { code: 'crm:opportunity:edit', name: '商机修改' },
  remove: { code: 'crm:opportunity:remove', name: '商机删除' },
  transfer: { code: 'crm:opportunity:transfer', name: '商机转移' },
  convert: { code: 'crm:opportunity:convert', name: '商机转换' },
  followupAdd: { code: 'crm:followup:add', name: '跟进新增' },
  taskAdd: { code: 'crm:task:add', name: '任务新增' },
  expenseAdd: { code: 'crm:expense:add', name: '费用新增' }
} as const;
