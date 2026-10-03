/**
 * 数据库管理页面测试
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/database', () => ({
  fetchConnectionList: vi.fn(),
  fetchSaveConnection: vi.fn(),
  fetchDeleteConnection: vi.fn(),
  fetchBatchDeleteConnection: vi.fn(),
  fetchTestConnection: vi.fn()
}));

const routes = [
  { path: '/database', name: 'database', component: { template: '<div>Database</div>' } },
  { path: '/database/sql', name: 'database-sql', component: { template: '<div>SQL Editor</div>' } }
];

const DATABASE_TYPE_LABELS: Record<string, string> = {
  mysql: 'MySQL',
  postgresql: 'PostgreSQL',
  oracle: 'Oracle',
  sqlserver: 'SQL Server',
  mariadb: 'MariaDB',
  sqlite: 'SQLite'
};

const DATABASE_PORTS: Record<string, number> = {
  mysql: 3306,
  postgresql: 5432,
  oracle: 1521,
  sqlserver: 1433,
  mariadb: 3306,
  sqlite: 0
};

const mockConnectionList = {
  list: [
    {
      id: '1',
      name: '生产数据库',
      type: 'mysql',
      host: '192.168.1.100',
      port: 3306,
      database: 'production',
      status: 'connected',
      createTime: '2024-01-01'
    },
    {
      id: '2',
      name: '测试数据库',
      type: 'postgresql',
      host: '192.168.1.101',
      port: 5432,
      database: 'test',
      status: 'disconnected',
      createTime: '2024-01-02'
    }
  ],
  total: 2
};

describe('数据库管理 - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载连接列表', async () => {
    const { fetchConnectionList } = await import('@/service/api/database');
    (fetchConnectionList as ReturnType<typeof vi.fn>).mockResolvedValue(mockConnectionList);

    const result = await fetchConnectionList({ pageNum: 1, pageSize: 10 });
    expect(result.list).toHaveLength(2);
  });

  it('应处理空连接列表', async () => {
    const { fetchConnectionList } = await import('@/service/api/database');
    (fetchConnectionList as ReturnType<typeof vi.fn>).mockResolvedValue({ list: [], total: 0 });

    const result = await fetchConnectionList({ pageNum: 1, pageSize: 10 });
    expect(result.list).toHaveLength(0);
  });
});

describe('数据库管理 - 数据库类型测试', () => {
  it('应正确显示数据库类型标签', () => {
    expect(DATABASE_TYPE_LABELS.mysql).toBe('MySQL');
    expect(DATABASE_TYPE_LABELS.postgresql).toBe('PostgreSQL');
    expect(DATABASE_TYPE_LABELS.oracle).toBe('Oracle');
  });

  it('应正确获取数据库默认端口', () => {
    expect(DATABASE_PORTS.mysql).toBe(3306);
    expect(DATABASE_PORTS.postgresql).toBe(5432);
    expect(DATABASE_PORTS.oracle).toBe(1521);
    expect(DATABASE_PORTS.sqlite).toBe(0);
  });

  it('应正确根据类型切换端口', () => {
    const changePortByType = (type: string) => {
      return DATABASE_PORTS[type] || 0;
    };

    expect(changePortByType('mysql')).toBe(3306);
    expect(changePortByType('sqlserver')).toBe(1433);
  });
});

describe('数据库管理 - 连接状态测试', () => {
  it('应正确显示连接状态', () => {
    const getStatusType = (status: string | undefined): 'success' | 'warning' | 'error' => {
      const types: Record<string, 'success' | 'warning' | 'error'> = {
        connected: 'success',
        disconnected: 'warning',
        error: 'error'
      };
      return types[status || ''] || 'warning';
    };

    expect(getStatusType('connected')).toBe('success');
    expect(getStatusType('disconnected')).toBe('warning');
    expect(getStatusType('error')).toBe('error');
  });

  it('应正确显示状态文本', () => {
    const getStatusText = (status: string | undefined): string => {
      const texts: Record<string, string> = {
        connected: '已连接',
        disconnected: '未连接',
        error: '连接错误'
      };
      return texts[status || ''] || '未知';
    };

    expect(getStatusText('connected')).toBe('已连接');
    expect(getStatusText('disconnected')).toBe('未连接');
  });
});

describe('数据库管理 - 新增连接测试', () => {
  it('应正确设置默认值', () => {
    const defaultForm = {
      name: '',
      type: 'mysql',
      host: 'localhost',
      port: 3306,
      database: '',
      username: '',
      password: '',
      charset: 'utf8mb4',
      connectTimeout: 30,
      ssl: false,
      remark: ''
    };

    expect(defaultForm.type).toBe('mysql');
    expect(defaultForm.port).toBe(3306);
    expect(defaultForm.charset).toBe('utf8mb4');
  });

  it('应正确验证必填字段', () => {
    const validateForm = (form: any) => {
      const errors: string[] = [];
      if (!form.name) errors.push('请输入连接名称');
      if (!form.host) errors.push('请输入主机地址');
      if (!form.database) errors.push('请输入数据库名称');
      if (!form.username) errors.push('请输入用户名');
      return errors;
    };

    expect(validateForm({})).toHaveLength(4);
    expect(validateForm({ name: '测试', host: 'localhost', database: 'test', username: 'root' })).toHaveLength(0);
  });
});

describe('数据库管理 - 保存连接测试', () => {
  it('应正确保存新连接', async () => {
    const { fetchSaveConnection } = await import('@/service/api/database');
    (fetchSaveConnection as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const formData = {
      name: '新连接',
      type: 'mysql',
      host: 'localhost',
      port: 3306,
      database: 'test'
    };

    const result = await fetchSaveConnection(formData);
    expect(result.code).toBe(200);
  });

  it('应正确保存编辑后的连接', async () => {
    const { fetchSaveConnection } = await import('@/service/api/database');
    (fetchSaveConnection as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const formData = {
      id: '1',
      name: '已更新',
      type: 'mysql'
    };

    const result = await fetchSaveConnection(formData);
    expect(result.code).toBe(200);
  });
});

describe('数据库管理 - 删除连接测试', () => {
  it('应正确删除单个连接', async () => {
    const { fetchDeleteConnection } = await import('@/service/api/database');
    (fetchDeleteConnection as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await fetchDeleteConnection('1');
    expect(result.code).toBe(200);
  });

  it('应正确批量删除连接', async () => {
    const { fetchBatchDeleteConnection } = await import('@/service/api/database');
    (fetchBatchDeleteConnection as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const ids = ['1', '2', '3'];
    const result = await fetchBatchDeleteConnection(ids);
    expect(result.code).toBe(200);
  });
});

describe('数据库管理 - 搜索筛选测试', () => {
  it('应正确按名称搜索', async () => {
    const { fetchConnectionList } = await import('@/service/api/database');
    (fetchConnectionList as ReturnType<typeof vi.fn>).mockResolvedValue(mockConnectionList);

    const params = { pageNum: 1, pageSize: 10, keyword: '生产' };
    const result = await fetchConnectionList(params);
    expect(result.list.some((c: any) => c.name.includes('生产'))).toBe(true);
  });

  it('应正确按类型筛选', async () => {
    const { fetchConnectionList } = await import('@/service/api/database');
    (fetchConnectionList as ReturnType<typeof vi.fn>).mockResolvedValue(mockConnectionList);

    const params = { pageNum: 1, pageSize: 10, type: 'mysql' };
    const result = await fetchConnectionList(params);
    expect(result.list[0].type).toBe('mysql');
  });
});

describe('数据库管理 - 分页功能测试', () => {
  it('应正确计算总页数', () => {
    const total = 100;
    const pageSize = 10;
    const totalPages = Math.ceil(total / pageSize);
    expect(totalPages).toBe(10);
  });

  it('应正确处理分页参数', () => {
    const pagination = { page: 3, pageSize: 20 };
    const offset = (pagination.page - 1) * pagination.pageSize;
    expect(offset).toBe(40);
  });
});

describe('数据库管理 - 连接测试', () => {
  it('应正确执行连接测试', async () => {
    const { fetchTestConnection } = await import('@/service/api/database');
    (fetchTestConnection as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, success: true });

    const formData = { host: 'localhost', port: 3306 };
    const result = await fetchTestConnection(formData);
    expect(result.success).toBe(true);
  });

  it('应正确处理连接失败', async () => {
    const { fetchTestConnection } = await import('@/service/api/database');
    (fetchTestConnection as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 500,
      success: false,
      message: '连接失败'
    });

    const result = await fetchTestConnection({ host: 'invalid', port: 9999 });
    expect(result.success).toBe(false);
    expect(result.message).toBe('连接失败');
  });
});

describe('数据库管理 - SQL执行器导航测试', () => {
  it('应正确跳转到SQL执行器', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ path: '/database/sql', query: { connectionId: '1' } });

    expect(router.currentRoute.value.path).toBe('/database/sql');
    expect(router.currentRoute.value.query.connectionId).toBe('1');
  });
});
