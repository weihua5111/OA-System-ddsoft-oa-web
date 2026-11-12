/**
 * 个人设置页权限点
 *
 * 20261113-chenweihua：code 与后端 SystemConfigController 的 @SaCheckPermission 逐字符一致
 * （oa-web 安全审计 M6：预览源配置门禁两端口径对齐）。
 */
export const PERSONAL_SETTING_PERMS = {
  systemConfigEdit: { code: 'system:config:edit', name: '系统配置修改' }
} as const;
