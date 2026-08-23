/**
 * 流程定义 API 测试
 * @description 测试 workflow/definition.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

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
  DefinitionPageQuery,
  DefinitionRecord,
} from '@/service/api/workflow/definition';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 50 });
});

afterEach(() => {
  mock.restore();
});

describe('fetchDefinitionList - 获取流程定义列表', () => {
  it('应正确返回流程定义列表', async () => {
    const mockData = {
      list: [
        { id: 'def-1', name: '请假流程', key: 'leave', version: 1, suspended: false },
        { id: 'def-2', name: '报销流程', key: 'expense', version: 2, suspended: false },
      ],
      total: 2,
      pageNum: 1,
      pageSize: 10,
    };
    mock.onGet(`${BASE_URL}/workflow/definition/list`).reply(200, mockData);

    const result = await fetchDefinitionList({ pageNum: 1, pageSize: 10 });

    expect(result.list).toHaveLength(2);
    expect(result.total).toBe(2);
  });

  it('应支持分页参数', async () => {
    const mockData = { list: [], total: 0, pageNum: 2, pageSize: 20 };
    mock.onGet(`${BASE_URL}/workflow/definition/list`).reply(200, mockData);

    await fetchDefinitionList({ pageNum: 2, pageSize: 20 });

    expect(mock.history.get[0].params.pageNum).toBe(2);
    expect(mock.history.get[0].params.pageSize).toBe(20);
  });

  it('应支持关键词搜索', async () => {
    const mockData = { list: [], total: 0, pageNum: 1, pageSize: 10 };
    mock.onGet(`${BASE_URL}/workflow/definition/list`).reply(200, mockData);

    await fetchDefinitionList({ keyword: '请假' });

    expect(mock.history.get[0].params.keyword).toBe('请假');
  });

  it('应支持分类筛选', async () => {
    const mockData = { list: [], total: 0, pageNum: 1, pageSize: 10 };
    mock.onGet(`${BASE_URL}/workflow/definition/list`).reply(200, mockData);

    await fetchDefinitionList({ categoryId: 'cate-001' });

    expect(mock.history.get[0].params.categoryId).toBe('cate-001');
  });

  it('应处理空数据', async () => {
    const mockData = { list: [], total: 0, pageNum: 1, pageSize: 10 };
    mock.onGet(`${BASE_URL}/workflow/definition/list`).reply(200, mockData);

    const result = await fetchDefinitionList({});

    expect(result.list).toHaveLength(0);
    expect(result.total).toBe(0);
  });

  it('应处理 500 错误', async () => {
    mock.onGet(`${BASE_URL}/workflow/definition/list`).reply(500);

    await expect(fetchDefinitionList({})).rejects.toThrow();
  });
});

describe('fetchDefinitionDetail - 获取流程定义详情', () => {
  it('应正确返回流程定义详情', async () => {
    const mockData = { id: 'def-1', name: '请假流程', key: 'leave', version: 1 };
    mock.onGet(`${BASE_URL}/workflow/definition/def-1`).reply(200, mockData);

    const result = await fetchDefinitionDetail('def-1');

    expect(result.id).toBe('def-1');
    expect(result.name).toBe('请假流程');
  });

  it('应传递正确的ID参数', async () => {
    const mockData = { id: 'def-123', name: '测试流程' };
    mock.onGet(`${BASE_URL}/workflow/definition/def-123`).reply(200, mockData);

    await fetchDefinitionDetail('def-123');

    expect(mock.history.get[0].url).toContain('def-123');
  });

  it('应处理 404 错误', async () => {
    mock.onGet(`${BASE_URL}/workflow/definition/not-exist`).reply(404);

    await expect(fetchDefinitionDetail('not-exist')).rejects.toThrow();
  });

  it('应处理空数据', async () => {
    mock.onGet(`${BASE_URL}/workflow/definition/empty`).reply(200, null);

    const result = await fetchDefinitionDetail('empty');
    expect(result).toBeDefined();
  });
});

describe('fetchDefinitionXml - 获取流程定义XML', () => {
  it('应正确返回流程XML', async () => {
    const mockXml = '<?xml version="1.0"?><bpmn />';
    mock.onGet(`${BASE_URL}/workflow/definition/def-1/xml`).reply(200, mockXml);

    const result = await fetchDefinitionXml('def-1');

    expect(result).toBe(mockXml);
  });

  it('应处理 404 错误', async () => {
    mock.onGet(`${BASE_URL}/workflow/definition/not-exist/xml`).reply(404);

    await expect(fetchDefinitionXml('not-exist')).rejects.toThrow();
  });
});

describe('fetchDefinitionImage - 获取流程图数据', () => {
  it('应正确返回流程图 blob', async () => {
    const blobData = new Blob(['<svg />'], { type: 'image/svg+xml' });
    mock.onGet(`${BASE_URL}/workflow/definition/def-1/image`).reply(200, blobData);

    const result = await fetchDefinitionImage('def-1');

    expect(result).toBeDefined();
  });

  it('应设置 blob 响应类型', async () => {
    const blobData = new Blob([''], { type: 'image/png' });
    mock.onGet(`${BASE_URL}/workflow/definition/def-1/image`).reply(200, blobData);

    await fetchDefinitionImage('def-1');
  });

  it('应处理 404 错误', async () => {
    mock.onGet(`${BASE_URL}/workflow/definition/not-exist/image`).reply(404);

    await expect(fetchDefinitionImage('not-exist')).rejects.toThrow();
  });
});

describe('fetchSuspendDefinition - 挂起流程定义', () => {
  it('应正确挂起流程定义', async () => {
    mock.onPut(`${BASE_URL}/workflow/definition/def-1/suspend`).reply(200, { code: 200 });

    await expect(fetchSuspendDefinition('def-1')).resolves.toBeDefined();
  });

  it('应发送正确的流程ID', async () => {
    mock.onPut(`${BASE_URL}/workflow/definition/def-1/suspend`).reply(200);

    await fetchSuspendDefinition('def-1');

    expect(mock.history.put[0].url).toContain('def-1');
  });

  it('应处理 404 错误', async () => {
    mock.onPut(`${BASE_URL}/workflow/definition/not-exist/suspend`).reply(404);

    await expect(fetchSuspendDefinition('not-exist')).rejects.toThrow();
  });
});

describe('fetchActivateDefinition - 激活流程定义', () => {
  it('应正确激活流程定义', async () => {
    mock.onPut(`${BASE_URL}/workflow/definition/def-1/activate`).reply(200, { code: 200 });

    await expect(fetchActivateDefinition('def-1')).resolves.toBeDefined();
  });

  it('应发送正确的流程ID', async () => {
    mock.onPut(`${BASE_URL}/workflow/definition/def-1/activate`).reply(200);

    await fetchActivateDefinition('def-1');

    expect(mock.history.put[0].url).toContain('def-1');
  });

  it('应处理 404 错误', async () => {
    mock.onPut(`${BASE_URL}/workflow/definition/not-exist/activate`).reply(404);

    await expect(fetchActivateDefinition('not-exist')).rejects.toThrow();
  });
});

describe('fetchDeleteDefinition - 删除流程定义', () => {
  it('应正确删除流程定义', async () => {
    mock.onDelete(`${BASE_URL}/workflow/definition/def-1`).reply(200, { code: 200 });

    await expect(fetchDeleteDefinition('def-1')).resolves.toBeDefined();
  });

  it('应支持级联删除参数', async () => {
    mock.onDelete(new RegExp(`${BASE_URL}/workflow/definition/def-1`)).reply(200);

    await fetchDeleteDefinition('def-1', true);

    expect(mock.history.delete[0].params.cascade).toBe(true);
  });

  it('应处理 404 错误', async () => {
    mock.onDelete(`${BASE_URL}/workflow/definition/not-exist`).reply(404);

    await expect(fetchDeleteDefinition('not-exist')).rejects.toThrow();
  });
});

describe('fetchConvertDefinition - 转换流程定义', () => {
  it('应正确转换流程定义', async () => {
    const mockData = { definitionId: 'def-new-1' };
    mock.onPost(`${BASE_URL}/workflow/definition/convert/model-1`).reply(200, mockData);

    const result = await fetchConvertDefinition('model-1');

    expect(result.definitionId).toBe('def-new-1');
  });

  it('应支持数字类型模型ID', async () => {
    const mockData = { definitionId: 'def-new-2' };
    mock.onPost(`${BASE_URL}/workflow/definition/convert/123`).reply(200, mockData);

    const result = await fetchConvertDefinition(123);

    expect(result.definitionId).toBe('def-new-2');
  });

  it('应处理 404 错误', async () => {
    mock.onPost(`${BASE_URL}/workflow/definition/convert/not-exist`).reply(404);

    await expect(fetchConvertDefinition('not-exist')).rejects.toThrow();
  });
});

describe('fetchAllDefinitions - 获取所有流程定义列表', () => {
  it('应正确返回所有流程定义', async () => {
    const mockData = [
      { id: 'def-1', name: '请假流程' },
      { id: 'def-2', name: '报销流程' },
    ];
    mock.onGet(`${BASE_URL}/workflow/definition/all`).reply(200, mockData);

    const result = await fetchAllDefinitions();

    expect(result).toHaveLength(2);
  });

  it('应处理空数据', async () => {
    mock.onGet(`${BASE_URL}/workflow/definition/all`).reply(200, []);

    const result = await fetchAllDefinitions();

    expect(result).toHaveLength(0);
  });
});

describe('fetchDefinitionCount - 获取流程定义数量统计', () => {
  it('应正确返回数量统计', async () => {
    const mockData = { total: 10, active: 8, suspended: 2 };
    mock.onGet(`${BASE_URL}/workflow/definition/count`).reply(200, mockData);

    const result = await fetchDefinitionCount();

    expect(result.total).toBe(10);
    expect(result.active).toBe(8);
    expect(result.suspended).toBe(2);
  });

  it('应支持分类筛选', async () => {
    const mockData = { total: 5, active: 5, suspended: 0 };
    mock.onGet(`${BASE_URL}/workflow/definition/count`).reply(200, mockData);

    await fetchDefinitionCount({ categoryId: 'cate-001' });

    expect(mock.history.get[0].params.categoryId).toBe('cate-001');
  });

  it('应处理空数据', async () => {
    const mockData = { total: 0, active: 0, suspended: 0 };
    mock.onGet(`${BASE_URL}/workflow/definition/count`).reply(200, mockData);

    const result = await fetchDefinitionCount();

    expect(result.total).toBe(0);
  });
});

describe('fetchDefinitionExtDetail - 获取流程定义扩展详情', () => {
  it('应正确返回扩展详情', async () => {
    const mockData = { id: 'def-1', icon: 'icon-1', color: '#ff0000', formId: 'form-1' };
    mock.onGet(`${BASE_URL}/workflow/definition/def-1/ext`).reply(200, mockData);

    const result = await fetchDefinitionExtDetail('def-1');

    expect(result.id).toBe('def-1');
    expect(result.icon).toBe('icon-1');
  });

  it('应处理 404 错误', async () => {
    mock.onGet(`${BASE_URL}/workflow/definition/not-exist/ext`).reply(404);

    await expect(fetchDefinitionExtDetail('not-exist')).rejects.toThrow();
  });
});

describe('fetchSaveDefinitionExt - 保存流程定义扩展信息', () => {
  it('应正确保存扩展信息', async () => {
    mock.onPut(`${BASE_URL}/workflow/definition/ext`).reply(200, { code: 200 });

    await expect(fetchSaveDefinitionExt({ definitionId: 'def-1', icon: 'icon-1' })).resolves.toBeDefined();
  });

  it('应发送完整数据', async () => {
    mock.onPut(`${BASE_URL}/workflow/definition/ext`).reply(200);

    await fetchSaveDefinitionExt({
      definitionId: 'def-1',
      icon: 'icon-new',
      color: '#00ff00',
      defaultUrgency: 'urgent',
      formId: 'form-2',
      externalUse: true,
    });

    expect(mock.history.put[0].data).toBeDefined();
  });

  it('应处理 500 错误', async () => {
    mock.onPut(`${BASE_URL}/workflow/definition/ext`).reply(500);

    await expect(fetchSaveDefinitionExt({ definitionId: 'def-1' })).rejects.toThrow();
  });
});
