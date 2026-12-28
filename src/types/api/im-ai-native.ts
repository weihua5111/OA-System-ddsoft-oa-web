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

/** 20261227-chenweihua：AI 工作台（ImAiWorkspaceController）契约类型 */

/** 已落库待办 */
export interface ImAiTodoRecord {
  id: number;
  sessionId: string;
  sessionType: string;
  sessionName?: string | null;
  content: string;
  /** PENDING 待处理 / SCHEDULED 已转日程 / DONE 已完成 */
  status: 'PENDING' | 'SCHEDULED' | 'DONE' | string;
  calendarEventId?: string | null;
  scheduleStartTime?: string | null;
  scheduleEndTime?: string | null;
  createdAt?: string | null;
}

export interface ImAiTodoPersistResult {
  success: boolean;
  duplicate?: boolean;
  todo: ImAiTodoRecord;
}

export interface ImAiTodoListResult {
  success: boolean;
  items: ImAiTodoRecord[];
  count: number;
}

export interface ImAiTodoSaveResult {
  success: boolean;
  duplicate?: boolean;
  todo: ImAiTodoRecord;
}

export interface ImAiTodoRemoveResult {
  success: boolean;
  deleted: number;
}

/** 未读与我未回复会话 */
export interface ImAiUnreadSession {
  sessionId: string;
  id?: string | number | null;
  name: string;
  type: 'friend' | 'group' | string;
  unread: number;
  mentionUnread: number;
  waitingReply: boolean;
  lastMessage: string;
  lastFromName?: string | null;
  lastChatTime?: string | null;
  notDisturb?: boolean;
  /** 命中的托管规则关键词 */
  matchedRules?: string[];
  ruleReminder?: string;
}

export interface ImAiUnreadTotals {
  scanned?: number;
  unreadSessions?: number;
  totalUnread?: number;
  totalMention?: number;
  waitingReply?: number;
  activeSessions?: number;
  ruleMatched?: number;
}

export interface ImAiUnreadAggregateResult {
  success: boolean;
  sessions: ImAiUnreadSession[];
  totals: ImAiUnreadTotals;
  generatedAt?: string;
}

/** 未读/定时摘要 */
export interface ImAiDigestResult extends ImAiUnreadAggregateResult {
  digestText: string;
  modelUsed: boolean;
  degraded: boolean;
  model?: Record<string, unknown>;
}

export interface ImAiDigestSub {
  success?: boolean;
  enabled: boolean;
  runHour: number;
  lastRunDate?: string | null;
}

export interface ImAiDigestRecord {
  id: number;
  digestDate?: string | null;
  content: string;
  createdAt?: string | null;
}

export interface ImAiDigestHistoryResult {
  success: boolean;
  items: ImAiDigestRecord[];
}

export interface ImAiDigestCheckResult {
  success: boolean;
  due: boolean;
  digest?: ImAiDigestRecord;
  modelUsed?: boolean;
}

/** FAQ 与推荐回复 */
export interface ImAiFaqRecord {
  id: number;
  question: string;
  answer: string;
  keywords?: string | null;
  category?: string | null;
  enabled: boolean;
  hitCount: number;
  updatedAt?: string | null;
}

export interface ImAiFaqListResult {
  success: boolean;
  items: ImAiFaqRecord[];
  count: number;
}

export interface ImAiFaqSaveInput {
  id?: number | null;
  question: string;
  answer: string;
  keywords?: string;
  category?: string;
  enabled?: boolean;
}

export interface ImAiFaqAiDraftResult {
  success: boolean;
  answer: string;
  modelLive: boolean;
  degraded: boolean;
  model?: Record<string, unknown>;
  message?: string;
  /** 异步生成中（后端有界等待超时）：稍后按 retryAfterMs 重试即可获取结果 */
  pending?: boolean;
  retryAfterMs?: number;
}

export interface ImAiRecommendItem {
  type: 'FAQ' | 'KNOWLEDGE' | string;
  id?: number | null;
  title: string;
  answer: string;
  score: number;
  keywords?: string | null;
}

export interface ImAiRecommendResult {
  success: boolean;
  query: string;
  items: ImAiRecommendItem[];
  faqCandidates: number;
  knowledgeCandidates: number;
  generatedAt?: string;
  message?: string;
}

/** 托管规则引擎 */
export interface ImAiTakeoverRule {
  id: number;
  keyword: string;
  action: string;
  enabled: boolean;
}

export interface ImAiTakeoverRuleListResult {
  success: boolean;
  items: ImAiTakeoverRule[];
}

/** AI 审计 */
export interface ImAiAuditItem {
  id: number;
  action: string;
  sessionId?: string | null;
  sessionType?: string | null;
  blocked: boolean;
  durationMs?: number | null;
  detail?: string | null;
  createdAt?: string | null;
}

export interface ImAiAuditListResult {
  success: boolean;
  items: ImAiAuditItem[];
}
