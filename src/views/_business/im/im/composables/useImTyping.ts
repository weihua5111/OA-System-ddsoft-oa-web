/**
 * IM 正在输入状态管理
 * 监听输入框变化，节流发送 typing 事件（优先 WS，失败回落 HTTP）
 */
import { type MaybeRefOrGetter, onUnmounted, ref, toValue, watch } from 'vue';
import { request } from '@/service/request';
import { useSystemDesignStore } from '@/store/modules/systemDesign';
import { sessionPeerId } from '../utils/im-ids';
import { trySendTyping } from './useImWebSocket';

export interface TypingState {
  isTyping: boolean;
  lastTypingTime: number;
}

const TYPING_THROTTLE_MS = 3000;
const TYPING_STOP_DELAY_MS = 3000;

export function useImTyping(sessionType: MaybeRefOrGetter<string> = 'friend') {
  const systemDesignStore = useSystemDesignStore();

  const typingState = ref<TypingState>({
    isTyping: false,
    lastTypingTime: 0
  });

  let stopTimer: ReturnType<typeof setTimeout> | null = null;
  let lastSentAt = 0;
  /** 当前正在输入所绑定的目标（切换会话时必须用这个发 stop，不能用新会话） */
  let activeTargetId = '';
  let activeSessionType = 'friend';

  function resolveTargetId(): string {
    const session = systemDesignStore.currentSession;
    const peer = sessionPeerId(session);
    if (peer) return peer;
    return String(systemDesignStore.selectMsgIndex || '');
  }

  function resolveSessionType(): string {
    const t = String(toValue(sessionType) || systemDesignStore.selectMsgType || 'friend').toLowerCase();
    return t === 'group' || t === 'groupchat' ? 'group' : 'friend';
  }

  function startTyping() {
    const now = Date.now();
    const targetId = resolveTargetId();
    const type = resolveSessionType();
    if (!targetId) return;

    if (typingState.value.isTyping) {
      if (stopTimer) {
        clearTimeout(stopTimer);
        stopTimer = null;
      }
      if (now - lastSentAt >= TYPING_THROTTLE_MS) {
        void sendTypingEvent(true, targetId, type);
        lastSentAt = now;
        typingState.value.lastTypingTime = now;
      }
    } else {
      typingState.value.isTyping = true;
      typingState.value.lastTypingTime = now;
      lastSentAt = now;
      activeTargetId = targetId;
      activeSessionType = type;
      void sendTypingEvent(true, targetId, type);
    }

    stopTimer = setTimeout(() => {
      stopTyping();
    }, TYPING_STOP_DELAY_MS);
  }

  function stopTyping(overrideTargetId?: string, overrideSessionType?: string) {
    if (!typingState.value.isTyping) {
      if (stopTimer) {
        clearTimeout(stopTimer);
        stopTimer = null;
      }
      return;
    }

    const toUserId = overrideTargetId || activeTargetId || resolveTargetId();
    const type = overrideSessionType || activeSessionType || resolveSessionType();

    typingState.value.isTyping = false;
    lastSentAt = 0;
    activeTargetId = '';
    activeSessionType = 'friend';

    if (stopTimer) {
      clearTimeout(stopTimer);
      stopTimer = null;
    }

    if (toUserId) {
      void sendTypingEvent(false, toUserId, type);
    }
  }

  async function sendTypingEvent(isTyping: boolean, toUserId: string, type: string) {
    if (!toUserId) return;

    const sent = await trySendTyping({ toUserId, sessionType: type, isTyping });
    if (sent) return;

    try {
      const endpoint = isTyping ? '/fe/im/typing/start' : '/fe/im/typing/stop';
      await request({
        url: endpoint,
        method: 'post',
        params: { toUserId, sessionType: type }
      });
    } catch (error) {
      console.error('[Typing] 发送typing事件失败:', error);
    }
  }

  function cleanup() {
    if (typingState.value.isTyping) {
      stopTyping(activeTargetId, activeSessionType);
    }
    if (stopTimer) {
      clearTimeout(stopTimer);
      stopTimer = null;
    }
  }

  // 切换会话：先对旧目标发 stop，再清空
  watch(
    () => systemDesignStore.selectMsgIndex,
    (next, prev) => {
      if (prev && next !== prev && typingState.value.isTyping) {
        const oldTarget = activeTargetId;
        const oldType = activeSessionType;
        stopTyping(oldTarget, oldType);
      }
    }
  );

  onUnmounted(() => {
    cleanup();
  });

  return {
    typingState,
    startTyping,
    stopTyping,
    cleanup
  };
}
