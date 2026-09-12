/**
 * P0-1: 消息状态管理Composable
 * 管理消息的发送状态、撤回状态、已读回执等
 * @author FlowEngine
 * @date 2026-09-12
 */
import { computed, ref } from 'vue';
import {
  batchMarkAsRead,
  checkWithdraw,
  getReadCount,
  getReadUserIds,
  isReadByUser,
  markMessageAsRead,
  messageAck,
  withdrawMessage
} from '@/service/api/im-message';
import { getCurrentUserId } from '../utils/user-cache';
import type { Message, MessageDetailStatus } from '../types/im';

export function useMessageState() {
  const loading = ref(false);
  const error = ref<Error | null>(null);

  /**
   * 发送消息状态ACK
   */
  const sendAck = async (message: Message, status: MessageDetailStatus) => {
    const currentUserId = getCurrentUserId();
    if (!currentUserId || !message.msgId) return;

    try {
      await messageAck({
        msgId: message.msgId,
        userId: String(currentUserId),
        status,
        timestamp: Date.now(),
        traceId: `trace_${Date.now()}`
      });
    } catch (err) {
      console.error('发送消息ACK失败:', err);
      throw err;
    }
  };

  /**
   * 标记消息为已读
   */
  const markAsRead = async (message: Message) => {
    const currentUserId = getCurrentUserId();
    if (!currentUserId || !message.msgId) return;

    loading.value = true;
    try {
      await markMessageAsRead({
        msgId: message.msgId,
        userId: currentUserId
      });
    } catch (err) {
      console.error('标记消息已读失败:', err);
      error.value = err as Error;
      throw err;
    } finally {
      loading.value = false;
    }
  };

  /**
   * 批量标记消息为已读
   */
  const batchMarkRead = async (messages: Message[]) => {
    const currentUserId = getCurrentUserId();
    if (!currentUserId) return;

    const validMessages = messages.filter(msg => msg.msgId);
    if (validMessages.length === 0) return;

    loading.value = true;
    try {
      const successCount = await batchMarkAsRead(
        validMessages.map(msg => ({
          msgId: msg.msgId!,
          userId: currentUserId
        }))
      );
      return successCount;
    } catch (err) {
      console.error('批量标记消息已读失败:', err);
      error.value = err as Error;
      throw err;
    } finally {
      loading.value = false;
    }
  };

  /**
   * 撤回消息
   */
  const withdraw = async (message: Message, reason?: string) => {
    const currentUserId = getCurrentUserId();
    if (!currentUserId || !message.msgId) return;

    loading.value = true;
    try {
      await withdrawMessage({
        msgId: message.msgId,
        userId: currentUserId,
        reason
      });
    } catch (err) {
      console.error('撤回消息失败:', err);
      error.value = err as Error;
      throw err;
    } finally {
      loading.value = false;
    }
  };

  /**
   * 检查消息是否可以撤回
   */
  const canWithdraw = async (message: Message): Promise<boolean> => {
    const currentUserId = getCurrentUserId();
    if (!currentUserId || !message.msgId) return false;

    try {
      return await checkWithdraw({
        msgId: message.msgId,
        userId: currentUserId
      });
    } catch (err) {
      console.error('检查撤回权限失败:', err);
      return false;
    }
  };

  /**
   * 获取消息已读信息
   */
  const getReadInfo = async (message: Message) => {
    if (!message.msgId) return null;

    try {
      const [count, users, isRead] = await Promise.all([
        getReadCount({ msgId: message.msgId }),
        getReadUserIds({ msgId: message.msgId }),
        isReadByUser({ msgId: message.msgId, userId: getCurrentUserId()! })
      ]);

      return {
        readCount: count,
        readUserIds: users,
        isRead
      };
    } catch (err) {
      console.error('获取已读信息失败:', err);
      return null;
    }
  };

  /**
   * 判断消息是否在撤回时间窗口内（2分钟）
   */
  const isInWithdrawWindow = (message: Message): boolean => {
    if (!message.timestamp) return false;
    const messageTime = new Date(message.timestamp).getTime();
    const now = Date.now();
    const twoMinutes = 2 * 60 * 1000;
    return now - messageTime < twoMinutes;
  };

  /**
   * 判断是否是自己的消息
   */
  const isOwnMessage = (message: Message): boolean => {
    const currentUserId = getCurrentUserId();
    return message.fromId === String(currentUserId);
  };

  /**
   * 判断是否应该显示撤回按钮
   */
  const shouldShowWithdrawButton = (message: Message): boolean => {
    return isOwnMessage(message) && isInWithdrawWindow(message);
  };

  return {
    loading: computed(() => loading.value),
    error: computed(() => error.value),
    sendAck,
    markAsRead,
    batchMarkRead,
    withdraw,
    canWithdraw,
    getReadInfo,
    isInWithdrawWindow,
    isOwnMessage,
    shouldShowWithdrawButton
  };
}
