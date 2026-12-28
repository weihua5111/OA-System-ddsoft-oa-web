/**
 * 20261227-W5 / v1.1 B.1：工作台最近会话与 UI 偏好。
 *
 * 边界：
 * - 最近会话仅为当前页面生命周期内的 UI 态（内存），不写 localStorage 业务数据，
 *   也不经过任何业务 demo store；刷新后由 runtime 历史/新建任务恢复。
 * - localStorage 只允许 UI 偏好白名单键：audit-view-mode、audit-ai-enabled
 *   （audit-locale / audit-nav-role 由 locales/index.ts 管理，同样属于白名单）。
 */

export interface WorkspaceSessionSummary {
  id: string;
  title: string;
  prompt: string;
  runId?: string;
  status?: string;
  role?: string;
  createdAt: string;
  updatedAt: string;
}

const VIEW_MODE_KEY = 'audit-view-mode';
const AI_ENABLED_KEY = 'audit-ai-enabled';
const MAX_SESSIONS = 12;

/** 内存会话列表（不持久化，避免在白名单之外写 localStorage） */
let memorySessions: WorkspaceSessionSummary[] = [];

/** 内存中的最近 AI 页面路由（仅本次会话 UI 态，默认内控工作台 AI 页） */
let memoryLastTraditionalRoute = '/audit/dashboard';

function safeStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadSessions(): WorkspaceSessionSummary[] {
  return memorySessions.slice(0, MAX_SESSIONS);
}

export function saveSessions(sessions: WorkspaceSessionSummary[]): void {
  memorySessions = sessions.slice(0, MAX_SESSIONS);
}

export function upsertSession(session: WorkspaceSessionSummary): WorkspaceSessionSummary[] {
  const list = loadSessions();
  const next = [session, ...list.filter(item => item.id !== session.id)].slice(0, MAX_SESSIONS);
  saveSessions(next);
  return next;
}

export function removeSession(id: string): WorkspaceSessionSummary[] {
  const next = loadSessions().filter(item => item.id !== id);
  saveSessions(next);
  return next;
}

/* ---------- 视图模式偏好（白名单 audit-view-mode，仅 UI 态） ---------- */

export function getViewMode(): 'workspace' | 'traditional' {
  const store = safeStorage();
  return store?.getItem(VIEW_MODE_KEY) === 'traditional' ? 'traditional' : 'workspace';
}

export function setViewMode(mode: 'workspace' | 'traditional'): void {
  const store = safeStorage();
  try {
    store?.setItem(VIEW_MODE_KEY, mode);
  } catch {
    // 隐私模式/配额不足时仅保留内存行为，不阻断工作台
  }
}

/* ---------- 最近 AI 页面路由（内存 UI 态，不写 localStorage） ---------- */

export function getLastTraditionalRoute(): string {
  return memoryLastTraditionalRoute || '/audit/dashboard';
}

export function rememberTraditionalRoute(path: string): void {
  if (!path || !path.startsWith('/audit/') || path === '/audit/workspace') return;
  memoryLastTraditionalRoute = path;
}

/** AI 开关：localStorage audit-ai-enabled==='0' 或 URL ?ai=0 时视为关闭（规范 §7.3/示例 C） */
export function isAiDisabled(search?: string): boolean {
  const store = safeStorage();
  if (store?.getItem(AI_ENABLED_KEY) === '0') return true;
  try {
    const query = search ?? window.location.search;
    return new URLSearchParams(query).get('ai') === '0';
  } catch {
    return false;
  }
}
