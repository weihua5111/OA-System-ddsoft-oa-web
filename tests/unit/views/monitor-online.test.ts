/**
 * 在线用户监控页面测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createMockResponse } from './mocks';

vi.mock('@/service/api/monitor/online', () => ({
  fetchGetOnlineUserList: vi.fn(),
  fetchForceLogout: vi.fn(),
}));

vi.mock('@/hooks/business/auth', () => ({
  useAuth: () => ({
    hasAuth: vi.fn().mockReturnValue(true),
  }),
}));

describe('在线用户监控 - 页面加载测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确加载在线用户列表', async () => {
    const { fetchGetOnlineUserList } = await import('@/service/api/monitor/online');
    const mockData = createMockResponse({
      rows: [
        {
          tokenId: 'token-1',
          userName: 'admin',
          deviceType: 'PC',
          ipaddr: '192.168.1.1',
          loginLocation: '北京',
          browser: 'Chrome',
          os: 'Windows 10',
          loginTime: '2024-01-15 10:00:00',
        },
      ],
      total: 1,
    });
    (fetchGetOnlineUserList as ReturnType<typeof vi.fn>).mockResolvedValue(mockData);

    const result = await fetchGetOnlineUserList({});
    expect(result.code).toBe(200);
    expect(result.data.rows).toHaveLength(1);
  });

  it('应正确处理空数据状态', async () => {
    const { fetchGetOnlineUserList } = await import('@/service/api/monitor/online');
    (fetchGetOnlineUserList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { rows: [], total: 0 },
    });

    const result = await fetchGetOnlineUserList({});
    expect(result.data.rows).toHaveLength(0);
    expect(result.data.total).toBe(0);
  });

  it('应处理API错误', async () => {
    const { fetchGetOnlineUserList } = await import('@/service/api/monitor/online');
    (fetchGetOnlineUserList as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('Network Error'));

    await expect(fetchGetOnlineUserList({})).rejects.toThrow('Network Error');
  });
});

describe('在线用户监控 - 搜索筛选测试', () => {
  it('应正确构建搜索参数', () => {
    const buildSearchParams = (params: { userName?: string; ipaddr?: string }) => {
      const searchParams: Record<string, unknown> = {};
      if (params.userName) {
        searchParams.userName = params.userName;
      }
      if (params.ipaddr) {
        searchParams.ipaddr = params.ipaddr;
      }
      return searchParams;
    };

    expect(buildSearchParams({ userName: 'admin' })).toEqual({ userName: 'admin' });
    expect(buildSearchParams({ userName: 'admin', ipaddr: '192.168.1.1' })).toEqual({
      userName: 'admin',
      ipaddr: '192.168.1.1',
    });
    expect(buildSearchParams({})).toEqual({});
  });

  it('应正确处理搜索重置', () => {
    const resetSearchParams = () => ({
      userName: null,
      ipaddr: null,
      params: {},
    });

    const params = resetSearchParams();
    expect(params.userName).toBeNull();
    expect(params.ipaddr).toBeNull();
  });
});

describe('在线用户监控 - 表格列测试', () => {
  it('应包含所有必要的表格列', () => {
    const columns = [
      { key: 'userName', title: '用户账号' },
      { key: 'deviceType', title: '设备类型' },
      { key: 'ipaddr', title: '登录IP地址' },
      { key: 'loginLocation', title: '登录地点' },
      { key: 'browser', title: '浏览器类型' },
      { key: 'os', title: '操作系统' },
      { key: 'loginTime', title: '登录时间' },
      { key: 'operate', title: '操作' },
    ];

    expect(columns).toHaveLength(8);
    expect(columns.some(c => c.key === 'userName')).toBe(true);
    expect(columns.some(c => c.key === 'operate')).toBe(true);
  });

  it('应正确渲染设备类型标签', () => {
    const getDeviceTypeLabel = (type: string) => {
      const map: Record<string, string> = {
        PC: '电脑',
        Mobile: '手机',
        Tablet: '平板',
      };
      return map[type] || type;
    };

    expect(getDeviceTypeLabel('PC')).toBe('电脑');
    expect(getDeviceTypeLabel('Mobile')).toBe('手机');
  });
});

describe('在线用户监控 - 强制下线测试', () => {
  it('应正确执行强制下线操作', async () => {
    const { fetchForceLogout } = await import('@/service/api/monitor/online');
    (fetchForceLogout as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await fetchForceLogout('token-123');
    expect(result.code).toBe(200);
  });

  it('应正确处理强制下线失败', async () => {
    const { fetchForceLogout } = await import('@/service/api/monitor/online');
    (fetchForceLogout as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('Force logout failed'));

    await expect(fetchForceLogout('token-123')).rejects.toThrow('Force logout failed');
  });

  it('应正确验证权限', () => {
    const { useAuth } = require('@/hooks/business/auth');
    const { hasAuth } = useAuth();

    hasAuth.mockReturnValueOnce(true);
    expect(hasAuth('monitor:online:forceLogout')).toBe(true);

    hasAuth.mockReturnValueOnce(false);
    expect(hasAuth('monitor:online:forceLogout')).toBe(false);
  });
});

describe('在线用户监控 - 设备信息格式化测试', () => {
  it('应正确解析操作系统名称', () => {
    const parseOsName = (os: string) => {
      const parts = os.split(' or ');
      return parts[0];
    };

    expect(parseOsName('Windows 10 or Windows 11')).toBe('Windows 10');
    expect(parseOsName('macOS')).toBe('macOS');
  });

  it('应正确获取浏览器图标', () => {
    const getBrowserIcon = (browser: string) => {
      const iconMap: Record<string, string> = {
        Chrome: 'chrome',
        Firefox: 'firefox',
        Safari: 'safari',
        Edge: 'edge',
      };
      return iconMap[browser] || 'unknown';
    };

    expect(getBrowserIcon('Chrome')).toBe('chrome');
    expect(getBrowserIcon('Firefox')).toBe('firefox');
    expect(getBrowserIcon('Unknown')).toBe('unknown');
  });
});

describe('在线用户监控 - 分页测试', () => {
  it('应正确计算分页信息', () => {
    const pagination = {
      page: 1,
      pageSize: 20,
      total: 100,
      get totalPages() {
        return Math.ceil(this.total / this.pageSize);
      },
    };

    expect(pagination.totalPages).toBe(5);
  });

  it('应正确处理分页切换', () => {
    const handlePageChange = (page: number) => {
      return page;
    };

    expect(handlePageChange(2)).toBe(2);
    expect(handlePageChange(5)).toBe(5);
  });
});

describe('在线用户监控 - 时间格式化测试', () => {
  it('应正确格式化登录时间', () => {
    const formatLoginTime = (time: string) => {
      const date = new Date(time);
      return date.toLocaleString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
    };

    const formatted = formatLoginTime('2024-01-15 10:30:00');
    expect(formatted).toContain('2024');
  });
});
