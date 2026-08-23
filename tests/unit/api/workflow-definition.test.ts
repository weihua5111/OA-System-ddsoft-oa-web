/**
 * 流程定义 API 测试
 * @description 测试 workflow/definition.ts 中的所有 API 方法
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

// 导入被测试的 API 函数
import {
  fetchDefinitionList,
  fetchDefinitionDetail,
  fetchDefinitionXml,
  fetchDefinitionImage,
  fetchSuspendDefinition,
  fetchActivateDefinition,
  fetchDeleteDefinition,
  fetchConvertDefinition,
  fetchAllDefinitions,
  fetchDefinitionCount,
  fetchDefinitionExtDetail,
  fetchSaveDefinitionExt,
} from '@/service/api/workflow/definition';

const BASE_URL = '/api';

// 创建 axios mock 实例
let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchDefinitionList - 获取流程定义列表', () => {
  it('should return definition list successfully', async () => {
    const mockData = {
      list: [
        { id: '1', name: '请假流程', key: 'leave', version: 1 },
        { id: '2', name: '报销流程', key: 'expense', version: 1 },
      ],
      total: 2,
      pageNum: 1,
      pageSize: 20,
    };

    mock.onGet(`${BASE_URL}/workflow/definition/list`).reply(200, mockData);

    const result = await fetchDefinitionList({ pageNum: 1, pageSize: 20 });
    expect(result.data).toEqual(mockData);
  });

  it('should handle empty list', async () => {
    const mockData = { list: [], total: 0, pageNum: 1, pageSize: 20 };

    mock.onGet(`${BASE_URL}/workflow/definition/list`).reply(200, mockData);

    const result = await fetchDefinitionList();
    expect(result.data.list).toHaveLength(0);
    expect(result.data.total).toBe(0);
  });

  it('should pass query parameters correctly', async () => {
    const params = { keyword: 'test', categoryId: 'cat1', status: '1' };
    mock.onGet(`${BASE_URL}/workflow/definition/list`, { params }).reply(200, { list: [], total: 0 });

    await fetchDefinitionList(params);
    expect(mock.history.get.length).toBeGreaterThan(0);
  });

  it('should handle API error gracefully', async () => {
    mock.onGet(`${BASE_URL}/workflow/definition/list`).reply(500, 'Server error');

    await expect(fetchDefinitionList()).rejects.toThrow();
  });
});

describe('fetchDefinitionDetail - 获取流程定义详情', () => {
  it('should return definition detail successfully', async () => {
    const mockData = {
      id: '1',
      name: '请假流程',
      key: 'leave',
      version: 1,
      deploymentId: 'deploy-1',
    };

    mock.onGet(`${BASE_URL}/workflow/definition/1`).reply(200, mockData);

    const result = await fetchDefinitionDetail('1');
    expect(result.data).toEqual(mockData);
  });

  it('should handle 404 error', async () => {
    mock.onGet(`${BASE_URL}/workflow/definition/999`).reply(404, 'Not found');

    await expect(fetchDefinitionDetail('999')).rejects.toThrow();
  });

  it('should pass id correctly', async () => {
    mock.onGet(`${BASE_URL}/workflow/definition/def-123`).reply(200, {});

    await fetchDefinitionDetail('def-123');
    expect(mock.history.get[0].url).toContain('/workflow/definition/def-123');
  });
});

describe('fetchDefinitionXml - 获取流程定义XML', () => {
  it('should return XML content successfully', async () => {
    const mockXml = '<?xml version="1.0"?><bpmn/>';
    mock.onGet(`${BASE_URL}/workflow/definition/1/xml`).reply(200, mockXml);

    const result = await fetchDefinitionXml('1');
    expect(result.data).toBe(mockXml);
  });
});

describe('fetchDefinitionImage - 获取流程图数据', () => {
  it('should return blob image data', async () => {
    const blobData = new Blob(['image'], { type: 'image/png' });
    mock.onGet(`${BASE_URL}/workflow/definition/1/image`).reply(200, blobData);

    const result = await fetchDefinitionImage('1');
    expect(result.data).toBeInstanceOf(Blob);
  });
});

describe('fetchSuspendDefinition - 挂起流程定义', () => {
  it('should suspend definition successfully', async () => {
    mock.onPut(`${BASE_URL}/workflow/definition/1/suspend`).reply(200);

    await expect(fetchSuspendDefinition('1')).resolves.toBeDefined();
  });

  it('should handle suspend error', async () => {
    mock.onPut(`${BASE_URL}/workflow/definition/1/suspend`).reply(403, 'Forbidden');

    await expect(fetchSuspendDefinition('1')).rejects.toThrow();
  });
});

describe('fetchActivateDefinition - 激活流程定义', () => {
  it('should activate definition successfully', async () => {
    mock.onPut(`${BASE_URL}/workflow/definition/1/activate`).reply(200);

    await expect(fetchActivateDefinition('1')).resolves.toBeDefined();
  });
});

describe('fetchDeleteDefinition - 删除流程定义', () => {
  it('should delete definition successfully', async () => {
    mock.onDelete(`${BASE_URL}/workflow/definition/1`).reply(200);

    await expect(fetchDeleteDefinition('1')).resolves.toBeDefined();
  });

  it('should delete with cascade option', async () => {
    mock.onDelete(`${BASE_URL}/workflow/definition/1`, { params: { cascade: true } }).reply(200);

    await fetchDeleteDefinition('1', true);
    expect(mock.history.delete[0].params).toEqual({ cascade: true });
  });

  it('should delete without cascade when not provided', async () => {
    mock.onDelete(`${BASE_URL}/workflow/definition/1`).reply(200);

    await fetchDeleteDefinition('1');
    expect(mock.history.delete[0].params).toBeUndefined();
  });
});

describe('fetchConvertDefinition - 转换流程定义', () => {
  it('should convert definition successfully', async () => {
    const mockData = { definitionId: 'def-new-1' };
    mock.onPost(`${BASE_URL}/workflow/definition/convert/model-123`).reply(200, mockData);

    const result = await fetchConvertDefinition('model-123');
    expect(result.data).toEqual(mockData);
  });
});

describe('fetchAllDefinitions - 获取所有流程定义', () => {
  it('should return all definitions', async () => {
    const mockData = [
      { id: '1', name: '流程1' },
      { id: '2', name: '流程2' },
    ];
    mock.onGet(`${BASE_URL}/workflow/definition/all`).reply(200, mockData);

    const result = await fetchAllDefinitions();
    expect(result.data).toEqual(mockData);
  });
});

describe('fetchDefinitionCount - 获取流程定义数量统计', () => {
  it('should return count statistics', async () => {
    const mockData = { total: 10, active: 8, suspended: 2 };
    mock.onGet(`${BASE_URL}/workflow/definition/count`).reply(200, mockData);

    const result = await fetchDefinitionCount();
    expect(result.data).toEqual(mockData);
  });

  it('should pass categoryId parameter', async () => {
    mock.onGet(`${BASE_URL}/workflow/definition/count`, { params: { categoryId: 'cat-1' } }).reply(200, {});

    await fetchDefinitionCount({ categoryId: 'cat-1' });
  });
});

describe('fetchDefinitionExtDetail - 获取流程定义扩展详情', () => {
  it('should return extension detail', async () => {
    const mockData = { definitionId: '1', icon: 'icon1', color: '#fff' };
    mock.onGet(`${BASE_URL}/workflow/definition/1/ext`).reply(200, mockData);

    const result = await fetchDefinitionExtDetail('1');
    expect(result.data).toEqual(mockData);
  });
});

describe('fetchSaveDefinitionExt - 保存流程定义扩展信息', () => {
  it('should save extension successfully', async () => {
    mock.onPut(`${BASE_URL}/workflow/definition/ext`).reply(200);

    const data = { definitionId: '1', icon: 'icon1', color: '#fff' };
    await expect(fetchSaveDefinitionExt(data)).resolves.toBeDefined();
  });

  it('should send correct data', async () => {
    mock.onPut(`${BASE_URL}/workflow/definition/ext`).reply(200, (_, config) => config.data);

    const data = { definitionId: '1', formId: 'form-1' };
    await fetchSaveDefinitionExt(data);
    expect(mock.history.put[0].data).toBeDefined();
  });
});
