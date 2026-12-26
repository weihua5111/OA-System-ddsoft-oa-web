/**
 * IM AI 原生投影接口出口。
 * 20261226-chenweihua：契约来自后端 ImAiNativeGovernanceController（/im/ai-native/*），
 * 复用项目统一 request 封装，不另建 axios 实例；所有能力均经 Action Mesh 同端口委派。
 */
import { request } from '@/service/request';
import type {
  ImAiAgentInput,
  ImAiAgentRunResult,
  ImAiContextResult,
  ImAiConversationQuery,
  ImAiDraftInput,
  ImAiDraftResult,
  ImAiGovernanceResult,
  ImAiSensitiveResult,
  ImAiShadowCompareInput,
  ImAiShadowCompareResult,
  ImAiSummaryResult,
  ImAiTodoResult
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
