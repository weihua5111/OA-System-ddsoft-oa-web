import { reactive, ref, watch } from 'vue';
import { getCurrentUserId } from '@/views/_business/im/im/utils/user-cache';

/**
 * 20261227-chenweihua：AI 接管等级——L1 辅助 / L2 建议代办 / L3 受控托管。
 * 20261228-chenweihua：新增 L4 全代理——按会话绑定，自动回复并发送消息、自动落库待办。
 */
export type ImAiTakeoverLevel = 'L1' | 'L2' | 'L3' | 'L4';

/** 20261228-chenweihua：接管绑定的会话类型（与后端 AI 接口 sessionType 口径一致） */
export type ImAiTakeoverSessionType = 'friend' | 'group';

/** 20261228-chenweihua：L4 全代理绑定记录——用户在哪一个单聊/群聊启动，就只接管该会话 */
export interface ImAiL4Session {
  key: string;
  /** AI 接口 sessionId：单聊为对方用户 ID，群聊为群 ID */
  sessionId: string;
  sessionType: ImAiTakeoverSessionType;
  sessionName: string;
  enabledAt: number;
  /** 启动接管时的账号，避免同浏览器切换账号后误用旧会话自动发送 */
  ownerUserId: string;
}

export interface ImAiTakeoverState {
  enabled: boolean;
  level: ImAiTakeoverLevel;
  l4Sessions: Record<string, ImAiL4Session>;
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

/** 20261228-chenweihua：L4 会话唯一键（类型 + 会话目标 ID），单聊/群聊同 ID 不串 */
export function l4SessionKey(sessionId: string, sessionType: unknown): string {
  return `${normalizeAiSessionType(sessionType)}:${String(sessionId || '').trim()}`;
}

function readTakeover(): ImAiTakeoverState {
  const fallback: ImAiTakeoverState = { enabled: false, level: 'L1', l4Sessions: {} };
  try {
    const raw = window.localStorage.getItem(TAKEOVER_KEY);
    if (!raw) return fallback;
    const data = JSON.parse(raw);
    const level: ImAiTakeoverLevel = LEVELS.includes(data?.level) ? data.level : 'L1';
    // 20261228-chenweihua：过滤损坏/缺字段的 L4 绑定，避免失效会话拖垮整个接管状态
    const l4Sessions: Record<string, ImAiL4Session> = {};
    if (data?.l4Sessions && typeof data.l4Sessions === 'object') {
      for (const [key, value] of Object.entries(data.l4Sessions as Record<string, ImAiL4Session>)) {
        if (!value || !value.sessionId) continue;
        l4Sessions[key] = {
          key,
          sessionId: String(value.sessionId),
          sessionType: normalizeAiSessionType(value.sessionType),
          sessionName: String(value.sessionName || value.sessionId),
          enabledAt: Number(value.enabledAt) || Date.now(),
          ownerUserId: String(value.ownerUserId || '')
        };
      }
    }
    return { enabled: Boolean(data?.enabled), level, l4Sessions };
  } catch {
    return fallback;
  }
}

/**
 * 20261227-chenweihua：AI 接管开关与等级（本人授权、浏览器持久化）。
 * 默认关闭且为 L1，只有用户点击启动并确认风险提示后才生效，可随时停止。
 * 20261228-chenweihua：L1-L3 沿用全局开关；L4 只记录在 l4Sessions 中，仅接管启动时所在的会话。
 */
export const imAiTakeover = reactive<ImAiTakeoverState>(readTakeover());

watch(
  imAiTakeover,
  state => {
    try {
      window.localStorage.setItem(
        TAKEOVER_KEY,
        JSON.stringify({ enabled: state.enabled, level: state.level, l4Sessions: state.l4Sessions })
      );
    } catch {
      // 存储受限（无痕/配额满）时忽略持久化，内存态仍生效
    }
  },
  { deep: true }
);

/** 20261228-chenweihua：开启某个会话的 L4 全代理（仅接管该单聊/群聊） */
export function enableImAiL4(sessionId: string, sessionType: unknown, sessionName = ''): boolean {
  const sid = String(sessionId || '').trim();
  if (!sid) return false;
  const type = normalizeAiSessionType(sessionType);
  const key = l4SessionKey(sid, type);
  imAiTakeover.l4Sessions[key] = {
    key,
    sessionId: sid,
    sessionType: type,
    sessionName: sessionName || sid,
    enabledAt: Date.now(),
    ownerUserId: getCurrentUserId()
  };
  return true;
}

/** 20261228-chenweihua：停止某个会话的 L4 全代理，不影响其他会话与 L1-L3 全局接管 */
export function disableImAiL4(sessionId: string, sessionType: unknown): boolean {
  const key = l4SessionKey(sessionId, sessionType);
  if (!imAiTakeover.l4Sessions[key]) return false;
  delete imAiTakeover.l4Sessions[key];
  return true;
}

/** 20261228-chenweihua：仅当前账号拥有的 L4 绑定才算有效（隔离同浏览器切换账号的遗留数据） */
function isCurrentUserL4(session: ImAiL4Session | undefined): session is ImAiL4Session {
  if (!session) return false;
  const uid = getCurrentUserId();
  return !uid || !session.ownerUserId || session.ownerUserId === uid;
}

/** 20261228-chenweihua：判断某会话当前是否处于 L4 全代理 */
export function isImAiL4Active(sessionId: string, sessionType: unknown): boolean {
  if (!sessionId) return false;
  return isCurrentUserL4(imAiTakeover.l4Sessions[l4SessionKey(sessionId, sessionType)]);
}

/** 20261228-chenweihua：列出当前账号的 L4 绑定（供界面统计与启动互斥校验） */
export function listImAiL4Sessions(): ImAiL4Session[] {
  return Object.values(imAiTakeover.l4Sessions).filter(isCurrentUserL4);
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

/** 清空全部提醒 */
export function clearImAiReminders(): void {
  imAiReminders.value = [];
}
