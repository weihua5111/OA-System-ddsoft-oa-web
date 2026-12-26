/**
 * 知识 RAG 运营页权限点。
 * 20261225：与后端 KnowledgeRagController 的 @SaCheckPermission 保持一致。
 */
export const KNOWLEDGE_OPS_PERMS = {
  read: { code: 'system:config:list', name: '系统配置查询' },
  edit: { code: 'system:config:edit', name: '系统配置修改' }
} as const;
