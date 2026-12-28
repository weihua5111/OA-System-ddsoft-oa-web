import { reactive, ref, watch } from 'vue';
import { getCurrentUserId } from '@/views/_business/im/im/utils/user-cache';

/**
 * 20261227-chenweihua：AI 接管等级——L1 辅助 / L2 建议代办 / L3 受控托管。
 * 20261228-chenweihua：新增 L4 全代理，并将全部等级统一为「按会话绑定」：
 * 用户在哪个单聊/群聊启动接管，就只在哪个会话生效，不再对所有对话全局生效。
 */
export type ImAiTakeoverLevel = 'L1' | 'L2' | 'L3' | 'L4';

/** 20261228-chenweihua：接管绑定的会话类型（与后端 AI 接口 sessionType 口径一致） */
export type ImAiTakeoverSessionType = 'friend' | 'group';

/** 20261228-chenweihua：单个会话的接管绑定记录，等级 L1-L4 均只对该会话生效 */
export interface ImAiTakeoverSession {
  key: string;
  /** AI 接口 sessionId：单聊为对方用户 ID，群聊为群 ID */
  sessionId: string;
  sessionType: ImAiTakeoverSessionType;
  sessionName: string;
  /** 当前会话实际生效的接管等级 */
  level: ImAiTakeoverLevel;
  enabledAt: number;
  /** 启动接管时的账号，避免同浏览器切换账号后误用旧会话自动发送 */
  ownerUserId: string;
}

export interface ImAiTakeoverState {
  /** 下拉框最近选择/默认等级，仅用于未接管会话的选项展示，不代表任何会话已启动 */
  level: ImAiTakeoverLevel;
  /** 已启动接管的会话映射，key = `${sessionType}:${sessionId}` */
  sessions: Record<string, ImAiTakeoverSession>;
}

/** 20261227-chenweihua：AI 提醒/待办条目（本地持久化，仅本机可见） */
export interface ImAiReminder {
  id: string;
  sessionId: string;
  sessionName: string;
  text: string;
  createdAt: number;
}

const TAKEOVER_KEY = 'im-ai-takeover-v1';
const REMINDER_KEY = 'im-ai-reminders-v1';
const LEVELS: ImAiTakeoverLevel[] = ['L1', 'L2', 'L3', 'L4'];

/** 20261228-chenweihua：归一化会话类型，非 group 一律按好友单聊处理 */
export function normalizeAiSessionType(type: unknown): ImAiTakeoverSessionType {
  return String(type || '').toLowerCase() === 'group' ? 'group' : 'friend';
}

/** 20261228-chenweihua：接管会话唯一键（类型 + 会话目标 ID），单聊/群聊同 ID 不串 */
export function takeoverSessionKey(sessionId: string, sessionType: unknown): string {
  return `${normalizeAiSessionType(sessionType)}:${String(sessionId || '').trim()}`;
}

/** 归一化单条会话接管记录，过滤损坏/缺字段数据，避免脏数据拖垮整个接管状态 */
function normalizeSession(key: string, value: any, fallbackLevel: ImAiTakeoverLevel): ImAiTakeoverSession | null {
  if (!value || !value.sessionId) return null;
  const sid = String(value.sessionId).trim();
  if (!sid) return null;
  const level: ImAiTakeoverLevel = LEVELS.includes(value.level) ? value.level : fallbackLevel;
  return {
    key,
    sessionId: sid,
    sessionType: normalizeAiSessionType(value.sessionType),
    sessionName: String(value.sessionName || sid),
    level,
    enabledAt: Number(value.enabledAt) || Date.now(),
    ownerUserId: String(value.ownerUserId || '')
  };
}

function readTakeover(): ImAiTakeoverState {
  const fallback: ImAiTakeoverState = { level: 'L1', sessions: {} };
  try {
    const raw = window.localStorage.getItem(TAKEOVER_KEY);
    if (!raw) return fallback;
    const data = JSON.parse(raw);
    const level: ImAiTakeoverLevel = LEVELS.includes(data?.level) ? data.level : 'L1';
    const sessions: Record<string, ImAiTakeoverSession> = {};
    // 新结构：所有等级都按会话存储
    if (data?.sessions && typeof data.sessions === 'object') {
      for (const [key, value] of Object.entries(data.sessions)) {
        const session = normalizeSession(key, value, level);
        if (session) sessions[key] = session;
      }
    }
    // 兼容上一版 L4 的 l4Sessions 字段：等价迁移为会话级 L4 绑定
    if (data?.l4Sessions && typeof data.l4Sessions === 'object') {
      for (const [key, value] of Object.entries(data.l4Sessions as Record<string, any>)) {
        if (sessions[key]) continue;
        const session = normalizeSession(key, value, 'L4');
        if (session) sessions[key] = { ...session, level: 'L4' };
      }
    }
    // 20261228-chenweihua：旧版全局 enabled 无法判断属于哪个会话，直接丢弃，
    // 避免升级后仍对所有对话生效；用户需在目标单聊/群聊重新点击启动接管。
    return { level, sessions };
  } catch {
    return fallback;
  }
}

/**
 * 20261227-chenweihua：AI 接管开关与等级（本人授权、浏览器持久化）。
 * 默认未接管且下拉默认 L1，只有用户在某个会话点击启动并确认风险提示后才对该会话生效，可随时停止。
 * 20261228-chenweihua：L1-L4 全部按会话绑定，互不影响，也不会波及其他未接管会话。
 */
export const imAiTakeover = reactive<ImAiTakeoverState>(readTakeover());

watch(
  imAiTakeover,
  state => {
    try {
      window.localStorage.setItem(TAKEOVER_KEY, JSON.stringify({ level: state.level, sessions: state.sessions }));
    } catch {
      // 存储受限（无痕/配额满）时忽略持久化，内存态仍生效
    }
  },
  { deep: true }
);

/** 20261228-chenweihua：开启某个会话的指定等级接管（仅接管该单聊/群聊） */
export function enableImAiSessionTakeover(
  sessionId: string,
  sessionType: unknown,
  level: ImAiTakeoverLevel,
  sessionName = ''
): boolean {
  const sid = String(sessionId || '').trim();
  if (!sid || !LEVELS.includes(level)) return false;
  const type = normalizeAiSessionType(sessionType);
  const key = takeoverSessionKey(sid, type);
  imAiTakeover.sessions[key] = {
    key,
    sessionId: sid,
    sessionType: type,
    sessionName: sessionName || sid,
    level,
    enabledAt: Date.now(),
    ownerUserId: getCurrentUserId()
  };
  return true;
}

/** 20261228-chenweihua：停止某个会话的接管，不影响其他已接管会话 */
export function disableImAiSessionTakeover(sessionId: string, sessionType: unknown): boolean {
  const key = takeoverSessionKey(sessionId, sessionType);
  if (!imAiTakeover.sessions[key]) return false;
  delete imAiTakeover.sessions[key];
  return true;
}

/** 20261228-chenweihua：仅当前账号拥有的绑定才算有效（隔离同浏览器切换账号的遗留数据） */
function isCurrentUserSession(session: ImAiTakeoverSession | undefined): session is ImAiTakeoverSession {
  if (!session) return false;
  const uid = getCurrentUserId();
  return !uid || !session.ownerUserId || session.ownerUserId === uid;
}

/** 20261228-chenweihua：读取某个会话当前生效的接管绑定，未接管返回 undefined */
export function getImAiSessionTakeover(sessionId: string, sessionType: unknown): ImAiTakeoverSession | undefined {
  if (!sessionId) return undefined;
  const session = imAiTakeover.sessions[takeoverSessionKey(sessionId, sessionType)];
  return isCurrentUserSession(session) ? session : undefined;
}

/** 20261228-chenweihua：列出当前账号已启动接管的所有会话（供界面统计与后台引擎扫描） */
export function listImAiTakeoverSessions(): ImAiTakeoverSession[] {
  return Object.values(imAiTakeover.sessions).filter(isCurrentUserSession);
}

function readReminders(): ImAiReminder[] {
  try {
    const raw = window.localStorage.getItem(REMINDER_KEY);
    const data = raw ? JSON.parse(raw) : [];
    return Array.isArray(data) ? data.filter((item: any) => item && item.id && item.text).slice(0, 30) : [];
  } catch {
    return [];
  }
}

/** 20261227-chenweihua：AI 识别的 @我/待办提醒清单（最多 30 条，本地持久化） */
export const imAiReminders = ref<ImAiReminder[]>(readReminders());

watch(
  imAiReminders,
  list => {
    try {
      window.localStorage.setItem(REMINDER_KEY, JSON.stringify(list));
    } catch {
      // 同上：持久化失败不影响当前页面使用
    }
  },
  { deep: true }
);

/** 新增一条提醒：同会话同文案去重，新的排在最前，最多保留 30 条 */
export function addImAiReminder(sessionId: string, sessionName: string, text: string): void {
  const content = text.trim();
  if (!content) return;
  if (imAiReminders.value.some(item => item.sessionId === sessionId && item.text === content)) return;
  imAiReminders.value = [
    {
      id: `rem-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      sessionId,
      sessionName: sessionName || sessionId || '当前会话',
      text: content,
      createdAt: Date.now()
    },
    ...imAiReminders.value
  ].slice(0, 30);
}

/** 移除单条提醒 */
export function removeImAiReminder(id: string): void {
  imAiReminders.value = imAiReminders.value.filter(item => item.id !== id);
}

/** 清空提醒：传 sessionId 时只清当前会话，不传则清空全部 */
export function clearImAiReminders(sessionId?: string): void {
  if (!sessionId) {
    imAiReminders.value = [];
    return;
  }
  imAiReminders.value = imAiReminders.value.filter(item => String(item.sessionId) !== String(sessionId));
}
