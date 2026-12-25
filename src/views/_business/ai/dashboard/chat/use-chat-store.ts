/**
 * 20261229-chenweihua：AI 工作台「智能对话」共享状态（provide/inject）
 *
 * 会话与消息挂在 ChatWorkspace 上，通过 provide 下发给会话列表与对话主区：
 * - ChatSidebar：渲染会话列表，支持置顶/重命名/删除、切换激活会话
 * - ChatMain：展示当前激活会话消息，发送消息写入当前会话
 */
import { computed, inject, provide, ref } from 'vue';
import type { ComputedRef, InjectionKey, Ref } from 'vue';
import type { ChatMessage, SessionItem } from './types';

/** 会话 store 暴露给子组件的接口 */
export interface ChatStore {
  /** 会话列表（置顶项排前） */
  sessions: Ref<SessionItem[]>;
  /** 当前激活会话 ID（null 表示回到欢迎页） */
  activeId: Ref<string | null>;
  /** 当前激活会话的对话消息 */
  activeMessages: ComputedRef<ChatMessage[]>;
  /** 待填充到聊天输入框的文本（模板一键带入） */
  pendingInput: Ref<string>;
  /** 请求向聊天输入框预填文本 */
  fillInput: (text: string) => void;
  /** 新建会话并激活 */
  addSession: (title: string) => void;
  /** 切换会话置顶状态 */
  togglePin: (id: string) => void;
  /** 重命名会话标题 */
  renameSession: (id: string, title: string) => void;
  /** 删除会话（消息一并清理） */
  removeSession: (id: string) => void;
  /** 激活指定会话 */
  setActive: (id: string) => void;
  /** 回到欢迎页（历史消息保留在会话内） */
  closeActive: () => void;
}

const CHAT_STORE_KEY: InjectionKey<ChatStore> = Symbol('ai-dashboard-chat-store');

/** 生成会话唯一标识 */
function genSessionId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/** 由首句消息自动总结会话标题（取首句，超 14 字截断） */
export function makeSessionTitle(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return '新对话';
  const firstSentence =
    clean
      .split(/[，。！？；,.!?;]/)
      .map(s => s.trim())
      .find(Boolean) || clean;
  return firstSentence.length > 14 ? `${firstSentence.slice(0, 14)}…` : firstSentence;
}

/** 提供会话 store（ChatWorkspace 调用一次） */
export function provideChatStore(): ChatStore {
  const sessions = ref<SessionItem[]>([]);
  const sessionMessages = ref<Record<string, ChatMessage[]>>({});
  const activeId = ref<string | null>(null);
  const pendingInput = ref('');

  function fillInput(text: string) {
    pendingInput.value = text;
  }

  const activeMessages = computed<ChatMessage[]>(() =>
    activeId.value ? (sessionMessages.value[activeId.value] ?? []) : []
  );

  function addSession(title: string) {
    const session: SessionItem = { id: genSessionId(), title, time: '刚刚', pinned: false };
    sessions.value.unshift(session);
    sessionMessages.value[session.id] = [];
    activeId.value = session.id;
  }

  function togglePin(id: string) {
    const target = sessions.value.find(s => s.id === id);
    if (!target) return;
    target.pinned = !target.pinned;
    sessions.value = [...sessions.value].sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
  }

  function renameSession(id: string, title: string) {
    const target = sessions.value.find(s => s.id === id);
    const trimmed = title.trim();
    if (!target || !trimmed) return;
    target.title = trimmed;
  }

  function removeSession(id: string) {
    sessions.value = sessions.value.filter(s => s.id !== id);
    // 同步清理该会话的消息存储，避免内存残留（重建对象以规避动态 delete）
    sessionMessages.value = Object.fromEntries(Object.entries(sessionMessages.value).filter(([key]) => key !== id));
    if (activeId.value === id) activeId.value = null;
  }

  function setActive(id: string) {
    activeId.value = id;
  }

  function closeActive() {
    activeId.value = null;
  }

  const store: ChatStore = {
    sessions,
    activeId,
    activeMessages,
    pendingInput,
    fillInput,
    addSession,
    togglePin,
    renameSession,
    removeSession,
    setActive,
    closeActive
  };
  provide(CHAT_STORE_KEY, store);
  return store;
}

/** 子组件获取会话 store */
export function useChatStore(): ChatStore {
  const store = inject(CHAT_STORE_KEY);
  if (!store) {
    throw new Error('useChatStore 必须在 provideChatStore 的子树内使用');
  }
  return store;
}
