/**
 * 20261227-W5 / v1.1 B.1：工作台最近会话与 UI 偏好。
 *
 * 边界：
 * - 最近会话在本地存储持久化（20261228-chenweihua：生成后不再自动裁剪或清理，刷新后继续保留）。
 * - localStorage 还包含 UI 偏好键：audit-view-mode、audit-ai-enabled
 *   （audit-locale / audit-nav-role 由 locales/index.ts 管理）。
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
/** 20261228-chenweihua：工作台会话记录本地存储键，避免刷新后记录丢失 */
const SESSIONS_KEY = 'audit-workspace-sessions';

/** 内存会话列表（同步本地存储，页面卸载后仍可从存储恢复） */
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
  // 20261228-chenweihua：内存为空（如首次进入/刷新）时从本地存储恢复历史会话记录
  if (!memorySessions.length) {
    const store = safeStorage();
    try {
      const raw = store?.getItem(SESSIONS_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      memorySessions = Array.isArray(parsed) ? (parsed as WorkspaceSessionSummary[]) : [];
    } catch {
      memorySessions = [];
    }
  }
  return memorySessions.slice();
}

export function saveSessions(sessions: WorkspaceSessionSummary[]): void {
  // 20261228-chenweihua：不再按条数裁剪，产生的会话记录全部保留并写入本地存储
  memorySessions = sessions.slice();
  const store = safeStorage();
  try {
    store?.setItem(SESSIONS_KEY, JSON.stringify(memorySessions));
  } catch {
    // 隐私模式/配额不足时仅保留内存态，不阻断工作台
  }
}

export function upsertSession(session: WorkspaceSessionSummary): WorkspaceSessionSummary[] {
  const list = loadSessions();
  const next = [session, ...list.filter(item => item.id !== session.id)];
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
