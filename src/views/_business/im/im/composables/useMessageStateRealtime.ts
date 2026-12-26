/**
 * P0-1: 消息状态实时更新Composable
 * 处理WebSocket推送的消息状态更新
 * @author FlowEngine
 * @date 2026-09-12
 * @update 2026-09-12: 实时监听已集成到useImWebSocket.ts
 */
import { onMounted, onUnmounted, ref } from 'vue';
import { useSystemDesignStore } from '@/store/modules/systemDesign';
import type { Message, MessageDetailStatus } from '../types/im';

export function useMessageStateRealtime() {
  const systemDesignStore = useSystemDesignStore();
  const isConnected = ref(false);

  /**
   * systemDesign store 当前未声明 updateMessage action（store 属清单外文件，不能在本分区修改）。
   * 该 composable 已废弃、处理器也未注册；这里做视图侧精确结构断言：
   * 若后续 store 补齐 action 则照常调用，缺失时可选链跳过，避免 TypeError。
   */
  function updateStoreMessage(message: Message) {
    const storeWithAction = systemDesignStore as unknown as {
      updateMessage?: (msg: Message) => void;
    };
    storeWithAction.updateMessage?.(message);
  }

  /**
   * 处理消息状态更新
   * @deprecated 此功能已集成到useImWebSocket.ts的handleStateChangeNotification
   */
  const handleStateUpdate = (data: {
    msgId: string;
    status: MessageDetailStatus;
    userId: string;
    timestamp: number;
  }) => {
    // 更新本地消息状态
    const messages = systemDesignStore.messageList || [];
    const messageIndex = messages.findIndex(msg => msg.msgId === data.msgId);

    if (messageIndex !== -1) {
      const updatedMessage = {
        ...messages[messageIndex],
        detailStatus: data.status
      };
      // 更新store中的消息
      updateStoreMessage(updatedMessage as Message);
    }
  };

  /**
   * 处理消息撤回通知
   * @deprecated 此功能已集成到useImWebSocket.ts的handleWithdrawNotification
   */
  const handleWithdrawNotification = (data: {
    msgId: string;
    userId: number;
    withdrawTime: string;
    reason?: string;
  }) => {
    const messages = systemDesignStore.messageList || [];
    const messageIndex = messages.findIndex(msg => msg.msgId === data.msgId);

    if (messageIndex !== -1) {
      const updatedMessage = {
        ...messages[messageIndex],
        contentType: 'withdraw' as const,
        withdrawInfo: {
          withdrawTime: data.withdrawTime,
          withdrawUserId: data.userId,
          withdrawReason: data.reason
        }
      };
      updateStoreMessage(updatedMessage as Message);
    }
  };

  /**
   * 处理已读回执更新
   * @deprecated 此功能已集成到useImWebSocket.ts的handleReadNotification
   */
  const handleReadReceiptUpdate = (data: { msgId: string; userId: number; readTime: string }) => {
    const messages = systemDesignStore.messageList || [];
    const messageIndex = messages.findIndex(msg => msg.msgId === data.msgId);

    if (messageIndex !== -1) {
      const message = messages[messageIndex];
      const currentReadStats = message.readStats || { readCount: 0, readUserIds: '', lastReadTime: '' };

      // 更新已读统计
      const readUserIds = currentReadStats.readUserIds ? JSON.parse(currentReadStats.readUserIds) : [];

      if (!readUserIds.includes(data.userId)) {
        readUserIds.push(data.userId);
      }

      const updatedMessage = {
        ...message,
        readStats: {
          readCount: readUserIds.length,
          readUserIds: JSON.stringify(readUserIds),
          lastReadTime: data.readTime
        }
      };
      updateStoreMessage(updatedMessage as Message);
    }
  };

  /**
   * 设置WebSocket消息处理器
   * @deprecated 实时监听已集成到useImWebSocket.ts，无需手动设置
   */
  const setupWebSocketHandlers = () => {
    // 假设WebSocket已经在其他地方初始化，这里注册处理器
    // 实际实现需要根据项目的WebSocket架构调整

    // 示例：监听消息状态更新
    // window.addEventListener('ws-message-state', handleStateUpdate);
    // window.addEventListener('ws-message-withdraw', handleWithdrawNotification);
    // window.addEventListener('ws-message-read-receipt', handleReadReceiptUpdate);

    isConnected.value = true;
  };

  /**
   * 移除WebSocket消息处理器
   * @deprecated 实时监听已集成到useImWebSocket.ts，无需手动移除
   */
  const removeWebSocketHandlers = () => {
    // window.removeEventListener('ws-message-state', handleStateUpdate);
    // window.removeEventListener('ws-message-withdraw', handleWithdrawNotification);
    // window.removeEventListener('ws-message-read-receipt', handleReadReceiptUpdate);

    isConnected.value = false;
  };

  onMounted(() => {
    setupWebSocketHandlers();
  });

  onUnmounted(() => {
    removeWebSocketHandlers();
  });

  return {
    isConnected,
    handleStateUpdate,
    handleWithdrawNotification,
    handleReadReceiptUpdate
  };
}
