/**
 * 数据库管理 API 测试
 * @description 测试 database.ts 中的所有 API 方法
 */
import axios from 'axios';
import { beforeEach, describe, expect, it } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import {
  fetchClearSqlHistory,
  fetchConnectionDetail,
  fetchConnectionList,
  fetchDatabaseInfo,
  fetchDatabaseList,
  fetchDeleteConnection,
  fetchDeleteSqlHistory,
  fetchEnabledConnections,
  fetchExecuteQuery,
  fetchExecuteSql,
  fetchExplainSql,
  fetchExportCsv,
  fetchExportExcel,
  fetchFailedSqlHistory,
  fetchFormatSql,
  fetchSaveConnection,
  fetchSchemaList,
  fetchSetDefaultConnection,
  fetchSqlHistory,
  fetchSqlLogHistory,
  fetchTableColumns,
  fetchTableDDL,
  fetchTableIndexes,
  fetchTableList,
  fetchTablePreview,
  fetchTableStructure,
  fetchTestConnectionById,
  fetchTestNewConnection,
  fetchUpdateConnection,
  fetchUpdateConnectionStatus,
  fetchUserSqlHistory
} from '@/service/api/database';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('数据库连接管理 API', () => {
  describe('fetchConnectionList', () => {
    it('应返回连接列表', async () => {
      const mockData = {
        records: [{ id: 1, name: '连接1' }],
        total: 1,
        pageNo: 1,
        pageSize: 10
      };
      mock.onGet(`${BASE_URL}/database/conn/list`).reply(200, mockData);
      const result = await fetchConnectionList({ pageNo: 1, pageSize: 10 });
      expect(result.data.records).toHaveLength(1);
    });

    it('应发送分页参数', async () => {
      mock.onGet(`${BASE_URL}/database/conn/list`).reply(200, { records: [], total: 0 });
      await fetchConnectionList({ pageNo: 2, pageSize: 20 });
      expect(mock.history.get[0].params.pageNo).toBe(2);
    });

    it('应处理空数据', async () => {
      mock.onGet(`${BASE_URL}/database/conn/list`).reply(200, { records: [], total: 0 });
      const result = await fetchConnectionList({});
      expect(result.data.records).toHaveLength(0);
    });
  });

  describe('fetchEnabledConnections', () => {
    it('应返回启用的连接列表', async () => {
      const mockData = [
        { id: 1, name: '启用连接1' },
        { id: 2, name: '启用连接2' }
      ];
      mock.onGet(`${BASE_URL}/database/conn/enabled`).reply(200, mockData);
      const result = await fetchEnabledConnections();
      expect(result.data).toHaveLength(2);
    });

    it('应处理 API 错误', async () => {
      mock.onGet(`${BASE_URL}/database/conn/enabled`).reply(500, 'Server error');
      await expect(fetchEnabledConnections()).rejects.toThrow();
    });
  });

  describe('fetchConnectionDetail', () => {
    it('应返回连接详情', async () => {
      const mockData = { id: 1, name: '连接详情', host: 'localhost', port: 5432 };
      mock.onGet(`${BASE_URL}/database/conn/1`).reply(200, mockData);
      const result = await fetchConnectionDetail(1);
      expect(result.data.name).toBe('连接详情');
    });

    it('应支持字符串类型ID', async () => {
      mock.onGet(`${BASE_URL}/database/conn/conn-123`).reply(200, { id: 'conn-123' });
      const result = await fetchConnectionDetail('conn-123');
      expect(result.data.id).toBe('conn-123');
    });

    it('应处理 404 错误', async () => {
      mock.onGet(`${BASE_URL}/database/conn/999`).reply(404, 'Not found');
      await expect(fetchConnectionDetail(999)).rejects.toThrow();
    });
  });

  describe('fetchDatabaseInfo', () => {
    it('应返回数据库信息', async () => {
      const mockData = { name: 'flowable', version: 'PostgreSQL 15', charset: 'UTF8' };
      mock.onGet(`${BASE_URL}/database/conn/1/info`).reply(200, mockData);
      const result = await fetchDatabaseInfo(1);
      expect(result.data.name).toBe('flowable');
    });
  });

  describe('fetchSaveConnection', () => {
    it('应成功保存连接', async () => {
      mock.onPost(`${BASE_URL}/database/conn`).reply(200, { id: 1 });
      const result = await fetchSaveConnection({ name: '新连接', host: 'localhost' });
      expect(result.data.id).toBe(1);
    });

    it('应发送正确的连接数据', async () => {
      mock.onPost(`${BASE_URL}/database/conn`).reply(200, { id: 1 });
      await fetchSaveConnection({ name: '测试连接', port: 5432 });
      expect(mock.history.post[0].data.name).toBe('测试连接');
    });
  });

  describe('fetchUpdateConnection', () => {
    it('应成功更新连接', async () => {
      mock.onPut(`${BASE_URL}/database/conn/1`).reply(200);
      await expect(fetchUpdateConnection(1, { name: '更新连接' })).resolves.toBeDefined();
    });

    it('应传递正确的连接ID', async () => {
      mock.onPut(`${BASE_URL}/database/conn/conn-123`).reply(200);
      await fetchUpdateConnection('conn-123', { name: '更新' });
      expect(mock.history.put[0].url).toContain('conn-123');
    });
  });

  describe('fetchDeleteConnection', () => {
    it('应成功删除连接', async () => {
      mock.onDelete(`${BASE_URL}/database/conn/1`).reply(200);
      await expect(fetchDeleteConnection(1)).resolves.toBeDefined();
    });

    it('应处理删除失败', async () => {
      mock.onDelete(`${BASE_URL}/database/conn/999`).reply(404, 'Not found');
      await expect(fetchDeleteConnection(999)).rejects.toThrow();
    });
  });

  describe('fetchTestConnectionById', () => {
    it('应成功测试连接', async () => {
      const mockData = { success: true, message: '连接成功' };
      mock.onPut(`${BASE_URL}/database/conn/1/test`).reply(200, mockData);
      const result = await fetchTestConnectionById(1);
      expect(result.data.success).toBe(true);
    });
  });

  describe('fetchTestNewConnection', () => {
    it('应成功测试新连接', async () => {
      const mockData = { success: true, message: '连接成功' };
      mock.onPost(`${BASE_URL}/database/conn/test`).reply(200, mockData);
      const result = await fetchTestNewConnection({ host: 'localhost', port: 5432 });
      expect(result.data.success).toBe(true);
    });
  });

  describe('fetchSetDefaultConnection', () => {
    it('应成功设为默认连接', async () => {
      mock.onPut(`${BASE_URL}/database/conn/1/default`).reply(200);
      await expect(fetchSetDefaultConnection(1)).resolves.toBeDefined();
    });
  });

  describe('fetchUpdateConnectionStatus', () => {
    it('应成功更新连接状态', async () => {
      mock.onPut(`${BASE_URL}/database/conn/1/status`).reply(200);
      await expect(fetchUpdateConnectionStatus(1, 1)).resolves.toBeDefined();
    });

    it('应传递状态参数', async () => {
      mock.onPut(`${BASE_URL}/database/conn/1/status`).reply(200);
      await fetchUpdateConnectionStatus(1, 0);
      expect(mock.history.put[0].params.status).toBe(0);
    });
  });
});

describe('SQL执行 API', () => {
  describe('fetchExecuteSql', () => {
    it('应成功执行SQL', async () => {
      const mockData = { columns: ['id', 'name'], rows: [[1, '测试']], total: 1 };
      mock.onPost(`${BASE_URL}/database/sql/execute`).reply(200, mockData);
      const result = await fetchExecuteSql({ connectionId: 1, sql: 'SELECT * FROM test' });
      expect(result.data.rows).toHaveLength(1);
    });

    it('应发送SQL语句', async () => {
      mock.onPost(`${BASE_URL}/database/sql/execute`).reply(200, { columns: [], rows: [] });
      await fetchExecuteSql({ connectionId: 1, sql: 'DELETE FROM test' });
      expect(mock.history.post[0].data.sql).toBe('DELETE FROM test');
    });
  });

  describe('fetchExecuteQuery', () => {
    it('应成功执行查询', async () => {
      const mockData = { columns: ['id'], rows: [[1]], total: 1 };
      mock.onPost(`${BASE_URL}/database/sql/query`).reply(200, mockData);
      const result = await fetchExecuteQuery(1, 'SELECT id FROM test');
      expect(result.data.rows).toHaveLength(1);
    });

    it('应传递连接ID和SQL', async () => {
      mock.onPost(`${BASE_URL}/database/sql/query`).reply(200, { columns: [], rows: [] });
      await fetchExecuteQuery(1, 'SELECT * FROM users');
      expect(mock.history.post[0].params.connectionId).toBe(1);
    });
  });

  describe('fetchExplainSql', () => {
    it('应成功获取执行计划', async () => {
      const mockData = { columns: ['QUERY PLAN'], rows: [['Seq Scan on test']] };
      mock.onPost(`${BASE_URL}/database/sql/explain`).reply(200, mockData);
      const result = await fetchExplainSql(1, 'SELECT * FROM test');
      expect(result.data).toBeDefined();
    });
  });

  describe('fetchFormatSql', () => {
    it('应成功格式化SQL', async () => {
      const mockData = 'SELECT id, name FROM users';
      mock.onGet(`${BASE_URL}/database/sql/format`).reply(200, mockData);
      const result = await fetchFormatSql('select id,name from users');
      expect(result.data).toContain('SELECT');
    });

    it('应发送SQL参数', async () => {
      mock.onGet(`${BASE_URL}/database/sql/format`).reply(200, '');
      await fetchFormatSql('select*from test');
      expect(mock.history.get[0].params.sql).toBe('select*from test');
    });
  });

  describe('fetchDatabaseList', () => {
    it('应返回数据库列表', async () => {
      const mockData = ['flowable', 'postgres'];
      mock.onGet(`${BASE_URL}/database/sql/databases`).reply(200, mockData);
      const result = await fetchDatabaseList(1);
      expect(result.data).toHaveLength(2);
    });
  });

  describe('fetchSchemaList', () => {
    it('应返回Schema列表', async () => {
      const mockData = ['public', 'information_schema'];
      mock.onGet(`${BASE_URL}/database/sql/schemas`).reply(200, mockData);
      const result = await fetchSchemaList(1);
      expect(result.data).toHaveLength(2);
    });
  });
});

describe('表管理 API', () => {
  describe('fetchTableList', () => {
    it('应返回表列表', async () => {
      const mockData = [{ tableName: 'users' }, { tableName: 'orders' }];
      mock.onGet(`${BASE_URL}/database/sql/tables`).reply(200, mockData);
      const result = await fetchTableList({ connectionId: 1 });
      expect(result.data).toHaveLength(2);
    });

    it('应传递连接ID', async () => {
      mock.onGet(`${BASE_URL}/database/sql/tables`).reply(200, []);
      await fetchTableList({ connectionId: 1, schema: 'public' });
      expect(mock.history.get[0].params.connectionId).toBe(1);
    });
  });

  describe('fetchTableColumns', () => {
    it('应返回表字段信息', async () => {
      const mockData = [
        { columnName: 'id', dataType: 'integer' },
        { columnName: 'name', dataType: 'varchar' }
      ];
      mock.onGet(`${BASE_URL}/database/sql/tables/users/columns`).reply(200, mockData);
      const result = await fetchTableColumns(1, 'users');
      expect(result.data).toHaveLength(2);
    });
  });

  describe('fetchTableIndexes', () => {
    it('应返回表索引信息', async () => {
      const mockData = [{ indexName: 'idx_users_id', columns: ['id'] }];
      mock.onGet(`${BASE_URL}/database/sql/tables/users/indexes`).reply(200, mockData);
      const result = await fetchTableIndexes(1, 'users');
      expect(result.data).toHaveLength(1);
    });
  });

  describe('fetchTableDDL', () => {
    it('应返回建表DDL', async () => {
      const mockData = 'CREATE TABLE users (id integer NOT NULL);';
      mock.onGet(`${BASE_URL}/database/sql/tables/users/DDL`).reply(200, mockData);
      const result = await fetchTableDDL(1, 'users');
      expect(result.data).toContain('CREATE TABLE');
    });
  });

  describe('fetchTableStructure', () => {
    it('应返回表结构', async () => {
      mock.onGet(`${BASE_URL}/database/sql/tables/users/columns`).reply(200, [{ columnName: 'id' }]);
      mock.onGet(`${BASE_URL}/database/sql/tables/users/indexes`).reply(200, [{ indexName: 'idx_id' }]);
      const result = await fetchTableStructure({ connectionId: 1, tableName: 'users' });
      expect(result.tableName).toBe('users');
    });
  });

  describe('fetchTablePreview', () => {
    it('应返回表数据预览', async () => {
      const mockData = { columns: ['id', 'name'], rows: [[1, '测试']], total: 1 };
      mock.onPost(`${BASE_URL}/database/sql/query`).reply(200, mockData);
      const result = await fetchTablePreview({ connectionId: 1, tableName: 'users' });
      expect(result.columns).toHaveLength(2);
    });
  });
});

describe('SQL历史 API', () => {
  describe('fetchSqlHistory', () => {
    it('应返回SQL历史', async () => {
      const mockData = [{ id: '1', sql: 'SELECT * FROM users', createTime: '2024-01-01' }];
      mock.onGet(`${BASE_URL}/database/sql/history`).reply(200, mockData);
      const result = await fetchSqlHistory({ connectionId: 1 });
      expect(result.data).toHaveLength(1);
    });
  });

  describe('fetchUserSqlHistory', () => {
    it('应返回用户SQL历史', async () => {
      const mockData = [{ id: '1', sql: 'SELECT 1' }];
      mock.onGet(`${BASE_URL}/database/sql/history/user`).reply(200, mockData);
      const result = await fetchUserSqlHistory(50);
      expect(result.data).toHaveLength(1);
    });

    it('应传递limit参数', async () => {
      mock.onGet(`${BASE_URL}/database/sql/history/user`).reply(200, []);
      await fetchUserSqlHistory(100);
      expect(mock.history.get[0].params.limit).toBe(100);
    });
  });

  describe('fetchSqlLogHistory', () => {
    it('应返回SQL日志历史', async () => {
      const mockData = [{ id: '1', sql: 'SELECT * FROM logs' }];
      mock.onGet(`${BASE_URL}/database/log/history`).reply(200, mockData);
      const result = await fetchSqlLogHistory({ limit: 20 });
      expect(result.data).toHaveLength(1);
    });
  });

  describe('fetchFailedSqlHistory', () => {
    it('应返回失败的SQL历史', async () => {
      const mockData = [{ id: '1', sql: 'ERROR SQL' }];
      mock.onGet(`${BASE_URL}/database/log/failed`).reply(200, mockData);
      const result = await fetchFailedSqlHistory(10);
      expect(result.data).toHaveLength(1);
    });
  });

  describe('fetchClearSqlHistory', () => {
    it('应成功清空SQL历史', async () => {
      mock.onDelete(`${BASE_URL}/database/log/clean`).reply(200);
      await expect(fetchClearSqlHistory(1)).resolves.toBeDefined();
    });

    it('应传递连接ID参数', async () => {
      mock.onDelete(`${BASE_URL}/database/log/clean`).reply(200);
      await fetchClearSqlHistory(1);
      expect(mock.history.delete[0].params.connectionId).toBe(1);
    });
  });

  describe('fetchDeleteSqlHistory', () => {
    it('应成功删除单条历史记录', async () => {
      mock.onDelete(`${BASE_URL}/database/log/hist-1`).reply(200);
      await expect(fetchDeleteSqlHistory('hist-1')).resolves.toBeDefined();
    });
  });
});

describe('数据导出 API', () => {
  describe('fetchExportExcel', () => {
    it('应成功导出Excel', async () => {
      const blobData = new Blob(['Excel数据'], { type: 'application/vnd.ms-excel' });
      mock.onPost(`${BASE_URL}/database/export/excel`).reply(200, blobData);
      const result = await fetchExportExcel({ connectionId: 1, sql: 'SELECT * FROM users' });
      expect(result).resolves.toBeDefined();
    });

    it('应发送导出数据', async () => {
      const blobData = new Blob([''], { type: 'application/vnd.ms-excel' });
      mock.onPost(`${BASE_URL}/database/export/excel`).reply(200, blobData);
      await fetchExportExcel({ connectionId: 1, sql: 'SELECT * FROM test', fileName: '导出.xlsx' });
      expect(mock.history.post[0].data.connectionId).toBe(1);
    });
  });

  describe('fetchExportCsv', () => {
    it('应成功导出CSV', async () => {
      const blobData = new Blob(['id,name\n1,测试'], { type: 'text/csv' });
      mock.onPost(`${BASE_URL}/database/export/csv`).reply(200, blobData);
      const result = await fetchExportCsv({ connectionId: 1, sql: 'SELECT * FROM users' });
      expect(result).resolves.toBeDefined();
    });
  });
});
