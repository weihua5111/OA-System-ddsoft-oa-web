/**
 * 办公域按钮权限点
 *
 * 20261026-chenweihua：code 与后端 @SaCheckPermission 逐字符一致
 * （oa-service flowengine-crm-api 的 Task / Schedule / WorkReport Controller）。
 * 「完成任务」「取消任务」「取消日程」后端都标的是 edit，这里复用同一个 code，
 * 不拆出语义重复的按钮节点（拆了会让授权树多出几个看不出差别的 F 节点）。
 *
 * 考勤 / 绩效 / 提成 / 文档四个页面本轮未接后端，没有权限点可言；
 * 等接口落地时再在这里补，避免先声明一批后端不认的权限码。
 */
export const TASK_PERMS = {
  list: { code: 'crm:task:list', name: '任务查询' },
  query: { code: 'crm:task:query', name: '任务详情' },
  add: { code: 'crm:task:add', name: '任务新增' },
  edit: { code: 'crm:task:edit', name: '任务修改' },
  remove: { code: 'crm:task:remove', name: '任务删除' }
} as const;

export const SCHEDULE_PERMS = {
  list: { code: 'crm:schedule:list', name: '日程查询' },
  query: { code: 'crm:schedule:query', name: '日程详情' },
  add: { code: 'crm:schedule:add', name: '日程新增' },
  edit: { code: 'crm:schedule:edit', name: '日程修改' },
  remove: { code: 'crm:schedule:remove', name: '日程删除' }
} as const;

export const WORK_REPORT_PERMS = {
  list: { code: 'crm:work-report:list', name: '工作报告查询' },
  query: { code: 'crm:work-report:query', name: '工作报告详情' },
  add: { code: 'crm:work-report:add', name: '工作报告新增' },
  edit: { code: 'crm:work-report:edit', name: '工作报告修改' },
  remove: { code: 'crm:work-report:remove', name: '工作报告删除' }
} as const;
