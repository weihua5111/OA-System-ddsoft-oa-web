/**
 * P1-1 边界：user_status / device_kick 入站
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { IM_TAB_INSTANCE_STORAGE_KEY } from '@/utils/websocket';
import { dispatchRealtimePayload, handleDeviceKick } from '@/views/_business/im/im/utils/im-realtime-ingest';

const updateTypingStatus = vi.fn();
const updateUserOnlineStatus = vi.fn();
const updateUserPresenceStatus = vi.fn();
const disconnect = vi.fn();

vi.mock('@/store/modules/systemDesign', () => ({
  useSystemDesignStore: () => ({
    updateTypingStatus,
    updateUserOnlineStatus,
    updateUserPresenceStatus,
    onlineUserList: [],
    messageList: [],
    addMessageToSession: vi.fn(),
    saveStateToStorage: vi.fn()
  })
}));

vi.mock('@/store/modules/notice', () => ({
  useNoticeStore: () => ({ addImNotice: vi.fn() })
}));

vi.mock('@/views/_business/im/im/utils/im-notification-popup', () => ({
  showImMessagePopup: vi.fn()
}));

vi.mock('@/views/_business/im/im/composables/useImWebSocket', () => ({
  disconnect: (...args: unknown[]) => disconnect(...args)
}));

describe('P1-1 status/device ingest boundaries', () => {
  beforeEach(() => {
    updateTypingStatus.mockClear();
    updateUserOnlineStatus.mockClear();
    updateUserPresenceStatus.mockClear();
    disconnect.mockClear();
    // 本端实例 ID 的介质是 sessionStorage（写入方 utils/websocket.ts#getOrCreateImTabInstanceId），
    // 与 handleDeviceKick 的读取口径保持一致
    sessionStorage.setItem(IM_TAB_INSTANCE_STORAGE_KEY, 'local-dev');
  });

  it('user_status 更新 presence 与 online', () => {
    const ok = dispatchRealtimePayload({ type: 'user_status', userId: 'u9', status: 'busy' }, { currentUserId: 'u1' });
    expect(ok).toBe(true);
    expect(updateUserOnlineStatus).toHaveBeenCalledWith(expect.objectContaining({ userId: 'u9', status: 'online' }));
    expect(updateUserPresenceStatus).toHaveBeenCalledWith(expect.objectContaining({ userId: 'u9', status: 'busy' }));
  });

  it('device_kick 本端匹配则断开', async () => {
    handleDeviceKick({ type: 'device_kick', userId: 'u1', deviceId: 'local-dev' }, 'u1');
    await Promise.resolve();
    await new Promise(r => setTimeout(r, 0));
    expect(disconnect).toHaveBeenCalled();
  });

  it('device_kick 非本端不断开', async () => {
    handleDeviceKick({ type: 'device_kick', userId: 'u1', deviceId: 'other-dev' }, 'u1');
    await Promise.resolve();
    await new Promise(r => setTimeout(r, 0));
    expect(disconnect).not.toHaveBeenCalled();
  });

  it('device_kick 其他用户忽略', async () => {
    handleDeviceKick({ type: 'device_kick', userId: 'u2', deviceId: 'local-dev' }, 'u1');
    await Promise.resolve();
    expect(disconnect).not.toHaveBeenCalled();
  });
});
