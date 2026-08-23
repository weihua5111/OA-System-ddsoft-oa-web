/**
 * 通知消息全局 Store
 *
 * 职责：
 * 1. 维护未读消息计数（从后端同步 + WebSocket 实时递增）
 * 2. 维护内存消息列表（WebSocket 推送的实时消息）
 * 3. 提供标记已读 / 全部已读 action（调后端 API）
 */
import { reactive, ref } from 'vue';
import { defineStore } from 'pinia';
import { SetupStoreId } from '@/enum';
import { fetchMessageStatistics, markAllMessageAsRead } from '@/service/api/notification';

/** 通知项（内存中的实时推送消息） */
interface NoticeItem {
  id?: number;
  title?: string;
  read: boolean;
  message: any;
  time: string;
}

export const useNoticeStore = defineStore(SetupStoreId.Notice, () => {
  /** 内存消息列表（WebSocket 推送的最近消息） */
  const state = reactive({
    notices: [] as NoticeItem[]
  });

  /** 未读消息总数（从后端同步） */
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

  /** 全部标记已读（内存 + 后端） */
  const readAll = async () => {
    // 调后端全部已读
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
