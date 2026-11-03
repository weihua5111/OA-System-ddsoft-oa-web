/**
 * 工单域按钮权限点
 *
 * 20261026-chenweihua：code 与后端 @SaCheckPermission 逐字符一致
 * （oa-service flowengine-crm-api 的 WorkOrderController）。
 * 「完结」「退回」「转办」三个动作后端都标的是 crm:work-order:edit，
 * 所以这里复用同一个 code，不再拆出三个语义重复的按钮节点。
 */
export const WORK_ORDER_PERMS = {
  list: { code: 'crm:work-order:list', name: '工单查询' },
  query: { code: 'crm:work-order:query', name: '工单详情' },
  add: { code: 'crm:work-order:add', name: '工单新增' },
  edit: { code: 'crm:work-order:edit', name: '工单修改' },
  remove: { code: 'crm:work-order:remove', name: '工单删除' }
} as const;
