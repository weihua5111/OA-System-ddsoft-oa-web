/**
 * 问答管理端权限点常量（遵循 docs/20261015-按钮权限开发规范.md §3.2，禁止字符串字面量）
 *
 * 20261126-chenweihua：code 与后端 AnswerAdminController @SaCheckPermission 一一对应；
 * answer:admin:list 由路由 meta 消费（T19 接线），answer:admin:edit 门控本页全部治理按钮。
 */
export const ANSWER_ADMIN_PERMS = {
  edit: { code: 'answer:admin:edit', name: '问答管理-治理操作' }
} as const;
