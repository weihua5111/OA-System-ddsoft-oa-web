/**
 * 文件库（OSS 文件管理）页按钮权限点。
 * 约定见 docs/20261015-按钮权限开发规范.md：code 必须与 sys_menu 中 F 类型按钮节点的 perms 一致。
 *
 * 注意：本页沿用后端已有的 `system:oss:*` 权限码（oss 表示对象存储），未按页面名改名，
 * 避免与后端接口上的 @SaCheckPermission 脱节。规范只约束「新页面」，存量沿用不算违规。
 */
export const FILE_LIBRARY_PERMS = {
  query: { code: 'system:oss:query', name: '文件查询' },
  upload: { code: 'system:oss:upload', name: '上传文件' },
  edit: { code: 'system:oss:edit', name: '修改文件' },
  delete: { code: 'system:oss:delete', name: '删除文件' },
  download: { code: 'system:oss:download', name: '下载文件' }
} as const;

export type FileLibraryPermKey = keyof typeof FILE_LIBRARY_PERMS;
