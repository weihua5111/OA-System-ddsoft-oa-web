import { reactive, ref, watch } from 'vue';

/** 20261227-chenweihua：AI 接管等级——L1 辅助 / L2 建议代办 / L3 受控托管（均不自动对外发送消息） */
export type ImAiTakeoverLevel = 'L1' | 'L2' | 'L3';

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

function readTakeover(): { enabled: boolean; level: ImAiTakeoverLevel } {
  const fallback = { enabled: false, level: 'L1' as ImAiTakeoverLevel };
  try {
    const raw = window.localStorage.getItem(TAKEOVER_KEY);
    if (!raw) return fallback;
    const data = JSON.parse(raw);
    const level: ImAiTakeoverLevel = data?.level === 'L2' || data?.level === 'L3' ? data.level : 'L1';
    return { enabled: Boolean(data?.enabled), level };
  } catch {
    return fallback;
  }
}

/**
 * 20261227-chenweihua：AI 接管开关与等级（本人授权、浏览器持久化）。
 * 默认关闭且为 L1，只有用户点击启动并确认风险提示后才生效，可随时停止。
 */
export const imAiTakeover = reactive(readTakeover());

watch(
  imAiTakeover,
  state => {
    try {
      window.localStorage.setItem(TAKEOVER_KEY, JSON.stringify({ enabled: state.enabled, level: state.level }));
    } catch {
      // 存储受限（无痕/配额满）时忽略持久化，内存态仍生效
    }
  },
  { deep: true }
);

function readReminders(): ImAiReminder[] {
  try {
    const raw = window.localStorage.getItem(REMINDER_KEY);
    const data = raw ? JSON.parse(raw) : [];
    return Array.isArray(data)
      ? data.filter((item: any) => item && item.id && item.text).slice(0, 30)
      : [];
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
