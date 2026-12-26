/**
 * AI 智能体平台按钮权限点。
 * 20261221-chenweihua：code 与 V20261226_02__ai_platform_menu_permissions.sql 中 F 节点 perms 逐字符一致；
 * 页面内所有权限判断必须引用本文件，禁止字面量。
 */
export const AI_PERMS = {
  // 模型服务
  providerList: { code: 'ai:provider:list', name: '厂商账号查询' },
  providerAdd: { code: 'ai:provider:add', name: '厂商账号新增' },
  providerEdit: { code: 'ai:provider:edit', name: '厂商账号编辑' },
  providerRemove: { code: 'ai:provider:remove', name: '厂商账号删除' },
  providerExecute: { code: 'ai:provider:execute', name: '厂商账号连通性测试' },
  modelList: { code: 'ai:model:list', name: '模型实例查询' },
  modelAdd: { code: 'ai:model:add', name: '模型实例新增' },
  modelEdit: { code: 'ai:model:edit', name: '模型实例编辑' },
  modelRemove: { code: 'ai:model:remove', name: '模型实例删除' },
  modelExecute: { code: 'ai:model:execute', name: '模型测试与调试' },
  // 智能体
  agentList: { code: 'ai:agent:list', name: '智能体查询' },
  agentAdd: { code: 'ai:agent:add', name: '智能体新增' },
  agentEdit: { code: 'ai:agent:edit', name: '智能体编辑' },
  agentRemove: { code: 'ai:agent:remove', name: '智能体删除' },
  agentPublish: { code: 'ai:agent:publish', name: '智能体发布与回滚' },
  agentExecute: { code: 'ai:agent:execute', name: '智能体调试' },
  // 能力与 ACL
  capabilityList: { code: 'ai:capability:list', name: '能力目录查询' },
  capabilityEdit: { code: 'ai:capability:edit', name: '能力配置修改' },
  capabilityExecute: { code: 'ai:capability:execute', name: '能力试调用' },
  aclList: { code: 'ai:acl:list', name: '调用权限查询' },
  aclAdd: { code: 'ai:acl:add', name: '调用权限新增' },
  aclEdit: { code: 'ai:acl:edit', name: '调用权限编辑' },
  aclRemove: { code: 'ai:acl:remove', name: '调用权限删除' },
  // 审批与审计
  approvalList: { code: 'ai:approval:list', name: '写操作审批查询' },
  approvalApprove: { code: 'ai:approval:approve', name: '写操作审批通过' },
  approvalReject: { code: 'ai:approval:reject', name: '写操作审批驳回' },
  runList: { code: 'ai:run:list', name: '运行记录查询' },
  auditList: { code: 'ai:audit:list', name: '审计日志查询' },
  auditExport: { code: 'ai:audit:export', name: '审计日志导出' },
  overviewList: { code: 'ai:overview:list', name: '运营概览查询' },
  registryEdit: { code: 'ai:registry:edit', name: '接入域台账维护' },
  fdeEdit: { code: 'ai:fde:edit', name: 'FDE 场景台账维护' },
  // 知识库 / 提示词
  knowledgeList: { code: 'ai:knowledge:list', name: '知识库查询' },
  knowledgeAdd: { code: 'ai:knowledge:add', name: '知识库新增' },
  knowledgeEdit: { code: 'ai:knowledge:edit', name: '知识库编辑' },
  knowledgeRemove: { code: 'ai:knowledge:remove', name: '知识库与文档删除' },
  knowledgeUpload: { code: 'ai:knowledge:upload', name: '知识文档上传' },
  knowledgeExecute: { code: 'ai:knowledge:execute', name: '知识检索测试' },
  promptList: { code: 'ai:prompt:list', name: '提示词查询' },
  promptAdd: { code: 'ai:prompt:add', name: '提示词新增' },
  promptEdit: { code: 'ai:prompt:edit', name: '提示词编辑' },
  promptRemove: { code: 'ai:prompt:remove', name: '提示词删除' },
  // 工作流 / 自动化
  workflowList: { code: 'ai:workflow:list', name: '工作流查询' },
  workflowAdd: { code: 'ai:workflow:add', name: '工作流新增' },
  workflowEdit: { code: 'ai:workflow:edit', name: '工作流编辑' },
  workflowRemove: { code: 'ai:workflow:remove', name: '工作流删除' },
  workflowPublish: { code: 'ai:workflow:publish', name: '工作流发布' },
  workflowExecute: { code: 'ai:workflow:execute', name: '工作流测试运行' },
  automationList: { code: 'ai:automation:list', name: '自动化查询' },
  automationAdd: { code: 'ai:automation:add', name: '自动化新增' },
  automationEdit: { code: 'ai:automation:edit', name: '自动化编辑' },
  automationRemove: { code: 'ai:automation:remove', name: '自动化删除' },
  automationExecute: { code: 'ai:automation:execute', name: '自动化立即执行' },
  // 技能 / 评测 / 记忆
  skillList: { code: 'ai:skill:list', name: '技能查询' },
  skillAdd: { code: 'ai:skill:add', name: '技能新增与上传' },
  skillEdit: { code: 'ai:skill:edit', name: '技能编辑' },
  skillRemove: { code: 'ai:skill:remove', name: '技能删除' },
  skillPublish: { code: 'ai:skill:publish', name: '技能发布' },
  evalList: { code: 'ai:eval:list', name: '评测查询' },
  evalAdd: { code: 'ai:eval:add', name: '评测用例新增' },
  evalEdit: { code: 'ai:eval:edit', name: '评测用例编辑' },
  evalRemove: { code: 'ai:eval:remove', name: '评测用例删除' },
  evalExecute: { code: 'ai:eval:execute', name: '评测执行' },
  memoryList: { code: 'ai:memory:list', name: '我的记忆查询' },
  memoryAdd: { code: 'ai:memory:add', name: '我的记忆新增与启停' },
  memoryRemove: { code: 'ai:memory:remove', name: '我的记忆删除' },
  personalList: { code: 'ai:personal:list', name: '个人空间访问' },
  assistantList: { code: 'ai:assistant:list', name: '智能助手访问' }
} as const;

export type AiPermKey = keyof typeof AI_PERMS;
