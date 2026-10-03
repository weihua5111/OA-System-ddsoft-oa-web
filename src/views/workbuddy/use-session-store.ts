/**
 * WorkAi 会话列表与对话消息共享状态（provide/inject）
 *
 * 会话与对话消息都挂在 index.vue（Sidebar 与 MainArea 的父组件），通过 provide 下发：
 * - Sidebar：渲染会话列表，点击会话切换激活、右键置顶/删除
 * - MainArea：展示当前激活会话的对话消息（activeMessages），发送消息写入当前会话
 * 采用 provide/inject 避免引入全局状态库，职责单一、耦合最小。
 */
import { computed } from 'vue';
import { inject, provide, ref } from 'vue';
import type { ComputedRef, InjectionKey, Ref } from 'vue';
import type { ChatMessage, SessionItem } from './types';
import { DEMO_SESSION_MESSAGES, TASK_LIST } from './mock-data';

/** 主区视图（对应侧边栏导航）：session=会话/automation=自动化走会话内容，assistant/template 为独立面板 */
export type WorkbuddyView = 'session' | 'assistant' | 'automation' | 'template';

/** 会话 store 暴露给子组件的接口 */
export interface SessionStore {
  /** 会话列表（置顶项排前） */
  sessions: Ref<SessionItem[]>;
  /** 当前激活会话 ID（点击会话高亮，null 表示回到欢迎页） */
  activeId: Ref<string | null>;
  /** 当前激活会话的对话消息（随 activeId 联动；无激活会话时返回空数组） */
  activeMessages: ComputedRef<ChatMessage[]>;
  /** 当前主区视图 */
  activeView: Ref<WorkbuddyView>;
  /** 当前模式（chat=智能对话 / smart-task=智能任务） */
  activeMode: Ref<string>;
  /** 待填充到聊天输入框的文本（面板选助理/模板后由 MainArea 消费并清空） */
  pendingInput: Ref<string>;
  /** 切换主区视图（导航点击触发） */
  setView: (view: WorkbuddyView) => void;
  /** 切换主区模式（导航"自动化"→智能任务 / "新建会话"→智能对话 联动） */
  setMode: (mode: string) => void;
  /** 请求向聊天输入框预填文本（进入会话并预填） */
  fillInput: (text: string) => void;
  /** 新建会话并置顶激活 */
  addSession: (title: string) => void;
  /** 切换会话置顶状态 */
  togglePin: (id: string) => void;
  /** 重命名会话标题 */
  renameSession: (id: string, title: string) => void;
  /** 删除会话（其消息一并清理） */
  removeSession: (id: string) => void;
  /** 激活指定会话 */
  setActive: (id: string) => void;
  /** 关闭当前会话，回到欢迎页（消息仍保留在会话内，历史不丢失） */
  closeActive: () => void;
}

/** 注入 key（Symbol 保证唯一，避免与第三方字符串 key 冲突） */
const SESSION_STORE_KEY: InjectionKey<SessionStore> = Symbol('workbuddy-session-store');

/** 生成会话唯一标识 */
function genSessionId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * 由首句消息自动总结会话标题：
 * 提取第一条完整语句（按中英文句末标点切分取首句），超过 14 字截断并加省略号。
 */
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

/** 父组件（index.vue）提供会话 store */
export function provideSessionStore(): SessionStore {
  // 初始会话列表（源自 mock-data 的 TASK_LIST，其中 time 用作相对时间描述）
  const sessions = ref<SessionItem[]>(TASK_LIST.map(t => ({ id: t.id, title: t.title, time: t.time, pinned: false })));
  // 各会话的消息存储：key 为会话 id，value 为该会话的对话消息
  const sessionMessages = ref<Record<string, ChatMessage[]>>({});
  const activeId = ref<string | null>(null);

  // 给默认会话"运维工具开发"预置演示对话
  sessionMessages.value[TASK_LIST[0].id] = DEMO_SESSION_MESSAGES;

  /** 当前主区视图（默认会话页） */
  const activeView = ref<WorkbuddyView>('session');
  /** 当前模式（chat=智能对话，smart-task=智能任务） */
  const activeMode = ref<string>('chat');
  /** 待填充到聊天输入框的文本（非空时 MainArea 消费） */
  const pendingInput = ref('');

  /** 切换主区视图 */
  function setView(view: WorkbuddyView) {
    activeView.value = view;
  }

  /** 切换主区模式 */
  function setMode(mode: string) {
    activeMode.value = mode;
  }

  /** 请求向聊天输入框预填文本并切回会话视图 */
  function fillInput(text: string) {
    pendingInput.value = text;
    activeView.value = 'session';
  }

  /** 当前激活会话的消息（无激活会话时返回空数组） */
  const activeMessages = computed<ChatMessage[]>(() =>
    activeId.value ? (sessionMessages.value[activeId.value] ?? []) : []
  );

  function addSession(title: string) {
    const session: SessionItem = { id: genSessionId(), title, time: '刚刚', pinned: false };
    sessions.value.unshift(session);
    sessionMessages.value[session.id] = []; // 初始化消息容器，确保可写入
    activeId.value = session.id;
  }

  function togglePin(id: string) {
    const target = sessions.value.find(s => s.id === id);
    if (!target) return;
    target.pinned = !target.pinned;
    // 置顶后按 pinned 降序重排：置顶项排前
    sessions.value = [...sessions.value].sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
  }

  /** 重命名会话：标题为空时忽略，避免生成空标题 */
  function renameSession(id: string, title: string) {
    const target = sessions.value.find(s => s.id === id);
    const trimmed = title.trim();
    if (!target || !trimmed) return;
    target.title = trimmed;
  }

  function removeSession(id: string) {
    sessions.value = sessions.value.filter(s => s.id !== id);
    // 同步清理该会话的消息存储，避免内存残留
    delete sessionMessages.value[id];
    if (activeId.value === id) activeId.value = null;
  }

  function setActive(id: string) {
    activeId.value = id;
  }

  function closeActive() {
    activeId.value = null;
  }

  const store: SessionStore = {
    sessions,
    activeId,
    activeMessages,
    activeView,
    activeMode,
    pendingInput,
    setView,
    setMode,
    fillInput,
    addSession,
    togglePin,
    renameSession,
    removeSession,
    setActive,
    closeActive
  };
  provide(SESSION_STORE_KEY, store);
  return store;
}

/** 子组件（Sidebar/MainArea）获取会话 store */
export function useSessionStore(): SessionStore {
  const store = inject(SESSION_STORE_KEY);
  if (!store) {
    throw new Error('useSessionStore 必须在 provideSessionStore 的子树内使用');
  }
  return store;
}
