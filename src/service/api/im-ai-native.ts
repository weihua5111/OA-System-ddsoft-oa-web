/**
 * IM AI 原生投影接口出口。
 * 20261226-chenweihua：契约来自后端 ImAiNativeGovernanceController（/im/ai-native/*），
 * 复用项目统一 request 封装，不另建 axios 实例；所有能力均经 Action Mesh 同端口委派。
 */
import { request } from '@/service/request';
import type {
  ImAiAgentInput,
  ImAiAgentRunResult,
  ImAiAuditListResult,
  ImAiContextResult,
  ImAiConversationQuery,
  ImAiDigestCheckResult,
  ImAiDigestHistoryResult,
  ImAiDigestResult,
  ImAiDigestSub,
  ImAiDraftInput,
  ImAiDraftResult,
  ImAiFaqAiDraftResult,
  ImAiFaqListResult,
  ImAiFaqSaveInput,
  ImAiGovernanceResult,
  ImAiRecommendResult,
  ImAiSensitiveResult,
  ImAiShadowCompareInput,
  ImAiShadowCompareResult,
  ImAiSummaryResult,
  ImAiTakeoverRuleListResult,
  ImAiTodoListResult,
  ImAiTodoPersistResult,
  ImAiTodoRemoveResult,
  ImAiTodoResult,
  ImAiTodoSaveResult,
  ImAiUnreadAggregateResult
} from '@/types/api/im-ai-native';

interface CallOptions {
  params?: Record<string, unknown>;
  data?: unknown;
}

async function call<T>(method: 'get' | 'post', url: string, options: CallOptions = {}): Promise<T> {
  const res = await request<T>({ url, method, params: options.params, data: options.data });
  if (res.error) {
    throw new Error(res.error.message || '请求失败');
  }
  return res.data as T;
}

/** GET /im/ai-native/context：会话上下文（im.conversation.context，L0 QUERY） */
export function fetchImAiContext(query: ImAiConversationQuery): Promise<ImAiContextResult> {
  return call<ImAiContextResult>('get', '/im/ai-native/context', { params: { ...query } });
}

/** GET /im/ai-native/summary：会话摘要（im.conversation.summary，L0 QUERY） */
export function fetchImAiSummary(query: ImAiConversationQuery): Promise<ImAiSummaryResult> {
  return call<ImAiSummaryResult>('get', '/im/ai-native/summary', { params: { ...query } });
}

/** GET /im/ai-native/todos：待办候选（im.message.todo.extract，L0 QUERY，需人工确认） */
export function fetchImAiTodos(query: ImAiConversationQuery): Promise<ImAiTodoResult> {
  return call<ImAiTodoResult>('get', '/im/ai-native/todos', { params: { ...query } });
}

/** POST /im/ai-native/sensitive-check：敏感与脚本注入检查（im.message.sensitive.check） */
export function checkImAiSensitive(content: string): Promise<ImAiSensitiveResult> {
  return call<ImAiSensitiveResult>('post', '/im/ai-native/sensitive-check', { data: { content } });
}

/** POST /im/ai-native/draft：生成回复草稿（im.reply.draft，L1 DRAFT，绝不自动发送） */
export function createImAiDraft(data: ImAiDraftInput): Promise<ImAiDraftResult> {
  return call<ImAiDraftResult>('post', '/im/ai-native/draft', { data });
}

/** GET /im/ai-native/governance：G0～G2 开放状态与一键关闭开关（v5 9.5） */
export function fetchImAiGovernance(): Promise<ImAiGovernanceResult> {
  return call<ImAiGovernanceResult>('get', '/im/ai-native/governance');
}

/** POST /im/ai-native/shadow-compare：AI 草稿路径与传统输入路径影子对比 */
export function shadowCompareImAiDraft(data: ImAiShadowCompareInput): Promise<ImAiShadowCompareResult> {
  return call<ImAiShadowCompareResult>('post', '/im/ai-native/shadow-compare', { data });
}

/** POST /im/ai-native/agent/run：真实大模型自主规划并调用 IM Action（N-10） */
export function runImAiAgent(data: ImAiAgentInput): Promise<ImAiAgentRunResult> {
  return call<ImAiAgentRunResult>('post', '/im/ai-native/agent/run', { data });
}

/* ────────── 20261227-chenweihua：AI 工作台（待办/未读聚合/摘要/FAQ/规则/审计） ────────── */

/** POST /im/ai-native/todos/persist：待办候选人工确认后落库 */
export function persistImAiTodo(data: {
  sessionId: string;
  sessionType?: string;
  sessionName?: string;
  content: string;
}): Promise<ImAiTodoPersistResult> {
  return call<ImAiTodoPersistResult>('post', '/im/ai-native/todos/persist', { data });
}

/** GET /im/ai-native/todos/persisted：查询已落库待办 */
export function fetchPersistedImAiTodos(params?: {
  sessionId?: string;
  status?: string;
  limit?: number;
}): Promise<ImAiTodoListResult> {
  return call<ImAiTodoListResult>('get', '/im/ai-native/todos/persisted', { params: { ...params } });
}

/** POST /im/ai-native/todos/complete：待办标记完成 */
export function completeImAiTodo(id: number): Promise<ImAiTodoSaveResult> {
  return call<ImAiTodoSaveResult>('post', '/im/ai-native/todos/complete', { data: { id } });
}

/** POST /im/ai-native/todos/remove：删除待办 */
export function removeImAiTodo(id: number): Promise<ImAiTodoRemoveResult> {
  return call<ImAiTodoRemoveResult>('post', '/im/ai-native/todos/remove', { data: { id } });
}

/** POST /im/ai-native/todos/to-schedule：待办转日程 */
export function scheduleImAiTodo(data: {
  id: number;
  startAt?: string;
  endAt?: string;
}): Promise<ImAiTodoSaveResult> {
  return call<ImAiTodoSaveResult>('post', '/im/ai-native/todos/to-schedule', { data });
}

/** GET /im/ai-native/unread/aggregate：群聊未读 + @我 + 我未回复聚合 */
export function fetchImAiUnreadAggregate(limit?: number): Promise<ImAiUnreadAggregateResult> {
  return call<ImAiUnreadAggregateResult>('get', '/im/ai-native/unread/aggregate', { params: { limit } });
}

/** POST /im/ai-native/digest：未读/待回复摘要（模型不可用时回落规则摘要） */
export function fetchImAiDigest(useModel = true, limit = 20): Promise<ImAiDigestResult> {
  return call<ImAiDigestResult>('post', '/im/ai-native/digest', { data: { useModel, limit } });
}

/** GET /im/ai-native/digest/sub：定时摘要订阅配置 */
export function fetchImAiDigestSub(): Promise<ImAiDigestSub> {
  return call<ImAiDigestSub>('get', '/im/ai-native/digest/sub');
}

/** POST /im/ai-native/digest/sub/save：保存定时摘要配置 */
export function saveImAiDigestSub(data: { enabled: boolean; runHour: number }): Promise<ImAiDigestSub> {
  return call<ImAiDigestSub>('post', '/im/ai-native/digest/sub/save', { data });
}

/** GET /im/ai-native/digest/history：定时摘要历史 */
export function fetchImAiDigestHistory(limit = 10): Promise<ImAiDigestHistoryResult> {
  return call<ImAiDigestHistoryResult>('get', '/im/ai-native/digest/history', { params: { limit } });
}

/** POST /im/ai-native/digest/check：定时摘要到期检查（到期时生成当天摘要） */
export function checkImAiDigest(): Promise<ImAiDigestCheckResult> {
  return call<ImAiDigestCheckResult>('post', '/im/ai-native/digest/check');
}

/** GET /im/ai-native/takeover/rules：托管关键词规则 */
export function fetchImAiTakeoverRules(): Promise<ImAiTakeoverRuleListResult> {
  return call<ImAiTakeoverRuleListResult>('get', '/im/ai-native/takeover/rules');
}

/** POST /im/ai-native/takeover/rules/save：保存托管规则 */
export function saveImAiTakeoverRule(data: {
  keyword: string;
  action?: string;
  enabled?: boolean;
}): Promise<{ success: boolean; rule?: unknown }> {
  return call('post', '/im/ai-native/takeover/rules/save', { data });
}

/** POST /im/ai-native/takeover/rules/delete：删除托管规则 */
export function deleteImAiTakeoverRule(id: number): Promise<ImAiTodoRemoveResult> {
  return call<ImAiTodoRemoveResult>('post', '/im/ai-native/takeover/rules/delete', { data: { id } });
}

/** GET /im/ai-native/audit/list：AI 操作审计 */
export function fetchImAiAuditList(limit = 50): Promise<ImAiAuditListResult> {
  return call<ImAiAuditListResult>('get', '/im/ai-native/audit/list', { params: { limit } });
}

/** GET /im/ai-native/faq/list：FAQ 列表 */
export function fetchImAiFaqList(keyword?: string): Promise<ImAiFaqListResult> {
  return call<ImAiFaqListResult>('get', '/im/ai-native/faq/list', { params: { keyword } });
}

/** POST /im/ai-native/faq/save：新增/编辑 FAQ */
export function saveImAiFaq(data: ImAiFaqSaveInput): Promise<{ success: boolean; faq: unknown }> {
  return call('post', '/im/ai-native/faq/save', { data });
}

/** POST /im/ai-native/faq/delete：删除 FAQ */
export function deleteImAiFaq(id: number): Promise<ImAiTodoRemoveResult> {
  return call<ImAiTodoRemoveResult>('post', '/im/ai-native/faq/delete', { data: { id } });
}

/** POST /im/ai-native/faq/hit：FAQ 采纳计数 */
export function hitImAiFaq(id: number): Promise<{ success: boolean }> {
  return call('post', '/im/ai-native/faq/hit', { data: { id } });
}

/** POST /im/ai-native/faq/ai-draft：模型辅助起草 FAQ 答案（需人工保存） */
export function draftImAiFaqAnswer(data: {
  question: string;
  context?: string;
}): Promise<ImAiFaqAiDraftResult> {
  return call<ImAiFaqAiDraftResult>('post', '/im/ai-native/faq/ai-draft', { data });
}

/** GET /im/ai-native/recommend-reply：FAQ/知识库推荐回复 */
export function fetchImAiRecommendReply(params: {
  sessionId?: string;
  sessionType?: string;
  query?: string;
  limit?: number;
}): Promise<ImAiRecommendResult> {
  return call<ImAiRecommendResult>('get', '/im/ai-native/recommend-reply', { params: { ...params } });
}
