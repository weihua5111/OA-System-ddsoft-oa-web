/**
 * 字典管理 API 测试
 * @description 测试 system/dict.ts 中的所有 API 方法
 */
import axios from 'axios';
import { beforeEach, describe, expect, it } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import {
  fetchBatchDeleteDictType,
  fetchCreateDictType,
  fetchGetDictDataByType,
  fetchGetDictTypeList,
  fetchGetDictTypeOption,
  fetchRefreshCache,
  fetchUpdateDictType
} from '@/service/api/system/dict';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchGetDictDataByType - 根据字典类型查询字典数据', () => {
  it('should return dict data list', async () => {
    const mockData = [
      { dictCode: 1, dictLabel: '男', dictValue: '0', cssClass: '' },
      { dictCode: 2, dictLabel: '女', dictValue: '1', cssClass: '' }
    ];
    mock.onGet(`${BASE_URL}/system/dict/data/type/sys_user_sex`).reply(200, mockData);

    const result = await fetchGetDictDataByType('sys_user_sex');
    expect(result.data).toHaveLength(2);
  });

  it('should pass dictType parameter', async () => {
    mock.onGet(`${BASE_URL}/system/dict/data/type/status`).reply(200, []);

    await fetchGetDictDataByType('status');
    expect(mock.history.get[0].url).toContain('status');
  });

  it('should handle empty list', async () => {
    mock.onGet(`${BASE_URL}/system/dict/data/type/empty`).reply(200, []);

    const result = await fetchGetDictDataByType('empty');
    expect(result.data).toHaveLength(0);
  });

  it('should handle API error', async () => {
    mock.onGet(`${BASE_URL}/system/dict/data/type/test`).reply(500, 'Server error');

    await expect(fetchGetDictDataByType('test')).rejects.toThrow();
  });
});

describe('fetchGetDictTypeOption - 获取字典选择框列表', () => {
  it('should return dict type options', async () => {
    const mockData = [
      { dictId: 1, dictName: '用户性别' },
      { dictId: 2, dictName: '用户状态' }
    ];
    mock.onGet(`${BASE_URL}/system/dict/type/optionselect`).reply(200, mockData);

    const result = await fetchGetDictTypeOption();
    expect(result.data).toHaveLength(2);
  });
});

describe('fetchGetDictTypeList - 获取字典类型列表', () => {
  it('should return dict type list with pagination', async () => {
    const mockData = {
      rows: [
        { dictId: 1, dictName: '用户性别', dictType: 'sys_user_sex' },
        { dictId: 2, dictName: '用户状态', dictType: 'sys_normal_disable' }
      ],
      total: 2,
      pageNo: 1,
      pageSize: 10
    };
    mock.onGet(`${BASE_URL}/system/dict/type/list`).reply(200, mockData);

    const result = await fetchGetDictTypeList({ pageNo: 1, pageSize: 10 });
    expect(result.data.rows).toHaveLength(2);
  });

  it('should pass filter parameters', async () => {
    mock.onGet(`${BASE_URL}/system/dict/type/list`).reply(200, { rows: [], total: 0 });

    await fetchGetDictTypeList({ dictName: '性别', status: '0' });
    expect(mock.history.get[0].params.dictName).toBe('性别');
  });
});

describe('fetchCreateDictType - 新增字典类型', () => {
  it('should create dict type successfully', async () => {
    mock.onPost(`${BASE_URL}/system/dict/type`).reply(200, true);

    await expect(
      fetchCreateDictType({
        dictName: '新字典',
        dictType: 'new_dict',
        status: '0'
      })
    ).resolves.toBeDefined();
  });

  it('should send complete data', async () => {
    mock.onPost(`${BASE_URL}/system/dict/type`).reply(200, true);

    await fetchCreateDictType({
      dictName: '完整字典',
      dictType: 'complete_dict',
      cssClass: 'danger',
      listClass: 'default',
      isDefault: 'Y'
    });
    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('fetchUpdateDictType - 修改字典类型', () => {
  it('should update dict type successfully', async () => {
    mock.onPut(`${BASE_URL}/system/dict/type`).reply(200, true);

    await expect(fetchUpdateDictType({ dictId: 1, dictName: '已更新' })).resolves.toBeDefined();
  });

  it('should handle update error', async () => {
    mock.onPut(`${BASE_URL}/system/dict/type`).reply(400, 'Validation failed');

    await expect(fetchUpdateDictType({ dictId: 1, dictName: '' })).rejects.toThrow();
  });
});

describe('fetchBatchDeleteDictType - 批量删除字典类型', () => {
  it('should batch delete successfully', async () => {
    mock.onDelete(`${BASE_URL}/system/dict/type/1,2,3`).reply(200, true);

    await expect(fetchBatchDeleteDictType([1, 2, 3])).resolves.toBeDefined();
  });

  it('should send comma-separated ids', async () => {
    mock.onDelete(`${BASE_URL}/system/dict/type/1,2`).reply(200, true);

    await fetchBatchDeleteDictType(['1', '2']);
    expect(mock.history.delete[0].url).toContain('1,2');
  });
});

describe('fetchRefreshCache - 刷新缓存', () => {
  it('should refresh cache successfully', async () => {
    mock.onDelete(`${BASE_URL}/system/dict/type/refreshCache`).reply(200, true);

    await expect(fetchRefreshCache()).resolves.toBeDefined();
  });
});
