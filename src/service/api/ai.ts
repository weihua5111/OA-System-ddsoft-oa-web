/**
 * AI 智能体平台统一接口出口。
 * 20261221-chenweihua：普通接口走统一 request（复用鉴权、错误归一化与全局提示）；
 * 流式对话走 POST + fetch 读流（EventSource 不支持自定义头与请求体）。
 */
import { request } from '@/service/request';
import { getAuthorization } from '@/service/request/shared';
import { getServiceBaseURL } from '@/utils/service';
import type {
  AiAclCheckResult,
  AiAclRule,
  AiAgent,
  AiAgentVersion,
  AiApproval,
  AiAuditLog,
  AiAutomation,
  AiChatAgent,
  AiConversation,
  AiDashboardData,
  AiDoc,
  AiEmbedToken,
  AiEvalBatch,
  AiEvalBatchResult,
  AiEvalCase,
  AiEvalCompareResult,
  AiEvalFeedbackCandidate,
  AiEvalRun,
  AiExecResult,
  AiHotQuestion,
  AiKb,
  AiMemory,
  AiMessage,
  AiModel,
  AiMyApprovals,
  AiMyUsage,
  AiPage,
  AiPrompt,
  AiPromptVersion,
  AiProvider,
  AiRetrieveHit,
  AiRun,
  AiRunDetail,
  AiSkill,
  AiStreamHandlers,
  AiTool,
  AiToolTestResult,
  AiUsage,
  AiWorkflow,
  AiWorkflowTestResult,
  AiWorkflowVersion
} from '@/types/api/ai';

interface CallOptions {
  params?: Record<string, unknown>;
  data?: unknown;
}

async function call<T>(method: 'get' | 'post' | 'put' | 'delete', url: string, options: CallOptions = {}): Promise<T> {
  const res = await request<T>({ url, method, params: options.params, data: options.data });
  if (res.error) {
    throw new Error(res.error.message || '请求失败');
  }
  return res.data as T;
}

const get = <T>(url: string, params?: Record<string, unknown>) => call<T>('get', url, { params });
const post = <T>(url: string, data?: unknown) => call<T>('post', url, { data });
const put = <T>(url: string, data?: unknown) => call<T>('put', url, { data });
const del = <T>(url: string) => call<T>('delete', url);

// ==================== 模型服务 ====================
export interface AiProtocolOption {
  type: string;
  label: string;
  baseUrlHint: string;
}
export const fetchProtocols = () => get<AiProtocolOption[]>('/workai/admin/model/protocols');
export const fetchProviders = () => get<AiProvider[]>('/workai/admin/model/providers');
export const createProvider = (data: Record<string, unknown>) =>
  post<AiProvider>('/workai/admin/model/providers', data);
export const updateProvider = (id: string, data: Record<string, unknown>) =>
  put<AiProvider>(`/workai/admin/model/providers/${id}`, data);
export const deleteProvider = (id: string) => del(`/workai/admin/model/providers/${id}`);
export const testProvider = (id: string, data: Record<string, unknown> = {}) =>
  post<{ ok: boolean; reply: string; durationMs: number }>(`/workai/admin/model/providers/${id}/test`, data);
export const fetchModels = (params?: { providerId?: string; modelType?: string }) =>
  get<AiModel[]>('/workai/admin/model/models', params);
export const createModel = (data: Record<string, unknown>) => post<AiModel>('/workai/admin/model/models', data);
export const updateModel = (id: string, data: Record<string, unknown>) =>
  put<AiModel>(`/workai/admin/model/models/${id}`, data);
export const deleteModel = (id: string) => del(`/workai/admin/model/models/${id}`);
export const testModel = (id: string) =>
  post<{ ok: boolean; reply: string; durationMs: number }>(`/workai/admin/model/models/${id}/test`);
export const streamPlayground = (body: Record<string, unknown>, handlers: AiStreamHandlers, signal: AbortSignal) =>
  streamAi({ path: '/workai/admin/model/playground', body, handlers, signal });

// ==================== 智能体 ====================
export const fetchAgents = (keyword?: string) =>
  get<AiAgent[]>('/workai/admin/agent', keyword ? { keyword } : undefined);
export const fetchAgent = (id: string) => get<AiAgent>(`/workai/admin/agent/${id}`);
export const createAgent = (data: Record<string, unknown>) => post<AiAgent>('/workai/admin/agent', data);
export const updateAgent = (id: string, data: Record<string, unknown>) =>
  put<AiAgent>(`/workai/admin/agent/${id}`, data);
export const deleteAgent = (id: string) => del(`/workai/admin/agent/${id}`);
export const publishAgent = (id: string, note = '') =>
  post<AiAgentVersion>(`/workai/admin/agent/${id}/publish`, { note });
export const offlineAgent = (id: string) => post<AiAgent>(`/workai/admin/agent/${id}/offline`);
export const rollbackAgent = (id: string, versionId: string) =>
  post<AiAgent>(`/workai/admin/agent/${id}/rollback`, { versionId });
export const debugAgentStream = (
  id: string,
  body: Record<string, unknown>,
  options: { handlers: AiStreamHandlers; signal: AbortSignal }
) =>
  streamAi({
    path: `/workai/admin/agent/${id}/debug`,
    body,
    handlers: options.handlers,
    signal: options.signal
  });

// ==================== 能力与权限 ====================
export const fetchCapabilities = () => get<AiTool[]>('/workai/admin/capability');
export const updateCapability = (data: Record<string, unknown>) =>
  put<Record<string, unknown>>('/workai/admin/capability', data);
export const testCapability = (data: Record<string, unknown>) =>
  post<AiToolTestResult>('/workai/admin/capability/test', data);
export const fetchAclRules = () => get<AiAclRule[]>('/workai/admin/acl');
export const fetchAclSubjects = (type: string) =>
  get<{ id: string | number; label: string }[]>('/workai/admin/acl/subjects', { type });
export const createAclRule = (data: Record<string, unknown>) => post<AiAclRule>('/workai/admin/acl', data);
export const updateAclRule = (id: string, data: Record<string, unknown>) =>
  put<AiAclRule>(`/workai/admin/acl/${id}`, data);
export const deleteAclRule = (id: string) => del(`/workai/admin/acl/${id}`);
export const checkAclAccess = (data: Record<string, unknown>) =>
  post<AiAclCheckResult>('/workai/admin/acl/check', data);

// ==================== 审批与运营 ====================
export const fetchApprovals = (params: Record<string, unknown>) =>
  get<AiPage<AiApproval>>('/workai/admin/approvals', params);
export const approveApproval = (id: string) => post<AiApproval>(`/workai/admin/approvals/${id}/approve`);
export const rejectApproval = (id: string, reason: string) =>
  post<AiApproval>(`/workai/admin/approvals/${id}/reject`, { reason });
export const cancelApproval = (id: string) => post<AiApproval>(`/workai/admin/approvals/${id}/cancel`);
export const fetchRuns = (params: Record<string, unknown>) => get<AiPage<AiRun>>('/workai/admin/runs', params);
export const fetchRunDetail = (id: string) => get<AiRunDetail>(`/workai/admin/runs/${id}`);
export const fetchAudits = (params: Record<string, unknown>) => get<AiPage<AiAuditLog>>('/workai/admin/audits', params);
export const fetchDashboard = () => get<AiDashboardData>('/workai/admin/dashboard');
export const fetchUsage = (params?: { from?: string; to?: string }) => get<AiUsage>('/workai/admin/usage', params);
export const fetchHotPaths = (params?: { days?: number; limit?: number }) =>
  get<AiHotQuestion[]>('/workai/admin/hotpaths', params);

// ==================== 知识库 ====================
export const fetchKbs = () => get<AiKb[]>('/workai/admin/knowledge/kbs');
export const createKb = (data: Record<string, unknown>) => post<AiKb>('/workai/admin/knowledge/kbs', data);
export const updateKb = (id: string, data: Record<string, unknown>) =>
  put<AiKb>(`/workai/admin/knowledge/kbs/${id}`, data);
export const deleteKb = (id: string) => del(`/workai/admin/knowledge/kbs/${id}`);
export const fetchDocs = (kbId: string) => get<AiDoc[]>(`/workai/admin/knowledge/kbs/${kbId}/docs`);
export const uploadDoc = (data: Record<string, unknown>) => post<AiDoc>('/workai/admin/knowledge/docs', data);
export const deleteDoc = (id: string) => del(`/workai/admin/knowledge/docs/${id}`);
export const retrieveTest = (data: Record<string, unknown>) =>
  post<AiRetrieveHit[]>('/workai/admin/knowledge/retrieve', data);

// ==================== 提示词 / 工作流 / 自动化 / 技能 / 评测 ====================
export const fetchPrompts = () => get<AiPrompt[]>('/workai/admin/prompt');
export const createPrompt = (data: Record<string, unknown>) => post<AiPrompt>('/workai/admin/prompt', data);
export const updatePrompt = (id: string, data: Record<string, unknown>) =>
  put<AiPrompt>(`/workai/admin/prompt/${id}`, data);
export const deletePrompt = (id: string) => del(`/workai/admin/prompt/${id}`);
export const publishPrompt = (id: string, changeNote = '') =>
  post<AiPrompt>(`/workai/admin/prompt/${id}/publish`, { changeNote });
export const fetchPromptVersions = (id: string) => get<AiPromptVersion[]>(`/workai/admin/prompt/${id}/versions`);
export const rollbackPromptVersion = (id: string, versionNo: number) =>
  post<AiPrompt>(`/workai/admin/prompt/${id}/versions/${versionNo}/rollback`);

export const fetchWorkflows = () => get<AiWorkflow[]>('/workai/admin/workflow');
export const fetchWorkflow = (id: string) => get<AiWorkflow>(`/workai/admin/workflow/${id}`);
export const createWorkflow = (data: Record<string, unknown>) => post<AiWorkflow>('/workai/admin/workflow', data);
export const updateWorkflow = (id: string, data: Record<string, unknown>) =>
  put<AiWorkflow>(`/workai/admin/workflow/${id}`, data);
export const deleteWorkflow = (id: string) => del(`/workai/admin/workflow/${id}`);
export const publishWorkflow = (id: string, note = '') =>
  post<AiWorkflowVersion>(`/workai/admin/workflow/${id}/publish`, { note });
export const fetchWorkflowVersions = (id: string) => get<AiWorkflowVersion[]>(`/workai/admin/workflow/${id}/versions`);
export const rollbackWorkflowVersion = (id: string, versionId: string) =>
  post<AiWorkflowVersion>(`/workai/admin/workflow/${id}/versions/${versionId}/rollback`);
export const testRunWorkflow = (id: string, data: Record<string, unknown>) =>
  post<AiWorkflowTestResult>(`/workai/admin/workflow/${id}/test-run`, data);
export const createWorkflowFromHot = (data: Record<string, unknown>) =>
  post<AiWorkflow>('/workai/admin/workflow/hotpaths/draft', data);
export const crystallizeWorkflowFromHot = (data: Record<string, unknown>) =>
  post<AiWorkflow>('/workai/admin/workflow/hotpaths/crystallize', data);

export const fetchAutomations = () => get<AiAutomation[]>('/workai/admin/automation');
export const createAutomation = (data: Record<string, unknown>) => post<AiAutomation>('/workai/admin/automation', data);
export const updateAutomation = (id: string, data: Record<string, unknown>) =>
  put<AiAutomation>(`/workai/admin/automation/${id}`, data);
export const deleteAutomation = (id: string) => del(`/workai/admin/automation/${id}`);
export const runAutomationNow = (id: string) => post<AiExecResult>(`/workai/admin/automation/${id}/run-now`);
export const fetchArchivedAutomations = () => get<AiAutomation[]>('/workai/admin/automation/archived');
export const archiveAutomation = (id: string, archived: boolean) =>
  post<AiAutomation>(`/workai/admin/automation/${id}/archive`, { archived });

export const fetchSkills = () => get<AiSkill[]>('/workai/admin/skill');
export const createSkill = (data: Record<string, unknown>) => post<AiSkill>('/workai/admin/skill', data);
export const updateSkill = (id: string, data: Record<string, unknown>) =>
  put<AiSkill>(`/workai/admin/skill/${id}`, data);
export const uploadSkill = (data: Record<string, unknown>) => post<AiSkill>('/workai/admin/skill/upload', data);
export const publishSkill = (id: string) => post<AiSkill>(`/workai/admin/skill/${id}/publish`);
export const submitSkill = (id: string) => post<AiSkill>(`/workai/admin/skill/${id}/submit`);
export const reviewSkill = (id: string, approved: boolean, note = '') =>
  post<AiSkill>(`/workai/admin/skill/${id}/review`, { approved, note });
export const deleteSkill = (id: string) => del(`/workai/admin/skill/${id}`);
export async function downloadSkill(id: string, fileName: string): Promise<void> {
  await downloadFile(`/workai/admin/skill/${id}/export`, {}, fileName);
}

export const fetchEvalCases = (agentId?: string) =>
  get<AiEvalCase[]>('/workai/admin/eval/cases', agentId ? { agentId } : undefined);
export const createEvalCase = (data: Record<string, unknown>) => post<AiEvalCase>('/workai/admin/eval/cases', data);
export const updateEvalCase = (id: string, data: Record<string, unknown>) =>
  put<AiEvalCase>(`/workai/admin/eval/cases/${id}`, data);
export const deleteEvalCase = (id: string) => del(`/workai/admin/eval/cases/${id}`);
export const runEvalCase = (id: string, versionId?: string) =>
  post<AiEvalRun>(`/workai/admin/eval/cases/${id}/run`, versionId ? { versionId } : {});
export const runAllEval = (agentId?: string, versionId?: string) =>
  post<AiEvalBatchResult>(
    '/workai/admin/eval/run-all',
    agentId ? { agentId, ...(versionId ? { versionId } : {}) } : {}
  );
export const fetchEvalFeedbackCandidates = (agentId?: string) =>
  get<AiEvalFeedbackCandidate[]>(
    '/workai/admin/eval/feedback-candidates',
    agentId ? { agentId } : undefined
  );
export const convertEvalFeedback = (data: Record<string, unknown>) =>
  post<AiEvalCase>('/workai/admin/eval/feedback-candidates/convert', data);

export const fetchEvalRuns = (caseId?: string) =>
  get<AiEvalRun[]>('/workai/admin/eval/runs', caseId ? { caseId } : undefined);
export const fetchEvalBatches = (agentId?: string) =>
  get<AiEvalBatch[]>('/workai/admin/eval/batches', agentId ? { agentId } : undefined);
export const compareEvalBatches = (agentId: string | undefined, batchA: string, batchB: string) =>
  get<AiEvalCompareResult>('/workai/admin/eval/compare', {
    ...(agentId ? { agentId } : {}),
    batchA,
    batchB
  });

// ==================== 员工助手 ====================
export const fetchChatAgents = () => get<AiChatAgent[]>('/workai/assistant/agents');
export const fetchConversations = () => get<AiConversation[]>('/workai/assistant/conversations');
export const createConversation = (data: Record<string, unknown>) =>
  post<AiConversation>('/workai/assistant/conversations', data);
export const updateConversation = (id: string, data: Record<string, unknown>) =>
  put<AiConversation>(`/workai/assistant/conversations/${id}`, data);
export const deleteConversation = (id: string) => del(`/workai/assistant/conversations/${id}`);
export const fetchMessages = (id: string) => get<AiMessage[]>(`/workai/assistant/conversations/${id}/messages`);
export const streamAssistantChat = (
  body: Record<string, unknown>,
  options: { handlers: AiStreamHandlers; signal: AbortSignal; embedToken?: string }
) =>
  streamAi({
    path: '/workai/assistant/chat/stream',
    body,
    handlers: options.handlers,
    signal: options.signal,
    embedToken: options.embedToken
  });
export const sendFeedback = (messageId: string, feedback: 'UP' | 'DOWN' | 'CLEAR', reason = '') =>
  post<null>(`/workai/assistant/messages/${messageId}/feedback`, { feedback, reason });

// ==================== 个人空间 ====================
export const fetchMyApprovals = (status?: string) =>
  get<AiMyApprovals>('/workai/my/approvals', status ? { status } : undefined);
export const myApprove = (id: string) => post<AiApproval>(`/workai/my/approvals/${id}/approve`);
export const myReject = (id: string, reason: string) =>
  post<AiApproval>(`/workai/my/approvals/${id}/reject`, { reason });
export const myCancel = (id: string) => post<AiApproval>(`/workai/my/approvals/${id}/cancel`);
export const fetchMyUsage = (days = 30) => get<AiMyUsage>('/workai/my/usage', { days });
export const fetchMemories = () => get<AiMemory[]>('/workai/my/memories');
export const createMemory = (data: Record<string, unknown>) => post<AiMemory>('/workai/my/memories', data);
export const toggleMemory = (id: string, enabled: boolean) => put<AiMemory>(`/workai/my/memories/${id}`, { enabled });
export const deleteMemory = (id: string) => del(`/workai/my/memories/${id}`);
export const issueEmbedToken = () => post<AiEmbedToken>('/workai/embed/token');
export const callMcp = (payload: Record<string, unknown>) => post<Record<string, unknown>>('/workai/mcp', payload);

// ==================== 审计导出 ====================
/** 导出审计 CSV：fetch 取 blob 再触发下载，保留 Authorization 头且不把大文件塞进 URL */
export async function downloadAudits(params: Record<string, unknown>): Promise<void> {
  await downloadCsv('/workai/admin/audits/export', params, `ai-audit-logs-${Date.now()}.csv`);
}

/** 导出用量统计 CSV（日期 / 模型 / 智能体 / 部门 / 用户多维度，不含对话正文与密钥） */
export async function downloadUsage(params: { from?: string; to?: string } = {}): Promise<void> {
  await downloadCsv('/workai/admin/usage/export', params, `ai-usage-${Date.now()}.csv`);
}

async function downloadCsv(path: string, params: Record<string, unknown>, filename: string): Promise<void> {
  await downloadFile(path, params, filename);
}

async function downloadFile(path: string, params: Record<string, unknown>, filename: string): Promise<void> {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== null && value !== undefined && String(value).trim() !== '') {
      query.set(key, String(value));
    }
  });
  const authorization = getAuthorization();
  const headers: Record<string, string> = {};
  if (authorization) headers.Authorization = authorization;
  const response = await fetch(`${resolveUrl(path)}?${query.toString()}`, { headers });
  if (!response.ok) {
    throw new Error(`导出失败 (${response.status})`);
  }
  const blob = await response.blob();
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}

// ==================== 流式实现 ====================
function resolveUrl(path: string): string {
  const { baseURL } = getServiceBaseURL(import.meta.env as unknown as Parameters<typeof getServiceBaseURL>[0]);
  const root = baseURL.endsWith('/') ? baseURL.slice(0, -1) : baseURL;
  return `${root}${path.startsWith('/') ? path : `/${path}`}`;
}

function parseFrame(block: string): { event: string; data: string } | null {
  let event = 'message';
  const dataLines: string[] = [];
  block.split('\n').forEach(rawLine => {
    const line = rawLine.trimEnd();
    if (line && !line.startsWith(':')) {
      if (line.startsWith('event:')) {
        event = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trim());
      }
    }
  });
  if (!dataLines.length) return null;
  return { event, data: dataLines.join('\n') };
}

export interface StreamRequest {
  path: string;
  body: Record<string, unknown>;
  handlers: AiStreamHandlers;
  signal: AbortSignal;
  embedToken?: string;
}

type Payload = Record<string, unknown>;

function handleStreamError(payload: Payload, handlers: AiStreamHandlers): 'done' {
  handlers.onError?.({
    code: String(payload.code ?? 'AI_INTERNAL_ERROR'),
    message: String(payload.message ?? '对话失败'),
    retryable: Boolean(payload.retryable)
  });
  return 'done';
}

function dispatchPayloadEvent(event: string, payload: Payload, handlers: AiStreamHandlers): 'done' | undefined {
  switch (event) {
    case 'meta':
      handlers.onMeta?.(payload as unknown as Parameters<NonNullable<AiStreamHandlers['onMeta']>>[0]);
      return undefined;
    case 'delta':
      handlers.onDelta(String(payload.text ?? ''));
      return undefined;
    case 'reasoning':
      handlers.onReasoning?.(String(payload.text ?? ''));
      return undefined;
    case 'citation':
      handlers.onCitation?.(
        (Array.isArray(payload.items) ? payload.items : []) as unknown as Parameters<
          NonNullable<AiStreamHandlers['onCitation']>
        >[0]
      );
      return undefined;
    case 'tool':
      handlers.onTool?.(payload as unknown as Parameters<NonNullable<AiStreamHandlers['onTool']>>[0]);
      return undefined;
    case 'approval':
      handlers.onApproval?.(payload as unknown as Parameters<NonNullable<AiStreamHandlers['onApproval']>>[0]);
      return undefined;
    case 'usage':
      handlers.onUsage?.(payload as unknown as Parameters<NonNullable<AiStreamHandlers['onUsage']>>[0]);
      return undefined;
    default:
      return undefined;
  }
}

function dispatchFrame(frame: { event: string; data: string }, handlers: AiStreamHandlers): 'done' | undefined {
  let payload: Record<string, unknown>;
  try {
    payload = frame.data ? (JSON.parse(frame.data) as Record<string, unknown>) : {};
  } catch {
    return undefined;
  }
  if (frame.event === 'error') return handleStreamError(payload, handlers);
  if (frame.event === 'done') {
    handlers.onDone?.(String(payload.finishReason ?? ''));
    return 'done';
  }
  return dispatchPayloadEvent(frame.event, payload, handlers);
}

/** 发起 AI 流式请求；正常结束/业务错误都通过 handlers 回调，仅连接层失败时 reject */
export async function streamAi(options: StreamRequest): Promise<void> {
  const { path, body, handlers, signal, embedToken } = options;
  const authorization = getAuthorization();
  const headers: Record<string, string> = {
    Accept: 'text/event-stream',
    'Content-Type': 'application/json',
    'Cache-Control': 'no-cache'
  };
  if (authorization) headers.Authorization = authorization;
  if (embedToken) headers['X-AI-Embed-Token'] = embedToken;

  const response = await fetch(resolveUrl(path), {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal
  });
  const contentType = response.headers.get('content-type') || '';
  if (!response.ok || !response.body || !contentType.includes('text/event-stream')) {
    let msg = `请求失败 (${response.status})`;
    try {
      const json = (await response.json()) as { msg?: string; message?: string };
      msg = json.msg || json.message || msg;
    } catch {
      // 非 JSON 错误体保持状态码文案
    }
    throw new Error(msg);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let finished = false;

  const findBoundary = () => {
    const lf = buffer.indexOf('\n\n');
    const crlf = buffer.indexOf('\r\n\r\n');
    if (lf < 0 && crlf < 0) return null;
    if (crlf >= 0 && (lf < 0 || crlf < lf)) return { index: crlf, length: 4 };
    return { index: lf, length: 2 };
  };

  const drain = () => {
    let boundary = findBoundary();
    while (boundary) {
      const block = buffer.slice(0, boundary.index);
      buffer = buffer.slice(boundary.index + boundary.length);
      const frame = parseFrame(block);
      if (frame && dispatchFrame(frame, handlers) === 'done') {
        finished = true;
        return;
      }
      boundary = findBoundary();
    }
  };

  const pump = async (): Promise<void> => {
    const { done, value } = await reader.read();
    if (done || finished) return;
    buffer += decoder.decode(value, { stream: true });
    drain();
    if (finished) return;
    await pump();
  };

  await pump();
  const tail = parseFrame(buffer);
  if (tail && !finished) dispatchFrame(tail, handlers);
  if (finished) {
    try {
      await reader.cancel();
    } catch {
      // 流已关闭
    }
  }
}


