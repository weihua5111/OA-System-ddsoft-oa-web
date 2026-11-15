/**
 * 协同任务模块权限点常量（优化清单 P0-03，遵循 docs/20261015-按钮级权限设计方案.md §3.2）
 *
 * 单一事实源：页面按钮门控只允许引用本文件常量（hasAuth(TASK_PERMS.xxx.code)），
 * 禁止字符串字面量。code 与后端 @SaCheckPermission 及 Flyway 种子
 * V20261115_02__collab_task_permissions.sql 一一对应。
 */
export const TASK_PERMS = {
  create: { code: 'task:task:add', name: '协同任务-新建' },
  update: { code: 'task:task:edit', name: '协同任务-编辑' },
  remove: { code: 'task:task:remove', name: '协同任务-删除' },
  assign: { code: 'task:task:assign', name: '协同任务-转派' },
  finish: { code: 'task:task:finish', name: '协同任务-完成' },
  favorite: { code: 'task:task:favorite', name: '协同任务-收藏' },
  accept: { code: 'task:acceptance:edit', name: '协同任务-验收审批' },
  audit: { code: 'task:audit:add', name: '协同任务-提交审计' },
  share: { code: 'task:share:add', name: '协同任务-分享' },
  comment: { code: 'task:comment:add', name: '协同任务-评论' },
  worklog: { code: 'task:worklog:add', name: '协同任务-工时填报' },
  worklogApprove: { code: 'task:worklog:approve', name: '协同任务-工时审批' },
  report: { code: 'task:report:add', name: '协同任务-汇报' },
  reportReview: { code: 'task:report:review', name: '协同任务-汇报批阅' },
  export: { code: 'task:report:export', name: '协同任务-导出' },
  riskUrge: { code: 'task:risk:urge', name: '协同任务-督办' },
  recycle: { code: 'task:recycle:edit', name: '协同任务-回收站恢复' },
  recycleRemove: { code: 'task:recycle:remove', name: '协同任务-回收站彻底删除' }
} as const;