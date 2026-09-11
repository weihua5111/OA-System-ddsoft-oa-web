/**
 * 通知消息全局 Store
 *
 * 职责：
 * 1. 维护未读消息计数（从后端同步 + WebSocket 实时递增）
 * 2. 维护内存消息列表（WebSocket 推送的实时消息 + IM 即时消息预览）
 * 3. 提供标记已读 / 全部已读 action（调后端 API）
 */
import { reactive, ref } from 'vue';
import { defineStore } from 'pinia';
import { fetchMessageStatistics, markAllMessageAsRead } from '@/service/api/notification';
import { SetupStoreId } from '@/enum';

/** 通知项（内存中的实时推送消息） */
export interface NoticeItem {
  id?: number | string;
  title?: string;
  read: boolean;
  /** 展示文案（字符串）或 OA 结构化对象 */
  message: any;
  time: string;
  /** oa=站内信/流程；im=即时消息 */
  kind?: 'oa' | 'im';
  /** IM：会话键（sessionId / toUserId） */
  sessionId?: string;
  chatType?: 'friend' | 'group' | string;
  msgId?: string;
}

export const useNoticeStore = defineStore(SetupStoreId.Notice, () => {
  /** 内存消息列表（WebSocket 推送的最近消息） */
  const state = reactive({
    notices: [] as NoticeItem[]
  });

  /** 未读消息总数（OA 站内信，从后端同步） */
  const unreadCount = ref(0);

  /** 是否已初始化（避免重复请求） */
  const initialized = ref(false);

  // ==================== 消息列表操作 ====================

  /** 添加一条实时推送消息 */
  const addNotice = (notice: NoticeItem) => {
    state.notices.unshift(notice);
    // 保持最多 50 条
    if (state.notices.length > 50) {
      state.notices = state.notices.slice(0, 50);
    }
  };

  /**
   * 添加/更新一条 IM 预览通知。
   * 同一会话合并为一条（提到最前），避免连发刷屏。
   */
  const addImNotice = (payload: {
    sessionId: string;
    chatType?: string;
    fromName: string;
    preview: string;
    msgId?: string;
  }) => {
    const sessionId = String(payload.sessionId || '').trim();
    if (!sessionId) return;

    const text = `${payload.fromName || '新消息'}：${payload.preview || '[消息]'}`;
    const time = new Date().toLocaleString();
    const existingIdx = state.notices.findIndex(n => n.kind === 'im' && String(n.sessionId) === sessionId);

    if (existingIdx >= 0) {
      const prev = state.notices[existingIdx];
      state.notices.splice(existingIdx, 1);
      state.notices.unshift({
        ...prev,
        message: text,
        title: payload.fromName || '即时消息',
        time,
        read: false,
        msgId: payload.msgId || prev.msgId,
        chatType: payload.chatType || prev.chatType || 'friend',
        kind: 'im',
        sessionId
      });
      return;
    }

    addNotice({
      kind: 'im',
      sessionId,
      chatType: payload.chatType || 'friend',
      title: payload.fromName || '即时消息',
      message: text,
      msgId: payload.msgId,
      read: false,
      time
    });
  };

  /** 移除一条消息 */
  const removeNotice = (notice: NoticeItem) => {
    const idx = state.notices.indexOf(notice);
    if (idx > -1) state.notices.splice(idx, 1);
  };

  /** 标记单条已读（仅内存） */
  const readNotice = (notice: NoticeItem) => {
    const idx = state.notices.indexOf(notice);
    if (idx > -1) state.notices[idx].read = true;
  };

  /** 全部标记已读（内存 + 后端 OA；IM 预览一并标已读） */
  const readAll = async () => {
    try {
      await markAllMessageAsRead();
    } catch {
      // 后端失败不阻塞内存操作
    }
    state.notices.forEach(item => {
      item.read = true;
    });
    unreadCount.value = 0;
  };

  /** 清空内存消息 */
  const clearNotice = () => {
    state.notices = [];
  };

  // ==================== 未读计数操作 ====================

  /** 从后端同步未读总数 */
  const syncUnreadCount = async () => {
    try {
      const { data, error } = await fetchMessageStatistics();
      if (!error && data) {
        unreadCount.value = Number(data.totalCount ?? 0);
      }
    } catch {
      // 请求失败保持原值
    }
    initialized.value = true;
  };

  /** 未读数 +1（WebSocket 收到新消息时调用） */
  const incrementUnread = () => {
    unreadCount.value++;
  };

  /** 未读数 -1（标记单条已读时调用） */
  const decrementUnread = () => {
    if (unreadCount.value > 0) unreadCount.value--;
  };

  /** 设置未读数 */
  const setUnreadCount = (count: number) => {
    unreadCount.value = Math.max(0, count);
  };

  return {
    state,
    unreadCount,
    initialized,
    // 消息列表
    addNotice,
    addImNotice,
    removeNotice,
    readNotice,
    readAll,
    clearNotice,
    // 未读计数
    syncUnreadCount,
    incrementUnread,
    decrementUnread,
    setUnreadCount
  };
});

export default useNoticeStore;
