/**
 * OSS配置和字典数据 API 测试
 * @description 测试 system/oss-config.ts 和 system/dict-data.ts 中的所有 API 方法
 */
import axios from 'axios';
import { beforeEach, describe, expect, it } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import {
  fetchBatchDeleteOssConfig,
  fetchCreateOssConfig,
  fetchGetOssConfigList,
  fetchUpdateOssConfig,
  fetchUpdateOssConfigStatus
} from '@/service/api/system/oss-config';
import {
  fetchBatchDeleteDictData,
  fetchCreateDictData,
  fetchGetDictDataList,
  fetchUpdateDictData
} from '@/service/api/system/dict-data';

const BASE_URL = '/api';
let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('OSS配置管理', () => {
  it('fetchGetOssConfigList - 获取OSS配置列表', async () => {
    const mockData = [{ id: '1', provider: 'aliyun', bucket: 'bucket-1' }];
    mock.onGet(`${BASE_URL}/resource/oss/config/list`).reply(200, mockData);
    const result = await fetchGetOssConfigList();
    expect(result.data).toHaveLength(1);
  });

  it('fetchCreateOssConfig - 创建OSS配置', async () => {
    mock.onPost(`${BASE_URL}/resource/oss/config`).reply(200, { id: 'new-id' });
    const result = await fetchCreateOssConfig({
      provider: 'aliyun',
      accessKey: 'key',
      secretKey: 'secret',
      bucket: 'my-bucket'
    });
    expect(result.data.id).toBe('new-id');
  });

  it('fetchUpdateOssConfig - 更新OSS配置', async () => {
    mock.onPut(`${BASE_URL}/resource/oss/config`).reply(200, true);
    const result = await fetchUpdateOssConfig({ id: '1', provider: 'qiniu' });
    expect(result.data).toBe(true);
  });

  it('fetchBatchDeleteOssConfig - 批量删除OSS配置', async () => {
    mock.onDelete(`${BASE_URL}/resource/oss/config/1,2,3`).reply(200, true);
    const result = await fetchBatchDeleteOssConfig(['1', '2', '3']);
    expect(result.data).toBe(true);
  });

  it('fetchUpdateOssConfigStatus - 更新OSS配置状态', async () => {
    mock.onPut(`${BASE_URL}/resource/oss/config/changeStatus`).reply(200, true);
    const result = await fetchUpdateOssConfigStatus({ id: '1', status: '0' });
    expect(result.data).toBe(true);
  });
});

describe('字典数据管理', () => {
  it('fetchGetDictDataList - 获取字典数据列表', async () => {
    const mockData = [{ dictCode: '1', dictLabel: '是', dictValue: '1', dictType: 'sys_yes_no' }];
    mock.onGet(`${BASE_URL}/system/dict/data/list`).reply(200, mockData);
    const result = await fetchGetDictDataList();
    expect(result.data).toHaveLength(1);
  });

  it('fetchCreateDictData - 创建字典数据', async () => {
    mock.onPost(`${BASE_URL}/system/dict/data`).reply(200, { dictCode: 'new-code' });
    const result = await fetchCreateDictData({ dictLabel: '新增', dictValue: '99', dictType: 'sys_custom' });
    expect(result.data.dictCode).toBe('new-code');
  });

  it('fetchUpdateDictData - 更新字典数据', async () => {
    mock.onPut(`${BASE_URL}/system/dict/data`).reply(200, true);
    const result = await fetchUpdateDictData({ dictCode: '1', dictLabel: '已更新' });
    expect(result.data).toBe(true);
  });

  it('fetchBatchDeleteDictData - 批量删除字典数据', async () => {
    mock.onDelete(`${BASE_URL}/system/dict/data/1,2,3`).reply(200, true);
    const result = await fetchBatchDeleteDictData(['1', '2', '3']);
    expect(result.data).toBe(true);
  });
});
