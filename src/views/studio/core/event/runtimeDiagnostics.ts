/**
 * 运行时结构化诊断日志与轻量指标（STUDIO-FE-08）。
 *
 * 意图：事件动作 / 取数 / 表达式 / 错误的排障可观测；默认关闭详细日志，
 * 开启后写定长环形缓冲，并持续记录轻量动作指标（次数 / 失败 / 耗时）。
 * 约束：
 *   1. 绝不记录 token / 密钥 / 口令 / confirmCode 等敏感原文，统一脱敏截断。
 *   2. 关闭状态零分配：除固定计数外不产生新对象；指标表按动作类型固定增长。
 *   3. 纯内存状态，不依赖 DOM / 网络 / store。
 */

export type RuntimeLogKind = 'action' | 'event' | 'data' | 'expression' | 'error' | 'notice';
export type RuntimeActionStatus = 'success' | 'pending_confirmation' | 'rejected' | 'error' | 'skipped';

export interface RuntimeLogEntry {
  seq: number;
  at: number;
  kind: RuntimeLogKind;
  name: string;
  status?: RuntimeActionStatus | string;
  durationMs?: number;
  detail?: string;
  nodeId?: string;
}

export interface ActionRuntimeMetric {
  attempts: number;
  success: number;
  pending: number;
  rejected: number;
  error: number;
  skipped: number;
  totalMs: number;
  maxMs: number;
  lastMs: number;
}

export interface RuntimeMetricsSnapshot {
  actionTypes: Record<string, ActionRuntimeMetric>;
  totalActions: number;
  totalErrors: number;
  logsRecorded: number;
}

const LOG_CAP = 300;
const MAX_DETAIL_LEN = 240;

let enabled = false;
let seqCursor = 0;
let logsRecorded = 0;
let totalActions = 0;
let totalErrors = 0;
const buffer: RuntimeLogEntry[] = [];
const metrics = new Map<string, ActionRuntimeMetric>();
const listeners = new Set<() => void>();

/**
 * 文本脱敏：折叠空白、命中凭据模式的值替换为 [REDACTED]、限长截断。
 * 用于日志 detail、错误文案与边界展示，不返回原始敏感片段。
 */
export function redactSensitiveText(input: string, maxLen = MAX_DETAIL_LEN): string {
  if (typeof input !== 'string') return '';
  let text = input.replace(/\s+/g, ' ').trim();
  if (!text) return '';
  // Bearer / Basic 等 Authorization 头
  text = text.replace(/\b(bearer|basic)\s+[A-Za-z0-9._~+/=-]+/gi, '$1 [REDACTED]');
  // key=value / key: value 形式的凭据字段
  text = text.replace(
    /((?:access[_-]?token|refresh[_-]?token|id[_-]?token|token|password|passwd|pwd|secret|client[_-]?secret|api[_-]?key|apikey|authorization|cookie|set-cookie|confirm[_-]?code|confirmCode|x-confirm-code)\s*["']?\s*[:=]\s*["']?)([^\s,;&}"']+)/gi,
    '$1[REDACTED]'
  );
  // URL 查询串里的 token / secret 等
  text = text.replace(/([?&](?:token|access_token|secret|password|api_key|confirmCode)=)[^&\s#]+/gi, '$1[REDACTED]');
  if (text.length > maxLen) return `${text.slice(0, maxLen)}…`;
  return text;
}

const SENSITIVE_KEY_RE =
  /^(?:access[_-]?token|refresh[_-]?token|token|password|passwd|pwd|secret|client[_-]?secret|api[_-]?key|apikey|authorization|cookie|set-cookie|confirm[_-]?code|confirmCode|private[_-]?key|credential|credentials)$/i;

/** 脱敏任意值用于日志：仅保留有限深度的标量/自有键，敏感键整值替换。 */
export function sanitizeForLog(value: unknown, depth = 0): unknown {
  if (value == null) return value;
  if (typeof value === 'string') return redactSensitiveText(value);
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (depth >= 3) return '[MaxDepth]';
  if (Array.isArray(value)) {
    return value.slice(0, 20).map(item => sanitizeForLog(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    const keys = Object.keys(value as object).slice(0, 20);
    for (const key of keys) {
      if (key.startsWith('__')) continue;
      if (SENSITIVE_KEY_RE.test(key)) {
        out[key] = '[REDACTED]';
        continue;
      }
      try {
        out[key] = sanitizeForLog((value as Record<string, unknown>)[key], depth + 1);
      } catch {
        out[key] = '[Unreadable]';
      }
    }
    return out;
  }
  return '[Unsupported]';
}

export function setRuntimeDiagnosticsEnabled(on: boolean): void {
  enabled = Boolean(on);
  notify();
}

export function isRuntimeDiagnosticsEnabled(): boolean {
  return enabled;
}

function notify(): void {
  for (const fn of listeners) fn();
}

/** 追加一条诊断日志（仅开启时写入）。返回序号，关闭时返回 0。 */
export function recordRuntimeLog(entry: Omit<RuntimeLogEntry, 'seq' | 'at'>): number {
  if (!enabled) return 0;
  seqCursor += 1;
  logsRecorded += 1;
  const clean: RuntimeLogEntry = {
    seq: seqCursor,
    at: Date.now(),
    kind: entry.kind,
    name: redactSensitiveText(entry.name, 80),
    ...(entry.status !== undefined ? { status: entry.status } : {}),
    ...(entry.durationMs !== undefined && Number.isFinite(entry.durationMs)
      ? { durationMs: Math.round(entry.durationMs * 1000) / 1000 }
      : {}),
    ...(entry.detail !== undefined ? { detail: redactSensitiveText(entry.detail) } : {}),
    ...(entry.nodeId !== undefined ? { nodeId: redactSensitiveText(entry.nodeId, 64) } : {})
  };
  buffer.push(clean);
  if (buffer.length > LOG_CAP) buffer.shift();
  notify();
  return seqCursor;
}

function metricOf(type: string): ActionRuntimeMetric {
  let m = metrics.get(type);
  if (!m) {
    m = { attempts: 0, success: 0, pending: 0, rejected: 0, error: 0, skipped: 0, totalMs: 0, maxMs: 0, lastMs: 0 };
    metrics.set(type, m);
  }
  return m;
}

/**
 * 记录一次动作执行。失败/待确认等非成功状态同时累计 totalErrors，便于排障面板一眼看到异常量。
 * 关闭诊断日志时仍然只更新数字，不写缓冲。
 */
export function recordRuntimeAction(input: {
  type: string;
  status: RuntimeActionStatus;
  durationMs?: number;
  detail?: string;
  nodeId?: string;
}): void {
  const m = metricOf(input.type);
  m.attempts += 1;
  if (input.status === 'success') m.success += 1;
  else if (input.status === 'pending_confirmation') m.pending += 1;
  else if (input.status === 'rejected') m.rejected += 1;
  else if (input.status === 'skipped') m.skipped += 1;
  else m.error += 1;
  const ms = input.durationMs && Number.isFinite(input.durationMs) ? input.durationMs : 0;
  m.totalMs += ms;
  m.lastMs = ms;
  if (ms > m.maxMs) m.maxMs = ms;
  totalActions += 1;
  if (input.status !== 'success' && input.status !== 'skipped') totalErrors += 1;
  if (!enabled) return;
  recordRuntimeLog({
    kind: 'action',
    name: input.type,
    status: input.status,
    durationMs: ms,
    detail: input.detail,
    nodeId: input.nodeId
  });
}

/** 记录运行时错误（已脱敏），用于错误边界与异步动作失败追踪。 */
export function recordRuntimeError(name: string, detail: string, context?: string): void {
  totalErrors += 1;
  if (!enabled) return;
  recordRuntimeLog({
    kind: 'error',
    name,
    status: 'error',
    detail: context ? `${context}: ${detail}` : detail
  });
}

/** 记录数据源取数诊断（动作指标外单独一条 data 日志）。 */
export function recordRuntimeData(input: {
  sourceId: string;
  status: RuntimeActionStatus;
  durationMs?: number;
  detail?: string;
}): void {
  if (!enabled) return;
  recordRuntimeLog({
    kind: 'data',
    name: input.sourceId,
    status: input.status,
    durationMs: input.durationMs,
    detail: input.detail
  });
}

export function listRuntimeLogs(): readonly RuntimeLogEntry[] {
  return buffer;
}

export function runtimeMetricsSnapshot(): RuntimeMetricsSnapshot {
  const actionTypes: Record<string, ActionRuntimeMetric> = {};
  for (const [key, value] of metrics) actionTypes[key] = { ...value };
  return { actionTypes, totalActions, totalErrors, logsRecorded };
}

export function clearRuntimeLogs(): void {
  buffer.length = 0;
  notify();
}

export function subscribeRuntimeDiagnostics(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/** 单测复位：清空日志、指标、开关与订阅。 */
export function resetRuntimeDiagnosticsForTest(): void {
  enabled = false;
  seqCursor = 0;
  logsRecorded = 0;
  totalActions = 0;
  totalErrors = 0;
  buffer.length = 0;
  metrics.clear();
  listeners.clear();
}

export { LOG_CAP, MAX_DETAIL_LEN };
