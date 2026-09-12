/**
 * typing 入站处理单测（不依赖 Pinia 全量 store）
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { dispatchRealtimePayload, handleTypingNotification } from '@/views/_business/im/im/utils/im-realtime-ingest';

const updateTypingStatus = vi.fn();

vi.mock('@/store/modules/systemDesign', () => ({
  useSystemDesignStore: () => ({
    updateTypingStatus,
    onlineUserList: [],
    messageList: [],
    addMessageToSession: vi.fn(),
    saveStateToStorage: vi.fn(),
    updateUserOnlineStatus: vi.fn()
  })
}));

vi.mock('@/store/modules/notice', () => ({
  useNoticeStore: () => ({ addImNotice: vi.fn() })
}));

vi.mock('@/views/_business/im/im/utils/im-notification-popup', () => ({
  showImMessagePopup: vi.fn()
}));

describe('typing ingest', () => {
  beforeEach(() => {
    updateTypingStatus.mockClear();
  });

  it('handleTypingNotification 私聊以 fromUserId 为 sessionId', () => {
    handleTypingNotification(
      { type: 'typing', fromUserId: 'u2', toUserId: 'u1', sessionType: 'friend', isTyping: true },
      'u1'
    );
    expect(updateTypingStatus).toHaveBeenCalledWith(
      expect.objectContaining({ fromUserId: 'u2', sessionId: 'u2', isTyping: true })
    );
  });

  it('handleTypingNotification 群聊使用 sessionId/群ID', () => {
    handleTypingNotification(
      { type: 'typing', fromUserId: 'u2', sessionId: 'g9', sessionType: 'group', isTyping: true },
      'u1'
    );
    expect(updateTypingStatus).toHaveBeenCalledWith(
      expect.objectContaining({ fromUserId: 'u2', sessionId: 'g9', isTyping: true })
    );
  });

  it('忽略自己的 typing', () => {
    handleTypingNotification({ type: 'typing', fromUserId: 'u1', sessionType: 'friend', isTyping: true }, 'u1');
    expect(updateTypingStatus).not.toHaveBeenCalled();
  });

  it('dispatchRealtimePayload 识别 typing', () => {
    const ok = dispatchRealtimePayload(
      { type: 'typing', fromUserId: 'u3', sessionId: 'u3', isTyping: false, action: 'stop' },
      { currentUserId: 'u1' }
    );
    expect(ok).toBe(true);
    expect(updateTypingStatus).toHaveBeenCalled();
  });
});
