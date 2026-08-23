/**
 * 代码生成 API 测试
 * @description 测试 modules/tool/gen.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchGetGenTableList,
  fetchImportGenTable,
  fetchUpdateGenTable,
  fetchGetGenTableInfo,
  fetchBatchDeleteGenTable,
  fetchGetGenDataNames,
  fetchGetGenDbList,
  fetchSynchGenDbList,
  fetchGetGenPreview,
  fetchGenCode,
  fetchBatchGenCode,
} from '@/service/api/tool/gen';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchGetGenTableList - 查询代码生成列表', () => {
  it('should return gen table list with pagination', async () => {
    const mockData = {
      rows: [
        { tableId: 1, tableName: 'sys_user', tableComment: '用户表', className: 'SysUser' },
        { tableId: 2, tableName: 'sys_role', tableComment: '角色表', className: 'SysRole' },
      ],
      total: 10,
    };
    mock.onGet(`${BASE_URL}/tool/gen/list`).reply(200, mockData);

    const result = await fetchGetGenTableList({ pageNum: 1, pageSize: 10 });
    expect(result.data.rows).toHaveLength(2);
    expect(result.data.total).toBe(10);
  });

  it('should pass search parameters', async () => {
    mock.onGet(`${BASE_URL}/tool/gen/list`).reply(200, { rows: [], total: 0 });

    await fetchGetGenTableList({ tableName: 'user', tableComment: '用户' });
    expect(mock.history.get[0].params.tableName).toBe('user');
  });
});

describe('fetchImportGenTable - 导入表结构', () => {
  it('should import tables successfully', async () => {
    mock.onPost(`${BASE_URL}/tool/gen/importTable`).reply(200, true);

    const tables = ['sys_user', 'sys_role'];
    const result = await fetchImportGenTable(tables, 'master');
    expect(result.data).toBe(true);
  });

  it('should join tables with comma', async () => {
    mock.onPost(`${BASE_URL}/tool/gen/importTable`).reply(200, true);

    await fetchImportGenTable(['table1', 'table2', 'table3'], 'test_db');
    expect(mock.history.post[0].params.tables).toBe('table1,table2,table3');
    expect(mock.history.post[0].params.dataName).toBe('test_db');
  });

  it('should handle single table import', async () => {
    mock.onPost(`${BASE_URL}/tool/gen/importTable`).reply(200, true);

    await fetchImportGenTable(['single_table'], 'default_db');
    expect(mock.history.post[0].params.tables).toBe('single_table');
  });
});

describe('fetchUpdateGenTable - 修改代码生成', () => {
  it('should update gen table successfully', async () => {
    mock.onPut(`${BASE_URL}/tool/gen`).reply(200, true);

    const data = {
      tableId: 1,
      tableName: 'sys_user',
      tableComment: '用户表',
      className: 'SysUser',
      functionName: '用户管理',
      businessName: 'system',
      moduleName: 'system',
      packageName: 'com.ruoyi',
      functionAuthor: 'admin',
    };
    const result = await fetchUpdateGenTable(data);
    expect(result.data).toBe(true);
  });

  it('should send PUT request with data', async () => {
    mock.onPut(`${BASE_URL}/tool/gen`).reply(200, true);

    const data = { tableId: 1, tableComment: '更新后的注释' };
    await fetchUpdateGenTable(data);
    expect(mock.history.put[0].data).toBeDefined();
    expect(JSON.parse(mock.history.put[0].data)).toMatchObject({ tableId: 1 });
  });
});

describe('fetchGetGenTableInfo - 获取代码生成信息', () => {
  it('should return gen table info', async () => {
    const mockData = {
      info: {
        tableId: 1,
        tableName: 'sys_user',
        tableComment: '用户表',
        className: 'SysUser',
      },
      rows: [
        { columnName: 'user_id', columnComment: '用户ID', dataType: 'bigint' },
        { columnName: 'user_name', columnComment: '用户名', dataType: 'varchar' },
      ],
    };
    mock.onGet(`${BASE_URL}/tool/gen/1`).reply(200, mockData);

    const result = await fetchGetGenTableInfo(1);
    expect(result.data.info.tableName).toBe('sys_user');
    expect(result.data.rows).toHaveLength(2);
  });

  it('should handle string tableId', async () => {
    const mockData = { info: { tableId: 'str-123' }, rows: [] };
    mock.onGet(`${BASE_URL}/tool/gen/str-123`).reply(200, mockData);

    const result = await fetchGetGenTableInfo('str-123');
    expect(result.data.info.tableId).toBe('str-123');
  });
});

describe('fetchBatchDeleteGenTable - 批量删除代码生成', () => {
  it('should delete gen tables successfully', async () => {
    mock.onDelete(`${BASE_URL}/tool/gen/1,2,3`).reply(200, true);

    const result = await fetchBatchDeleteGenTable([1, 2, 3]);
    expect(result.data).toBe(true);
  });

  it('should join tableIds with comma', async () => {
    mock.onDelete(`${BASE_URL}/tool/gen/100,200,300`).reply(200, true);

    await fetchBatchDeleteGenTable([100, 200, 300]);
    expect(mock.history.delete[0].url).toContain('100,200,300');
  });

  it('should handle single table delete', async () => {
    mock.onDelete(`${BASE_URL}/tool/gen/999`).reply(200, true);

    await fetchBatchDeleteGenTable([999]);
    expect(mock.history.delete[0].url).toBe(`${BASE_URL}/tool/gen/999`);
  });
});

describe('fetchGetGenDataNames - 查询数据源名称列表', () => {
  it('should return data source names', async () => {
    const mockData = ['master', 'slave', 'test_db'];
    mock.onGet(`${BASE_URL}/tool/gen/getDataNames`).reply(200, mockData);

    const result = await fetchGetGenDataNames();
    expect(result.data).toHaveLength(3);
    expect(result.data).toContain('master');
  });

  it('should return empty array when no data sources', async () => {
    mock.onGet(`${BASE_URL}/tool/gen/getDataNames`).reply(200, []);

    const result = await fetchGetGenDataNames();
    expect(result.data).toHaveLength(0);
  });
});

describe('fetchGetGenDbList - 查询数据库列表', () => {
  it('should return database table list', async () => {
    const mockData = {
      rows: [
        { tableName: 'sys_user', tableComment: '用户表', dataRows: 100 },
        { tableName: 'sys_role', tableComment: '角色表', dataRows: 50 },
      ],
      total: 20,
    };
    mock.onGet(`${BASE_URL}/tool/gen/db/list`).reply(200, mockData);

    const result = await fetchGetGenDbList();
    expect(result.data.rows).toHaveLength(2);
  });

  it('should pass filter parameters', async () => {
    mock.onGet(`${BASE_URL}/tool/gen/db/list`).reply(200, { rows: [], total: 0 });

    await fetchGetGenDbList({ tableName: 'sys', dataName: 'master' });
    expect(mock.history.get[0].params.tableName).toBe('sys');
    expect(mock.history.get[0].params.dataName).toBe('master');
  });
});

describe('fetchSynchGenDbList - 同步数据库', () => {
  it('should synch database successfully', async () => {
    const mockData = {
      rows: [{ columnName: 'id', columnComment: 'ID', dataType: 'bigint' }],
      total: 5,
    };
    mock.onGet(`${BASE_URL}/tool/gen/synchDb/1`).reply(200, mockData);

    const result = await fetchSynchGenDbList(1);
    expect(result.data.rows).toHaveLength(1);
  });

  it('should handle string tableId', async () => {
    mock.onGet(`${BASE_URL}/tool/gen/synchDb/str-id`).reply(200, { rows: [], total: 0 });

    const result = await fetchSynchGenDbList('str-id');
    expect(result.data.rows).toHaveLength(0);
  });
});

describe('fetchGetGenPreview - 预览代码', () => {
  it('should return code preview data', async () => {
    const mockData = {
      'Entity.java': 'public class SysUser {}',
      'Mapper.java': 'public interface SysUserMapper {}',
      'Service.java': 'public interface SysUserService {}',
      'Controller.java': '@RestController public class SysUserController {}',
    };
    mock.onGet(`${BASE_URL}/tool/gen/preview/1`).reply(200, mockData);

    const result = await fetchGetGenPreview(1);
    expect(result.data['Entity.java']).toBeDefined();
    expect(result.data['Controller.java']).toContain('SysUserController');
  });

  it('should handle string tableId', async () => {
    mock.onGet(`${BASE_URL}/tool/gen/preview/tbl-123`).reply(200, {});

    await fetchGetGenPreview('tbl-123');
    expect(mock.history.get[0].url).toContain('tbl-123');
  });
});

describe('fetchGenCode - 生成代码（自定义路径）', () => {
  it('should generate code successfully', async () => {
    const mockData = {
      rows: [{ fileName: 'SysUser.java', filePath: '/gen/java/SysUser.java' }],
      total: 1,
    };
    mock.onGet(`${BASE_URL}/tool/gen/genCode/1`).reply(200, mockData);

    const result = await fetchGenCode(1);
    expect(result.data.rows).toHaveLength(1);
  });

  it('should handle string tableId', async () => {
    mock.onGet(`${BASE_URL}/tool/gen/genCode/tbl-new`).reply(200, { rows: [], total: 0 });

    await fetchGenCode('tbl-new');
    expect(mock.history.get[0].url).toContain('tbl-new');
  });
});

describe('fetchBatchGenCode - 批量生成代码', () => {
  it('should batch generate code successfully', async () => {
    const mockData = {
      rows: [
        { fileName: 'SysUser.java', filePath: '/gen/java/SysUser.java' },
        { fileName: 'SysRole.java', filePath: '/gen/java/SysRole.java' },
      ],
      total: 2,
    };
    mock.onGet(`${BASE_URL}/tool/gen/genCode/`).reply(200, mockData);

    const result = await fetchBatchGenCode([1, 2]);
    expect(result.data.rows).toHaveLength(2);
  });

  it('should join tableIds with comma in params', async () => {
    mock.onGet(`${BASE_URL}/tool/gen/genCode/`).reply(200, { rows: [], total: 0 });

    await fetchBatchGenCode([10, 20, 30]);
    expect(mock.history.get[0].params.tableIdStr).toBe('10,20,30');
  });

  it('should handle single table batch generation', async () => {
    mock.onGet(`${BASE_URL}/tool/gen/genCode/`).reply(200, { rows: [], total: 0 });

    await fetchBatchGenCode([5]);
    expect(mock.history.get[0].params.tableIdStr).toBe('5');
  });

  it('should handle string tableIds', async () => {
    mock.onGet(`${BASE_URL}/tool/gen/genCode/`).reply(200, { rows: [], total: 0 });

    await fetchBatchGenCode(['str-1', 'str-2']);
    expect(mock.history.get[0].params.tableIdStr).toBe('str-1,str-2');
  });
});
