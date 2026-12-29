/**
 * AI 智能体平台接口类型。20261221-chenweihua：与 workai 模块返回结构一一对应，
 * 所有 Long 主键在接口层已转字符串，前端不得再做数值运算。
 */
export interface AiProvider {
  id: string;
  code: string;
  name: string;
  type: string;
  baseUrl: string;
  apiKeyMasked: string;
  hasKey: boolean;
  timeoutSeconds: number;
  maxOutputTokens: number;
  status: string;
  sort: number;
  remark: string;
}

export interface AiModel {
  id: string;
  providerId: string;
  providerCode: string | null;
  modelKey: string;
  displayName: string;
  modelType: string;
  contextLength: number | null;
  maxOutput: number;
  inputPrice: number;
  outputPrice: number;
  isDefault: string;
  status: string;
  sort: number;
  remark: string;
}

export interface AiAgentVersion {
  id: string;
  agentId: string;
  versionNo: number;
  publishNote: string;
  createTime: string;
}

export interface AiAgent {
  id: string;
  code: string;
  name: string;
  avatar: string;
  description: string;
  category: string;
  welcome: string;
  suggestions: string[];
  systemPrompt: string;
  modelId: string | null;
  temperature: number;
  maxTokens: number;
  toolCodes: string[];
  knowledgeIds: string[];
  workflowId: string | null;
  skillIds: string[];
  scopeType: string;
  scopeIds: string[];
  outputSafety: boolean;
  status: string;
  publishedVersionId: string | null;
  publishedVersion: number;
  sort: number;
  versionCount?: number;
  versions?: AiAgentVersion[];
}

export interface AiTool {
  code: string;
  name: string;
  description: string;
  category: string;
  sideEffect: string;
  schema: string;
  enabled: boolean;
  approvalMode: string;
  requiresApproval: boolean;
  agentCount: number;
  aclAllowCount?: number;
  aclDenyCount?: number;
}

export interface AiToolTestResult {
  status: string;
  success: boolean;
  text: string;
  result: unknown;
  durationMs: number;
}

export interface AiAclRule {
  id: string;
  subjectType: string;
  subjectId: string;
  toolCode: string;
  effect: string;
  remark: string;
}

export interface AiAclCheckResult {
  allowed: boolean;
  effect: string;
  reason: string;
  subjectType: string;
  subjectId: string;
  toolCode: string;
}

export interface AiApproval {
  id: string;
  runId: string | null;
  conversationId: string | null;
  messageId: string | null;
  userId: string | null;
  deptId: string | null;
  agentId: string | null;
  toolCode: string;
  toolName: string;
  paramsJson: string;
  params: Record<string, unknown>;
  summary: string;
  status: string;
  approverId: string | null;
  approveTime: string | null;
  rejectReason: string | null;
  resultText: string | null;
  errorMessage: string | null;
  expireTime: string;
  hasWorkflowResume: boolean;
  createTime: string;
}

export interface AiRun {
  id: string;
  conversationId: string | null;
  messageId: string | null;
  agentId: string | null;
  workflowId: string | null;
  automationId: string | null;
  userId: string | null;
  triggerType: string;
  modelName: string | null;
  status: string;
  errorMessage: string | null;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  cost: number;
  durationMs: number;
  inputText: string | null;
  outputText: string | null;
  createTime: string;
  finishedTime: string | null;
}

export interface AiRunStep {
  id: string | null;
  seq: number;
  stepType: string;
  name: string;
  status: string;
  inputText: string | null;
  outputText: string | null;
  durationMs: number;
  errorMessage: string | null;
  createTime: string;
}

export interface AiRunDetail {
  run: AiRun;
  steps: AiRunStep[];
}

export interface AiAuditLog {
  id: string;
  userId: string | null;
  agentId: string | null;
  runId: string | null;
  toolCode: string;
  paramsDigest: string;
  resultDigest: string;
  success: boolean;
  durationMs: number;
  ip: string | null;
  errorMessage: string | null;
  createTime: string;
}

export interface AiPage<T> {
  rows: T[];
  total: number;
  pageNum: number;
  pageSize: number;
}

export interface AiDashboardSummary {
  agentTotal: number;
  agentPublished: number;
  todayRuns: number;
  todayUsers: number;
  todayFailed: number;
  todayTokens: number;
  todayCost: number;
  todayTools: number;
  pendingApprovals: number;
  knowledgeTotal: number;
}

export interface AiTrendPoint {
  day: string;
  runs: number;
  users: number;
  tokens: number;
  cost: number;
  failed: number;
}

export interface AiDashboardData {
  summary: AiDashboardSummary;
  trend: AiTrendPoint[];
}

export interface AiUsageRow {
  name: string;
  calls: number;
  tokens: number;
  cost: number;
  failed?: number;
  userId?: string;
}

export interface AiUsageDateRow {
  date: string;
  calls: number;
  tokens: number;
  cost: number;
  failed: number;
  avgDurationMs: number;
}

export interface AiUsageFailure {
  category: string;
  calls: number;
  sampleError: string | null;
}

export interface AiUsageSummary {
  calls: number;
  failedRuns: number;
  tokens: number;
  cost: number;
  avgDurationMs: number;
  activeUsers: number;
  activeAgents: number;
}

export interface AiUsage {
  summary: AiUsageSummary;
  byModel: AiUsageRow[];
  byAgent: AiUsageRow[];
  byUser: AiUsageRow[];
  byDept: AiUsageRow[];
  byDate: AiUsageDateRow[];
  failures: AiUsageFailure[];
}

export interface AiHotQuestion {
  question: string;
  samples?: string[];
  count: number;
  avgDurationMs?: number;
  avgTokens?: number;
  successRate?: number;
  failedCount?: number;
  errorSummary?: string;
  agentId?: string | null;
  lastTokens: number | null;
  lastDurationMs: number | null;
}

export interface AiKb {
  id: string;
  name: string;
  description: string;
  embeddingModelId: string | null;
  chunkSize: number;
  chunkOverlap: number;
  topK: number;
  scopeType: string;
  scopeIds: string[];
  createTime: string;
  docCount?: number;
}

export interface AiDoc {
  id: string;
  kbId: string;
  name: string;
  sourceType: string;
  sourceRef: string;
  fileName: string;
  charCount: number;
  chunkCount: number;
  status: string;
  errorMessage: string | null;
  createTime: string;
}

export interface AiRetrieveHit {
  docId: string;
  docName: string;
  chunkId: string;
  content: string;
  score: number;
}

export interface AiPrompt {
  id: string;
  name: string;
  category: string;
  description: string;
  content: string;
  variables: string[];
  tags: string;
  currentVersion?: number;
  updateTime: string;
}

export interface AiPromptVersion {
  id: string;
  promptId: string;
  versionNo: number;
  content: string;
  variables: string[];
  tags: string;
  changeNote: string;
  createTime: string;
}

export interface AiWorkflowBranchConfig {
  id: string;
  condition?: string;
  target: string;
  isDefault?: boolean;
}

export interface AiWorkflowEdge {
  id: string;
  source: string;
  target: string;
  condition?: string;
  isDefault?: boolean;
  label?: string;
}

export interface AiWorkflowConfig {
  next?: string;
  nexts?: string[];
  branches?: AiWorkflowBranchConfig[];
  trueNext?: string;
  falseNext?: string;
  prompt?: string;
  promptId?: string;
  promptVersion?: number;
  modelId?: string;
  temperature?: number;
  maxTokens?: number;
  code?: string;
  args?: Record<string, unknown>;
  kbIds?: string[];
  query?: string;
  topK?: number;
  expr?: string;
  template?: string;
  [key: string]: unknown;
}

export interface AiWorkflowNode {
  id: string;
  type: string;
  name?: string;
  config: AiWorkflowConfig;
}

export interface AiWorkflowNote {
  id: string;
  text: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
}

export interface AiWorkflowConversationVariable {
  name: string;
  type?: string;
  reducer?: string;
  defaultValue?: unknown;
  description?: string;
}

export interface AiWorkflowGraph {
  nodes: AiWorkflowNode[];
  edges?: AiWorkflowEdge[];
  notes?: AiWorkflowNote[];
  env?: Record<string, string>;
  conversationVariables?: AiWorkflowConversationVariable[];
}

export interface AiWorkflowVersion {
  id: string;
  workflowId: string;
  versionNo: number;
  modelId: string | null;
  publishNote: string;
  createTime: string;
  nodeCount?: number;
}

export interface AiWorkflow {
  id: string;
  name: string;
  description: string;
  modelId: string | null;
  graph: AiWorkflowGraph;
  nodeCount: number;
  status: string;
  version: number;
  publishedVersionId: string | null;
  updateTime: string;
  versions?: AiWorkflowVersion[];
}

export interface AiWorkflowStep {
  seq: number;
  stepType: string;
  name: string;
  status: string;
  input: string | null;
  output: string | null;
  durationMs: number;
  error: string | null;
}

export interface AiWorkflowTestResult {
  runId: string;
  status: string;
  output: string;
  approvalId: string | null;
  promptTokens: number;
  completionTokens: number;
  error: string | null;
  nextNodeId?: string | null;
  done?: boolean;
  state?: string | null;
  steps?: AiWorkflowStep[];
}

export interface AiAutomation {
  id: string;
  name: string;
  triggerType: string;
  cronExpr: string | null;
  runAt: string | null;
  webhookKey: string | null;
  targetType: string;
  targetId: string | null;
  inputText: string;
  runAsUserId: string | null;
  enabled: boolean;
  lastRunTime: string | null;
  lastStatus: string | null;
  lastError: string | null;
  nextRunTime: string | null;
  maxRetries?: number;
  retryCount?: number;
  archived?: boolean;
  nextRetryTime?: string | null;
}

export interface AiExecResult {
  runId: string | null;
  status: string;
  output: string;
  error: string | null;
  retryCount?: number;
  nextRetryTime?: string | null;
}

export interface AiSkill {
  id: string;
  name: string;
  description: string;
  content: string;
  version: string;
  status: string;
  sourceFile: string;
  reviewNote: string;
  updateTime: string;
}

export interface AiMemory {
  id: string;
  category: string;
  content: string;
  enabled: boolean;
  source: string;
  createTime: string;
}

export interface AiEvalCase {
  id: string;
  name: string;
  agentId: string;
  inputText: string;
  expectedText: string;
  matchMode: string;
  enabled: boolean;
}

export interface AiEvalRun {
  id: string;
  caseId: string;
  agentId: string | null;
  agentVersionId?: string | null;
  batchId?: string | null;
  runId: string | null;
  answer: string | null;
  passed: boolean;
  score: number;
  durationMs: number;
  totalTokens: number;
  errorMessage: string | null;
  createTime: string;
}

export interface AiEvalBatchResult {
  batchId?: string;
  agentVersionId?: string | null;
  total: number;
  passed: number;
  results: AiEvalRun[];
  comparison?: AiEvalCompareResult;
}

export interface AiEvalFeedbackCandidate {
  messageId: string;
  conversationId: string | null;
  agentId: string | null;
  question: string | null;
  answer: string | null;
  reason: string | null;
  createTime: string;
  convertible: boolean;
  converted: boolean;
}

export interface AiEvalBatch {
  batchId: string;
  agentVersionId: string | null;
  total: number;
  passed: number;
  passRate: number;
  avgDurationMs: number;
  totalTokens: number;
  createTime: string | null;
}

export interface AiEvalCompareRow {
  caseId: string;
  caseName: string;
  passedA: boolean;
  passedB: boolean;
  durationA: number;
  durationB: number;
  tokensA: number;
  tokensB: number;
  changed: boolean;
}

export interface AiEvalCompareResult {
  batchA: AiEvalBatch;
  batchB: AiEvalBatch;
  passRateDelta: number;
  avgDurationDelta: number;
  totalTokensDelta: number;
  rows: AiEvalCompareRow[];
}

export interface AiChatAgent {
  id: string;
  code: string;
  name: string;
  avatar: string;
  description: string;
  category: string;
  welcome: string;
  suggestions: string[];
  /** 页面助手关联能力与工具编码；接口返回时在侧栏展示，不返回时不影响对话 */
  toolCodes?: string[];
  /** 绑定的工作流编排 ID 与名称：绑定后对话直接执行工作流，侧栏展示绑定关系 */
  workflowId?: string | null;
  workflowName?: string | null;
  /** 绑定当前智能体的自动化任务摘要列表，侧栏展示绑定关系 */
  automations?: { id: string; name: string }[];
  publishedVersion: number;
  mode: string;
}

export interface AiConversation {
  id: string;
  userId: string;
  agentId: string | null;
  agentVersionId: string | null;
  title: string;
  pinned: boolean;
  lastMessageTime: string;
  createTime: string;
}

export interface AiToolEvent {
  phase: string;
  code: string;
  name: string;
  status?: string;
  summary?: string;
  durationMs?: number;
  text?: string;
}

export interface AiApprovalCard {
  id: string;
  toolCode: string;
  toolName: string;
  summary: string;
  status: string;
  /** 审批执行后的回执字段（后端 AiApprovalAppService.view 返回） */
  resultText?: string | null;
  errorMessage?: string | null;
  rejectReason?: string | null;
}

export interface AiCitation {
  docId: string;
  docName: string;
  chunkId: string;
  content: string;
  score: number;
}

export interface AiMessage {
  id: string;
  conversationId: string;
  role: string;
  content: string;
  reasoning: string | null;
  toolCalls: AiToolEvent[];
  citations?: AiCitation[];
  approvalId: string | null;
  runId: string | null;
  promptTokens: number;
  completionTokens: number;
  feedback: string | null;
  feedbackReason: string | null;
  createTime: string;
}

export interface AiMyApprovals {
  rows: AiApproval[];
  pendingCount: number;
}

export interface AiMyUsage {
  days: number;
  totalRuns: number;
  totalTokens: number;
  failedRuns: number;
  pendingApprovals: number;
  latestRunId: string | null;
  recent: AiRun[];
}

export interface AiEmbedToken {
  token: string;
  expiresIn: number;
  expiresAt: number;
}

export interface AiStreamMeta {
  conversationId?: string;
  messageId?: string;
  runId?: string;
}

export interface AiStreamUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  known: boolean;
}

export interface AiStreamError {
  code: string;
  message: string;
  retryable: boolean;
}

export interface AiStreamHandlers {
  onMeta?: (meta: AiStreamMeta) => void;
  onDelta: (text: string) => void;
  onReasoning?: (text: string) => void;
  onTool?: (event: AiToolEvent) => void;
  onCitation?: (items: AiCitation[]) => void;
  onApproval?: (approval: AiApprovalCard) => void;
  onUsage?: (usage: AiStreamUsage) => void;
  onError?: (error: AiStreamError) => void;
  onDone?: (finishReason: string) => void;
}

