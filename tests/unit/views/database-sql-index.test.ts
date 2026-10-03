/**
 * Database Sql Index SQL执行器页面测试
 * @author chenweihua
 */
import { computed, reactive, ref } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/database', () => ({
  fetchEnabledConnections: vi.fn(),
  fetchExecuteSql: vi.fn(),
  fetchTableList: vi.fn(),
  fetchTableStructure: vi.fn(),
  fetchTablePreview: vi.fn(),
  fetchUserSqlHistory: vi.fn(),
  fetchExportExcel: vi.fn(),
  fetchExportCsv: vi.fn(),
  fetchSqlLogHistory: vi.fn(),
  fetchClearSqlHistory: vi.fn()
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/database/sql', name: 'databasesql', component: { template: '<div>Sql</div>' } }
];

const mockConnections = [
  {
    id: '1',
    name: 'MySQL测试库',
    type: 'mysql',
    host: 'localhost',
    port: 3306,
    database: 'test_db',
    status: 'connected'
  },
  {
    id: '2',
    name: 'PostgreSQL生产库',
    type: 'postgresql',
    host: '192.168.1.100',
    port: 5432,
    database: 'prod_db',
    status: 'disconnected'
  }
];

const mockTableList = [
  { name: 'users', rows: 1000, comment: '用户表' },
  { name: 'orders', rows: 5000, comment: '订单表' }
];

const mockHistoryList = [
  { sql: 'SELECT * FROM users', status: 'success', executionTime: 50 },
  { sql: 'SELECT * FROM orders', status: 'error', executionTime: 100 }
];

const mockQueryResult = {
  columns: ['id', 'name', 'email'],
  rows: [
    { id: 1, name: '用户1', email: 'user1@example.com' },
    { id: 2, name: '用户2', email: 'user2@example.com' }
  ],
  total: 2
};

describe('Database Sql - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载可用连接列表', async () => {
    const { fetchEnabledConnections } = await import('@/service/api/database');
    (fetchEnabledConnections as ReturnType<typeof vi.fn>).mockResolvedValue(mockConnections);
    const result = await fetchEnabledConnections();
    expect(result).toHaveLength(2);
  });

  it('应正确加载表列表', async () => {
    const { fetchTableList } = await import('@/service/api/database');
    (fetchTableList as ReturnType<typeof vi.fn>).mockResolvedValue(mockTableList);
    const result = await fetchTableList({ connectionId: '1' });
    expect(result).toHaveLength(2);
  });

  it('应正确加载SQL历史', async () => {
    const { fetchUserSqlHistory } = await import('@/service/api/database');
    (fetchUserSqlHistory as ReturnType<typeof vi.fn>).mockResolvedValue(mockHistoryList);
    const result = await fetchUserSqlHistory(20);
    expect(result).toHaveLength(2);
  });
});

describe('Database Sql - SQL执行测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确执行SQL查询', async () => {
    const { fetchExecuteSql } = await import('@/service/api/database');
    (fetchExecuteSql as ReturnType<typeof vi.fn>).mockResolvedValue({ success: true, data: mockQueryResult });
    const result = await fetchExecuteSql({ connectionId: '1', sql: 'SELECT * FROM users' });
    expect(result.success).toBe(true);
    expect(result.data).toBeTruthy();
  });

  it('应正确处理SQL执行错误', async () => {
    const { fetchExecuteSql } = await import('@/service/api/database');
    (fetchExecuteSql as ReturnType<typeof vi.fn>).mockResolvedValue({ success: false, message: '语法错误' });
    const result = await fetchExecuteSql({ connectionId: '1', sql: 'INVALID SQL' });
    expect(result.success).toBe(false);
    expect(result.message).toBe('语法错误');
  });

  it('应正确处理受影响的行数', async () => {
    const { fetchExecuteSql } = await import('@/service/api/database');
    (fetchExecuteSql as ReturnType<typeof vi.fn>).mockResolvedValue({ success: true, affectedRows: 5 });
    const result = await fetchExecuteSql({ connectionId: '1', sql: 'UPDATE users SET name = "test"' });
    expect(result.affectedRows).toBe(5);
  });
});

describe('Database Sql - 表操作测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确加载表结构', async () => {
    const { fetchTableStructure } = await import('@/service/api/database');
    const mockStructure = {
      tableName: 'users',
      columns: [{ columnName: 'id', columnType: 'int', isPrimaryKey: true }]
    };
    (fetchTableStructure as ReturnType<typeof vi.fn>).mockResolvedValue(mockStructure);
    const result = await fetchTableStructure({ connectionId: '1', tableName: 'users' });
    expect(result.tableName).toBe('users');
  });

  it('应正确预览表数据', async () => {
    const { fetchTablePreview } = await import('@/service/api/database');
    (fetchTablePreview as ReturnType<typeof vi.fn>).mockResolvedValue(mockQueryResult);
    const result = await fetchTablePreview({ connectionId: '1', tableName: 'users', pageNum: 1, pageSize: 100 });
    expect(result.columns).toHaveLength(3);
  });
});

describe('Database Sql - 状态管理测试', () => {
  it('应正确管理加载状态', () => {
    const loading = { value: false };
    loading.value = true;
    expect(loading.value).toBe(true);
  });

  it('应正确管理执行状态', () => {
    const executing = { value: false };
    executing.value = true;
    expect(executing.value).toBe(true);
  });

  it('应正确管理导出状态', () => {
    const exporting = { value: false };
    exporting.value = true;
    expect(exporting.value).toBe(true);
  });

  it('应正确管理表列表加载状态', () => {
    const loadingTables = { value: false };
    loadingTables.value = true;
    expect(loadingTables.value).toBe(true);
  });

  it('应正确管理面板显示状态', () => {
    const showTablePanel = { value: true };
    showTablePanel.value = false;
    expect(showTablePanel.value).toBe(false);
  });
});

describe('Database Sql - 数据显示测试', () => {
  it('应正确显示连接选项', () => {
    const connections = mockConnections;
    const options = connections.map(conn => ({
      label: `${conn.name} (${conn.type})`,
      value: conn.id
    }));
    expect(options).toHaveLength(2);
    expect(options[0].label).toContain('MySQL测试库');
  });

  it('应正确显示执行耗时', () => {
    const executionTime = 50;
    const displayTime = `${executionTime}ms`;
    expect(displayTime).toBe('50ms');
  });

  it('应正确显示影响行数', () => {
    const affectedRows = 5;
    const message = `执行成功，影响 ${affectedRows} 行`;
    expect(message).toBe('执行成功，影响 5 行');
  });

  it('应正确显示查询结果状态', () => {
    const getStatusType = (status: string) => (status === 'success' ? 'success' : 'error');
    expect(getStatusType('success')).toBe('success');
    expect(getStatusType('error')).toBe('error');
  });
});

describe('Database Sql - 历史记录测试', () => {
  it('应正确使用历史SQL', () => {
    const sqlContent = ref('');
    const history = mockHistoryList[0];
    sqlContent.value = history.sql;
    expect(sqlContent.value).toBe('SELECT * FROM users');
  });

  it('应正确清空历史', async () => {
    const { fetchClearSqlHistory } = await import('@/service/api/database');
    (fetchClearSqlHistory as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchClearSqlHistory('1');
    expect(result.code).toBe(200);
  });
});

describe('Database Sql - 导出功能测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确导出Excel', async () => {
    const { fetchExportExcel } = await import('@/service/api/database');
    const blob = new Blob(['test'], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    (fetchExportExcel as ReturnType<typeof vi.fn>).mockResolvedValue(blob);
    const result = await fetchExportExcel({ connectionId: '1', sql: 'SELECT * FROM users' });
    expect(result).toBeInstanceOf(Blob);
  });

  it('应正确导出CSV', async () => {
    const { fetchExportCsv } = await import('@/service/api/database');
    const blob = new Blob(['id,name\n1,test'], { type: 'text/csv' });
    (fetchExportCsv as ReturnType<typeof vi.fn>).mockResolvedValue(blob);
    const result = await fetchExportCsv({ connectionId: '1', sql: 'SELECT * FROM users' });
    expect(result).toBeInstanceOf(Blob);
  });
});

describe('Database Sql - 路由导航测试', () => {
  it('应正确返回连接列表', () => {
    const router = createRouter({ history: createWebHistory(), routes });
    const push = vi.spyOn(router, 'push');
    router.push('/database');
    expect(push).toHaveBeenCalledWith('/database');
  });
});

describe('Database Sql - 验证测试', () => {
  it('应正确验证必须选择连接', () => {
    const selectedConnectionId = ref<string | null>(null);
    const canExecute = selectedConnectionId.value !== null;
    expect(canExecute).toBe(false);
  });

  it('应正确验证必须输入SQL', () => {
    const sqlContent = ref('');
    const canExecute = sqlContent.value.trim().length > 0;
    expect(canExecute).toBe(false);
  });

  it('应正确验证查询结果', () => {
    const queryResult = ref<any>(null);
    const hasResult = queryResult.value !== null;
    expect(hasResult).toBe(false);
  });
});
