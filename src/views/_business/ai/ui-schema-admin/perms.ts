/**
 * UI Schema 管理页权限点。
 * 20261225：与后端 UiSchemaController 的 @SaCheckPermission 保持一致（读 list / 写 edit）。
 */
export const UI_SCHEMA_ADMIN_PERMS = {
  read: { code: 'system:config:list', name: '系统配置查询' },
  edit: { code: 'system:config:edit', name: '系统配置修改' }
} as const;
