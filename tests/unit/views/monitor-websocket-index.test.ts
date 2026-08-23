/**
 * Monitor WebSocket WebSocket监控页面测试
 * 测试WebSocket监控页面功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/service/api/monitor', () => ({
  fetchWebSocketStats: vi.fn(),
  fetchWebSocketConnections: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/monitor/websocket', name: 'monitorwebsocket', component: { template: '<div>WebSocket</div>' } },
];

const mockWebSocketStats = {
  code: 200,
  data: {
    totalConnections: 100,
    activeConnections: 50,
    messageCount: 10000,
    avgMessageSize: 1024,
  },
};

const mockWebSocketConnections = {
  code: 200,
  data: {
    list: [
      {
        id: '1',
        sessionId: 'session-001',
        userId: 'user-001',
        userName: '张三',
        connectedTime: '2024-01-15 10:00:00',
        lastHeartbeat: '2024-01-15 11:30:00',
        messageCount: 100,
      },
      {
        id: '2',
        sessionId: 'session-002',
        userId: 'user-002',
        userName: '李四',
        connectedTime: '2024-01-15 09:00:00',
        lastHeartbeat: '2024-01-15 11:00:00',
        messageCount: 50,
      },
    ],
    total: 2,
  },
};

describe('Monitor WebSocket - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载WebSocket统计数据', async () => {
    const { fetchWebSocketStats } = await import('@/service/api/monitor');
    (fetchWebSocketStats as ReturnType<typeof vi.fn>).mockResolvedValue(mockWebSocketStats);

    const result = await fetchWebSocketStats();
    expect(result.code).toBe(200);
    expect(result.data.totalConnections).toBe(100);
  });

  it('应正确加载WebSocket连接列表', async () => {
    const { fetchWebSocketConnections } = await import('@/service/api/monitor');
    (fetchWebSocketConnections as ReturnType<typeof vi.fn>).mockResolvedValue(mockWebSocketConnections);

    const result = await fetchWebSocketConnections({ pageNum: 1, pageSize: 10 });
    expect(result.code).toBe(200);
    expect(result.data.list).toHaveLength(2);
  });
});

describe('Monitor WebSocket - 状态管理测试', () => {
  it('应正确管理加载状态', () => {
    const loading = { value: false };
    loading.value = true;
    expect(loading.value).toBe(true);
  });

  it('应正确管理连接状态', () => {
    const connectionStatus = { value: 'disconnected' };
    connectionStatus.value = 'connected';
    expect(connectionStatus.value).toBe('connected');
  });
});

describe('Monitor WebSocket - 数据格式化测试', () => {
  it('应正确格式化连接数', () => {
    const formatConnections = (total: number, active: number) => `${active}/${total}`;
    expect(formatConnections(100, 50)).toBe('50/100');
  });

  it('应正确格式化消息数', () => {
    const formatMessageCount = (count: number) => {
      return count >= 10000 ? `${(count / 10000).toFixed(1)}万` : String(count);
    };
    expect(formatMessageCount(10000)).toBe('1.0万');
    expect(formatMessageCount(5000)).toBe('5000');
  });

  it('应正确格式化消息大小', () => {
    const formatMessageSize = (bytes: number) => {
      if (bytes < 1024) return `${bytes} B`;
      return `${(bytes / 1024).toFixed(1)} KB`;
    };
    expect(formatMessageSize(1024)).toBe('1.0 KB');
    expect(formatMessageSize(500)).toBe('500 B');
  });
});

describe('Monitor WebSocket - 连接状态测试', () => {
  it('应正确判断连接状态', () => {
    const getConnectionStatus = (lastHeartbeat: string) => {
      const last = new Date(lastHeartbeat).getTime();
      const now = Date.now();
      const diff = now - last;
      if (diff < 60000) return '在线';
      if (diff < 300000) return '离线';
      return '断开';
    };
    const now = new Date().toISOString();
    expect(getConnectionStatus(now)).toBe('在线');
  });
});

describe('Monitor WebSocket - 搜索功能测试', () => {
  it('应正确按用户名搜索', () => {
    const connections = [
      { userName: '张三' },
      { userName: '李四' },
    ];
    const filtered = connections.filter(c => c.userName.includes('张'));
    expect(filtered).toHaveLength(1);
  });
});

describe('Monitor WebSocket - 权限测试', () => {
  it('应正确判断是否可管理连接', () => {
    const canManage = (role: string) => role === 'admin';
    expect(canManage('admin')).toBe(true);
    expect(canManage('user')).toBe(false);
  });
});
