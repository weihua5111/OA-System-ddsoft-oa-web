/**
 * WebSocket 工具测试
 * 测试 src/utils/websocket.ts 中所有导出函数
 *
 * 策略：使用 vi.hoisted 将 mock 函数引用与模块代码在同一次评估中绑定，
 *       避免 createStorage 在模块加载时读到未 mock 的 localStorage。
 *       mock @vueuse/core、@/store/modules/notice、window.$notification。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

// ==================== Hoisted mock 函数 ====================
// vi.hoisted 确保这些引用在 @/utils/websocket（含 @/utils/storage）加载时已绑定
const { mockAddNotice, mockUseWebSocket, mockNotificationCreate, mockLocalStgGet } = vi.hoisted(() => {
  const mockAddNotice = vi.fn();
  const mockUseWebSocket = vi.fn();
  const mockNotificationCreate = vi.fn();
  const mockLocalStgGet = vi.fn((key: string) => {
    if (key === 'token') return '"mock-token-12345"';
    return null;
  });
  return { mockAddNotice, mockUseWebSocket, mockNotificationCreate, mockLocalStgGet };
});

// ==================== Mock 依赖模块 ====================
vi.mock('@vueuse/core', () => ({
  useWebSocket: (...args: any[]) => mockUseWebSocket(...args),
}));

vi.mock('@/store/modules/notice', () => ({
  default: () => ({ addNotice: mockAddNotice }),
}));

vi.mock('@/utils/storage', () => ({
  localStg: {
    get: (...args: any[]) => mockLocalStgGet(...args),
  },
}));

Object.defineProperty(window, '$notification', {
  value: { create: mockNotificationCreate },
  writable: true,
  configurable: true,
});

// ==================== 导入真实模块（createStorage 初始化时 mock 已就绪） ====================
const { initWebSocket } = await import('@/utils/websocket');

describe('utils/websocket', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseWebSocket.mockReturnValue({});
    mockAddNotice.mockClear();
    mockNotificationCreate.mockClear();
    // 重置 localStg.get 默认行为
    mockLocalStgGet.mockImplementation((key: string) => {
      if (key === 'token') return '"mock-token-12345"';
      return null;
    });
    // 重置 env
    const prev = (import.meta as any).env.VITE_APP_WEBSOCKET;
    (import.meta as any).env.VITE_APP_WEBSOCKET = prev || 'Y';
  });

  describe('initWebSocket', () => {
    it('WebSocket 未启用（VITE_APP_WEBSOCKET=N）时应直接返回', () => {
      const prev = (import.meta as any).env.VITE_APP_WEBSOCKET;
      (import.meta as any).env.VITE_APP_WEBSOCKET = 'N';
      mockUseWebSocket.mockClear();
      initWebSocket('ws://example.com/ws');
      expect(mockUseWebSocket).not.toHaveBeenCalled();
      (import.meta as any).env.VITE_APP_WEBSOCKET = prev;
    });

    it('无 token 时应直接返回不调用 useWebSocket', () => {
      mockLocalStgGet.mockReturnValue(null);
      mockUseWebSocket.mockClear();
      initWebSocket('ws://example.com/ws');
      expect(mockUseWebSocket).not.toHaveBeenCalled();
    });

    it('正常情况应调用 useWebSocket', () => {
      initWebSocket('ws://example.com/ws');
      expect(mockUseWebSocket).toHaveBeenCalled();
    });

    it('URL 应包含 Authorization Bearer Token', () => {
      initWebSocket('ws://example.com/ws');
      const callUrl = mockUseWebSocket.mock.calls[0][0] as string;
      expect(callUrl).toContain('Authorization=Bearer');
    });

    it('URL 应包含 clientid 参数', () => {
      initWebSocket('ws://example.com/ws');
      const callUrl = mockUseWebSocket.mock.calls[0][0] as string;
      expect(callUrl).toContain('clientid=');
    });

    it('应传递 autoReconnect 配置', () => {
      initWebSocket('ws://example.com/ws');
      const options = mockUseWebSocket.mock.calls[0][1];
      expect(options.autoReconnect).toMatchObject({ retries: 3, delay: 1000 });
    });

    it('autoReconnect.onFailed 应为函数', () => {
      initWebSocket('ws://example.com/ws');
      const options = mockUseWebSocket.mock.calls[0][1];
      expect(typeof options.autoReconnect.onFailed).toBe('function');
    });

    it('onFailed 回调执行时应调用 console.warn', () => {
      initWebSocket('ws://example.com/ws');
      const options = mockUseWebSocket.mock.calls[0][1];
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      options.autoReconnect.onFailed();
      expect(warnSpy).toHaveBeenCalledWith('WebSocket 重连失败');
      warnSpy.mockRestore();
    });

    it('应传递 heartbeat 配置', () => {
      initWebSocket('ws://example.com/ws');
      const options = mockUseWebSocket.mock.calls[0][1];
      expect(options.heartbeat).toMatchObject({
        message: JSON.stringify({ type: 'ping' }),
        interval: 10000,
        pongTimeout: 2000,
      });
    });

    it('应传递 onConnected 回调', () => {
      initWebSocket('ws://example.com/ws');
      const options = mockUseWebSocket.mock.calls[0][1];
      expect(typeof options.onConnected).toBe('function');
    });

    it('onConnected 回调执行时应调用 console.log', () => {
      initWebSocket('ws://example.com/ws');
      const options = mockUseWebSocket.mock.calls[0][1];
      const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
      options.onConnected();
      expect(logSpy).toHaveBeenCalledWith('WebSocket 已经连接');
      logSpy.mockRestore();
    });

    it('应传递 onDisconnected 回调', () => {
      initWebSocket('ws://example.com/ws');
      const options = mockUseWebSocket.mock.calls[0][1];
      expect(typeof options.onDisconnected).toBe('function');
    });

    it('onDisconnected 回调执行时应调用 console.warn', () => {
      initWebSocket('ws://example.com/ws');
      const options = mockUseWebSocket.mock.calls[0][1];
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      options.onDisconnected();
      expect(warnSpy).toHaveBeenCalledWith('WebSocket 已经断开连接');
      warnSpy.mockRestore();
    });

    it('应传递 onMessage 回调', () => {
      initWebSocket('ws://example.com/ws');
      const options = mockUseWebSocket.mock.calls[0][1];
      expect(typeof options.onMessage).toBe('function');
    });

    describe('onMessage 回调行为', () => {
      it('收到非 ping 消息时应添加通知', () => {
        initWebSocket('ws://example.com/ws');
        const options = mockUseWebSocket.mock.calls[0][1];
        options.onMessage(null as any, { data: '业务消息' });
        expect(mockAddNotice).toHaveBeenCalledWith(
          expect.objectContaining({
            message: '业务消息',
            read: false,
            time: expect.any(String),
          })
        );
      });

      it('notice.time 应为字符串格式', () => {
        initWebSocket('ws://example.com/ws');
        const options = mockUseWebSocket.mock.calls[0][1];
        options.onMessage(null as any, { data: 'msg' });
        const call = mockAddNotice.mock.calls[0];
        expect(typeof call[0].time).toBe('string');
      });

      it('data 包含 "ping" 时不应添加通知（indexOf > 0）', () => {
        initWebSocket('ws://example.com/ws');
        const options = mockUseWebSocket.mock.calls[0][1];
        options.onMessage(null as any, { data: 'some ping message here' });
        expect(mockAddNotice).not.toHaveBeenCalled();
      });

      it('data 为 "pingpong" 时不应添加通知', () => {
        initWebSocket('ws://example.com/ws');
        const options = mockUseWebSocket.mock.calls[0][1];
        options.onMessage(null as any, { data: 'pingpong' });
        expect(mockAddNotice).not.toHaveBeenCalled();
      });

      it('data 为空字符串时应添加通知（indexOf 返回 -1）', () => {
        initWebSocket('ws://example.com/ws');
        const options = mockUseWebSocket.mock.calls[0][1];
        options.onMessage(null as any, { data: '' });
        expect(mockAddNotice).toHaveBeenCalled();
      });

      it('data 不含 ping 关键词时应添加通知', () => {
        initWebSocket('ws://example.com/ws');
        const options = mockUseWebSocket.mock.calls[0][1];
        options.onMessage(null as any, { data: '你有新的审批消息' });
        expect(mockAddNotice).toHaveBeenCalled();
      });

      it('应触发桌面通知', () => {
        initWebSocket('ws://example.com/ws');
        const options = mockUseWebSocket.mock.calls[0][1];
        options.onMessage(null as any, { data: '业务消息' });
        expect(mockNotificationCreate).toHaveBeenCalledWith({
          title: '消息',
          content: '业务消息',
          type: 'success',
          duration: 3000,
        });
      });

      it('桌面通知 title 应为"消息"', () => {
        initWebSocket('ws://example.com/ws');
        const options = mockUseWebSocket.mock.calls[0][1];
        options.onMessage(null as any, { data: 'test' });
        expect(mockNotificationCreate).toHaveBeenCalledWith(
          expect.objectContaining({ title: '消息' })
        );
      });

      it('桌面通知 type 应为 success', () => {
        initWebSocket('ws://example.com/ws');
        const options = mockUseWebSocket.mock.calls[0][1];
        options.onMessage(null as any, { data: 'test' });
        expect(mockNotificationCreate).toHaveBeenCalledWith(
          expect.objectContaining({ type: 'success' })
        );
      });

      it('桌面通知 duration 应为 3000ms', () => {
        initWebSocket('ws://example.com/ws');
        const options = mockUseWebSocket.mock.calls[0][1];
        options.onMessage(null as any, { data: 'test' });
        expect(mockNotificationCreate).toHaveBeenCalledWith(
          expect.objectContaining({ duration: 3000 })
        );
      });
    });

    it('多次调用应多次触发 useWebSocket', () => {
      initWebSocket('ws://a.com/ws');
      initWebSocket('ws://b.com/ws');
      expect(mockUseWebSocket).toHaveBeenCalledTimes(2);
    });

    it('不同 URL 应生成不同的 socketUrl', () => {
      initWebSocket('ws://different.com/ws');
      const callUrl = mockUseWebSocket.mock.calls[0][0] as string;
      expect(callUrl).toContain('ws://different.com/ws');
    });
  });
});
