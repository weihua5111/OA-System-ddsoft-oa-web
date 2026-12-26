/**
 * IM AI 原生投影契约类型。
 * 20261226-chenweihua：严格对齐后端 ImAiNativeGovernanceController（/im/ai-native/*）
 * 与 spec/actions/im.*.json，AI 侧只读投影或生成草稿，不直接写业务消息表。
 */

export interface ImAiConversationQuery {
  sessionId: string;
  sessionType?: 'friend' | 'group';
  limit?: number;
}

export interface ImAiContextMessage {
  msgId?: string | null;
  fromId?: string | null;
  toUserId?: string | null;
  content?: string | null;
  contentType?: string | null;
  sendTime?: string | null;
  timestamp?: string | number | null;
  isWithdrawn?: string | number | boolean | null;
}

export interface ImAiContextResult {
  success: boolean;
  sessionId: string;
  sessionType: string;
  messageCount: number;
  participants: string[];
  messages: ImAiContextMessage[];
  source: string;
  traceId?: string;
}

export interface ImAiHighlight {
  msgId?: string | null;
  fromId?: string | null;
  content?: string | null;
  sendTime?: string | null;
}

export interface ImAiSummaryResult {
  success: boolean;
  sessionId: string;
  messageCount: number;
  participantCount: number;
  firstAt?: string | null;
  lastAt?: string | null;
  highlights: ImAiHighlight[];
  metricRefs: string[];
  source: string;
  traceId?: string;
}

export interface ImAiTodoItem {
  msgId?: string | null;
  fromId?: string | null;
  text: string;
  confidence: number;
  needsConfirmation: boolean;
}

export interface ImAiTodoResult {
  success: boolean;
  rule: string;
  items: ImAiTodoItem[];
  metricRefs: string[];
  source: string;
}

export interface ImAiSensitiveResult {
  success: boolean;
  blocked: boolean;
  reasons: string[];
  rule: string;
  metricRefs?: string[];
}

export interface ImAiDraftInput {
  sessionId: string;
  content?: string;
  requestKey?: string;
}

export interface ImAiDraftResult {
  success: boolean;
  idempotent?: boolean;
  projectionId?: number | null;
  draftText?: string;
  needsReview?: boolean;
  autoSend: false;
  rule: string;
  history?: ImAiContextMessage[];
}

export interface ImAiGovernanceResult {
  success: boolean;
  enabled: boolean;
  stage: 'G0' | 'G1' | 'G2' | string;
  allowedActions: string[];
  rollbackSeconds: number;
  fallbackClassicRoute: string;
  carryContextOnHandoff: boolean;
  traceId?: string;
}

export interface ImAiShadowCompareInput {
  sessionId: string;
  content: string;
  requestKey: string;
}

export interface ImAiShadowCompareResult {
  success: boolean;
  consistent: boolean;
  diffs: string[];
  draftConsistencyRate: number;
  aiPath: string;
  classicPath: string;
  requestKey: string;
  projectionId?: number | null;
  rule: string;
  autoSend: false;
  traceId?: string;
}

export interface ImAiAgentStep {
  step: number;
  thought: string;
  tool: string;
  args?: Record<string, unknown>;
  observation?: Record<string, unknown>;
  model?: Record<string, unknown>;
}

export interface ImAiAgentInput {
  sessionId: string;
  sessionType?: 'friend' | 'group';
  userRequest: string;
  requestKey?: string;
  limit?: number;
}

export interface ImAiAgentRunResult {
  success: boolean;
  agent: string;
  sessionId: string;
  sessionType: string;
  requestKey?: string;
  summary: string;
  todos: string[] | unknown[];
  todoCandidatesNeedConfirmation: boolean;
  draftText: string;
  confidence: number;
  lowConfidence: boolean;
  needsReview: boolean;
  needsConfirmation: boolean;
  handoff: boolean;
  handoffReason?: string;
  degraded: boolean;
  fallbackUsed: boolean;
  modelLive: boolean;
  modelError?: string;
  model: Record<string, unknown>;
  trace: ImAiAgentStep[];
  toolCalls: number;
  toolsUsed: string[];
  projectionId?: number | null;
  autoSend: false;
  rule: string;
  traceId?: string;
  stage?: string;
}

export interface ImAiHandoffPayload {
  sessionId: string;
  sessionType: string;
  action: string;
  traceId?: string;
  context: Array<{ label: string; text: string }>;
}
