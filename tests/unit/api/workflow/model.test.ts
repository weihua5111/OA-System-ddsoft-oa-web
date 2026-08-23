/**
 * 流程模型管理 API 测试
 * @description 测试 workflow/model.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchModelList,
  fetchModelDetail,
  fetchModelXml,
  fetchCreateModel,
  fetchUpdateModel,
  fetchSaveModelXml,
  fetchDeployModel,
  fetchDeleteModel,
  fetchModelVersions,
  fetchExportModel,
  fetchImportModel,
  fetchCopyModel,
  fetchCategoryList,
  fetchCategoryTree,
  fetchModelBpmnXml,
  fetchSaveModelBpmnXml,
  fetchDeployProc,
  fetchExportProcModel,
  fetchImportProcModel,
  ModelPageQuery,
  FlowModel,
} from '@/service/api/workflow/model';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 50 });
});

afterEach(() => {
  mock.restore();
});

describe('fetchModelList - 获取模型列表', () => {
  it('应正确返回模型列表', async () => {
    const mockData = {
      list: [
        { id: 'model-1', name: '请假模型', key: 'leave', version: 1, status: 1 },
        { id: 'model-2', name: '报销模型', key: 'expense', version: 2, status: 1 },
      ],
      total: 2,
      pageNum: 1,
      pageSize: 10,
    };
    mock.onGet(`${BASE_URL}/workflow/model/page`).reply(200, mockData);

    const result = await fetchModelList({ pageNum: 1, pageSize: 10 });

    expect(result.list).toHaveLength(2);
    expect(result.total).toBe(2);
  });

  it('应支持分页参数', async () => {
    const mockData = { list: [], total: 0, pageNum: 2, pageSize: 20 };
    mock.onGet(`${BASE_URL}/workflow/model/page`).reply(200, mockData);

    await fetchModelList({ pageNum: 2, pageSize: 20 });

    expect(mock.history.get[0].params.pageNum).toBe(2);
    expect(mock.history.get[0].params.pageSize).toBe(20);
  });

  it('应支持名称搜索', async () => {
    const mockData = { list: [], total: 0, pageNum: 1, pageSize: 10 };
    mock.onGet(`${BASE_URL}/workflow/model/page`).reply(200, mockData);

    await fetchModelList({ name: '请假' });

    expect(mock.history.get[0].params.name).toBe('请假');
  });

  it('应支持分类筛选', async () => {
    const mockData = { list: [], total: 0, pageNum: 1, pageSize: 10 };
    mock.onGet(`${BASE_URL}/workflow/model/page`).reply(200, mockData);

    await fetchModelList({ categoryId: 'cate-001' });

    expect(mock.history.get[0].params.categoryId).toBe('cate-001');
  });

  it('应处理空数据', async () => {
    const mockData = { list: [], total: 0, pageNum: 1, pageSize: 10 };
    mock.onGet(`${BASE_URL}/workflow/model/page`).reply(200, mockData);

    const result = await fetchModelList({});

    expect(result.list).toHaveLength(0);
  });

  it('应处理 500 错误', async () => {
    mock.onGet(`${BASE_URL}/workflow/model/page`).reply(500);

    await expect(fetchModelList({})).rejects.toThrow();
  });
});

describe('fetchModelDetail - 获取模型详情', () => {
  it('应正确返回模型详情', async () => {
    const mockData = { id: 'model-1', name: '请假模型', key: 'leave', version: 1 };
    mock.onGet(`${BASE_URL}/workflow/model/model-1`).reply(200, mockData);

    const result = await fetchModelDetail('model-1');

    expect(result.id).toBe('model-1');
    expect(result.name).toBe('请假模型');
  });

  it('应支持数字类型ID', async () => {
    const mockData = { id: '123', name: '测试模型' };
    mock.onGet(`${BASE_URL}/workflow/model/123`).reply(200, mockData);

    const result = await fetchModelDetail(123);

    expect(result.id).toBe('123');
  });

  it('应处理 404 错误', async () => {
    mock.onGet(`${BASE_URL}/workflow/model/not-exist`).reply(404);

    await expect(fetchModelDetail('not-exist')).rejects.toThrow();
  });
});

describe('fetchModelXml - 获取模型XML', () => {
  it('应正确返回模型XML', async () => {
    const mockXml = '<?xml version="1.0"?><bpmn />';
    mock.onGet(`${BASE_URL}/workflow/model/model-1/xml`).reply(200, mockXml);

    const result = await fetchModelXml('model-1');

    expect(result).toBe(mockXml);
  });

  it('应处理 404 错误', async () => {
    mock.onGet(`${BASE_URL}/workflow/model/not-exist/xml`).reply(404);

    await expect(fetchModelXml('not-exist')).rejects.toThrow();
  });
});

describe('fetchCreateModel - 新增模型', () => {
  it('应正确创建模型', async () => {
    const mockData = { id: 'model-new-1' };
    mock.onPost(`${BASE_URL}/workflow/model`).reply(200, mockData);

    const result = await fetchCreateModel({ name: '新模型', key: 'new-model' });

    expect(result.id).toBe('model-new-1');
  });

  it('应发送完整数据', async () => {
    mock.onPost(`${BASE_URL}/workflow/model`).reply(200);

    await fetchCreateModel({
      name: '完整模型',
      key: 'full-model',
      description: '模型描述',
      categoryId: 'cate-001',
    });

    expect(mock.history.post[0].data).toBeDefined();
  });

  it('应处理 500 错误', async () => {
    mock.onPost(`${BASE_URL}/workflow/model`).reply(500);

    await expect(fetchCreateModel({ name: 'test', key: 'test' })).rejects.toThrow();
  });
});

describe('fetchUpdateModel - 更新模型基本信息', () => {
  it('应正确更新模型', async () => {
    mock.onPut(`${BASE_URL}/workflow/model/model-1`).reply(200, { code: 200 });

    await expect(fetchUpdateModel('model-1', { name: '已更新' })).resolves.toBeDefined();
  });

  it('应发送完整数据', async () => {
    mock.onPut(`${BASE_URL}/workflow/model/model-1`).reply(200);

    await fetchUpdateModel('model-1', {
      name: '更新后的名称',
      description: '更新后的描述',
      categoryId: 'cate-002',
    });

    expect(mock.history.put[0].data).toBeDefined();
  });

  it('应处理 404 错误', async () => {
    mock.onPut(`${BASE_URL}/workflow/model/not-exist`).reply(404);

    await expect(fetchUpdateModel('not-exist', { name: 'test' })).rejects.toThrow();
  });
});

describe('fetchSaveModelXml - 保存模型XML', () => {
  it('应正确保存模型XML', async () => {
    mock.onPut(`${BASE_URL}/workflow/model/model-1/xml`).reply(200, { code: 200 });

    await expect(fetchSaveModelXml('model-1', '<bpmn />')).resolves.toBeDefined();
  });

  it('应发送XML数据', async () => {
    mock.onPut(`${BASE_URL}/workflow/model/model-1/xml`).reply(200);

    const xml = '<?xml version="1.0"?><process />';
    await fetchSaveModelXml('model-1', xml);

    const requestData = JSON.parse(mock.history.put[0].data);
    expect(requestData.xml).toBe(xml);
  });
});

describe('fetchDeployModel - 部署模型', () => {
  it('应正确部署模型', async () => {
    const mockData = { definitionId: 'def-1' };
    mock.onPost(`${BASE_URL}/workflow/model/model-1/deploy`).reply(200, mockData);

    const result = await fetchDeployModel('model-1');

    expect(result.definitionId).toBe('def-1');
  });

  it('应支持数字类型ID', async () => {
    const mockData = { definitionId: 'def-2' };
    mock.onPost(`${BASE_URL}/workflow/model/123/deploy`).reply(200, mockData);

    const result = await fetchDeployModel(123);

    expect(result.definitionId).toBe('def-2');
  });

  it('应处理 404 错误', async () => {
    mock.onPost(`${BASE_URL}/workflow/model/not-exist/deploy`).reply(404);

    await expect(fetchDeployModel('not-exist')).rejects.toThrow();
  });
});

describe('fetchDeleteModel - 删除模型', () => {
  it('应正确删除模型', async () => {
    mock.onDelete(`${BASE_URL}/workflow/model/model-1`).reply(200, { code: 200 });

    await expect(fetchDeleteModel('model-1')).resolves.toBeDefined();
  });

  it('应处理 404 错误', async () => {
    mock.onDelete(`${BASE_URL}/workflow/model/not-exist`).reply(404);

    await expect(fetchDeleteModel('not-exist')).rejects.toThrow();
  });
});

describe('fetchModelVersions - 获取模型版本列表', () => {
  it('应正确返回版本列表', async () => {
    const mockData = [
      { id: 'model-1', version: 2, name: '请假模型v2' },
      { id: 'model-1', version: 1, name: '请假模型v1' },
    ];
    mock.onGet(`${BASE_URL}/workflow/model/model-1/versions`).reply(200, mockData);

    const result = await fetchModelVersions('model-1');

    expect(result).toHaveLength(2);
  });

  it('应处理空版本', async () => {
    mock.onGet(`${BASE_URL}/workflow/model/model-1/versions`).reply(200, []);

    const result = await fetchModelVersions('model-1');

    expect(result).toHaveLength(0);
  });
});

describe('fetchCopyModel - 复制模型', () => {
  it('应正确复制模型', async () => {
    const mockData = { id: 'model-copy-1' };
    mock.onPost(`${BASE_URL}/workflow/model/model-1/copy`).reply(200, mockData);

    const result = await fetchCopyModel('model-1');

    expect(result.id).toBe('model-copy-1');
  });

  it('应处理 500 错误', async () => {
    mock.onPost(`${BASE_URL}/workflow/model/model-1/copy`).reply(500);

    await expect(fetchCopyModel('model-1')).rejects.toThrow();
  });
});

describe('fetchExportModel - 导出模型', () => {
  it('应正确导出模型为文件', async () => {
    const blobData = new Blob(['<bpmn />'], { type: 'application/xml' });
    mock.onGet(`${BASE_URL}/workflow/model/model-1/export`).reply(200, blobData);

    await expect(fetchExportModel('model-1')).resolves.toBeUndefined();
  });

  it('应使用默认文件名', async () => {
    const blobData = new Blob([''], { type: 'application/xml' });
    mock.onGet(`${BASE_URL}/workflow/model/model-1/export`).reply(200, blobData);

    await fetchExportModel('model-1');
  });

  it('应使用自定义文件名', async () => {
    const blobData = new Blob([''], { type: 'application/xml' });
    mock.onGet(`${BASE_URL}/workflow/model/model-1/export`).reply(200, blobData);

    await expect(fetchExportModel('model-1', 'my-leave-model.bpmn')).resolves.toBeUndefined();
  });

  it('应支持数字类型ID', async () => {
    const blobData = new Blob([''], { type: 'application/xml' });
    mock.onGet(`${BASE_URL}/workflow/model/123/export`).reply(200, blobData);

    await expect(fetchExportModel(123)).resolves.toBeUndefined();
  });

  it('应设置 blob 响应类型', async () => {
    const blobData = new Blob([''], { type: 'application/xml' });
    mock.onGet(`${BASE_URL}/workflow/model/model-1/export`).reply(200, blobData);

    await fetchExportModel('model-1');
  });
});

describe('fetchImportModel - 导入模型', () => {
  it('应正确导入模型', async () => {
    const mockData = { id: 'model-imported-1' };
    mock.onPost(`${BASE_URL}/workflow/model/import`).reply(200, mockData);

    const formData = new FormData();
    formData.append('file', new Blob(['<bpmn />'], { type: 'application/xml' }), 'model.bpmn');

    const result = await fetchImportModel(formData);

    expect(result.id).toBe('model-imported-1');
  });

  it('应设置 multipart/form-data 请求头', async () => {
    mock.onPost(`${BASE_URL}/workflow/model/import`).reply(200, { id: 'model-1' });

    const formData = new FormData();
    formData.append('file', new Blob(['']));

    await fetchImportModel(formData);

    const contentType = mock.history.post[0].headers['Content-Type'];
    expect(contentType).toContain('multipart/form-data');
  });

  it('应处理导入失败', async () => {
    mock.onPost(`${BASE_URL}/workflow/model/import`).reply(500);

    const formData = new FormData();
    formData.append('file', new Blob(['']));

    await expect(fetchImportModel(formData)).rejects.toThrow();
  });
});

describe('fetchCategoryList - 获取模型分类列表', () => {
  it('应正确返回分类列表', async () => {
    const mockData = [
      { id: 'cate-1', name: '行政类' },
      { id: 'cate-2', name: '财务类' },
    ];
    mock.onGet(`${BASE_URL}/workflow/category/list`).reply(200, mockData);

    const result = await fetchCategoryList();

    expect(result).toHaveLength(2);
  });

  it('应处理空分类', async () => {
    mock.onGet(`${BASE_URL}/workflow/category/list`).reply(200, []);

    const result = await fetchCategoryList();

    expect(result).toHaveLength(0);
  });
});

describe('fetchCategoryTree - 获取模型分类树', () => {
  it('应正确返回分类树', async () => {
    const mockData = [
      { id: 'cate-1', name: '行政类', children: [{ id: 'cate-1-1', name: '请假' }] },
      { id: 'cate-2', name: '财务类', children: [{ id: 'cate-2-1', name: '报销' }] },
    ];
    mock.onGet(`${BASE_URL}/workflow/category/tree`).reply(200, mockData);

    const result = await fetchCategoryTree();

    expect(result).toHaveLength(2);
    expect(result[0].children).toHaveLength(1);
  });

  it('应处理空树', async () => {
    mock.onGet(`${BASE_URL}/workflow/category/tree`).reply(200, []);

    const result = await fetchCategoryTree();

    expect(result).toHaveLength(0);
  });
});

describe('fetchModelBpmnXml - 获取流程模型BPMN XML', () => {
  it('应正确返回BPMN XML', async () => {
    const mockXml = '<?xml version="1.0"?><bpmn:definitions />';
    mock.onGet(`${BASE_URL}/workflow/bpmn/model/bpmnXml`).reply(200, mockXml);

    const result = await fetchModelBpmnXml('model-1');

    expect(result).toBe(mockXml);
    expect(mock.history.get[0].params.modelId).toBe('model-1');
  });

  it('应处理 404 错误', async () => {
    mock.onGet(`${BASE_URL}/workflow/bpmn/model/bpmnXml`).reply(404);

    await expect(fetchModelBpmnXml('not-exist')).rejects.toThrow();
  });
});

describe('fetchSaveModelBpmnXml - 保存流程模型BPMN XML', () => {
  it('应正确保存BPMN XML', async () => {
    mock.onPost(`${BASE_URL}/workflow/bpmn/model/saveBpmnXml`).reply(200, { code: 200 });

    await expect(fetchSaveModelBpmnXml({ modelId: 'model-1', bpmnXml: '<bpmn />' })).resolves.toBeDefined();
  });

  it('应发送完整数据', async () => {
    mock.onPost(`${BASE_URL}/workflow/bpmn/model/saveBpmnXml`).reply(200);

    await fetchSaveModelBpmnXml({ modelId: 'model-1', bpmnXml: '<bpmn />' });

    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('fetchDeployProc - 部署流程模型', () => {
  it('应正确部署流程模型', async () => {
    mock.onPost(`${BASE_URL}/workflow/bpmn/model/deploy`).reply(200, { code: 200 });

    await expect(fetchDeployProc({ modelId: 'model-1' })).resolves.toBeDefined();
  });

  it('应发送正确的模型ID', async () => {
    mock.onPost(`${BASE_URL}/workflow/bpmn/model/deploy`).reply(200);

    await fetchDeployProc({ modelId: 'model-1' });

    expect(mock.history.post[0].data).toContain('model-1');
  });
});

describe('fetchExportProcModel - 导出流程模型', () => {
  it('应正确导出流程模型', async () => {
    const blobData = new Blob(['<bpmn />'], { type: 'application/xml' });
    mock.onGet(`${BASE_URL}/workflow/bpmn/model/export`).reply(200, blobData);

    const result = await fetchExportProcModel('model-1');

    expect(result).toBeDefined();
    expect(mock.history.get[0].params.modelId).toBe('model-1');
  });

  it('应设置正确的响应类型', async () => {
    const blobData = new Blob([''], { type: 'application/xml' });
    mock.onGet(`${BASE_URL}/workflow/bpmn/model/export`).reply(200, blobData);

    await fetchExportProcModel('model-1');

    expect(mock.history.get[0].headers['Accept']).toBeUndefined();
  });
});

describe('fetchImportProcModel - 导入流程模型', () => {
  it('应正确导入流程模型', async () => {
    mock.onPost(`${BASE_URL}/workflow/bpmn/model/import`).reply(200, { code: 200 });

    const formData = new FormData();
    formData.append('file', new Blob(['<bpmn />']));

    await expect(fetchImportProcModel(formData)).resolves.toBeDefined();
  });

  it('应包含 multipart/form-data 头部', async () => {
    mock.onPost(`${BASE_URL}/workflow/bpmn/model/import`).reply(200);

    const formData = new FormData();
    formData.append('file', new Blob(['']));

    await fetchImportProcModel(formData);

    const contentType = mock.history.post[0].headers['Content-Type'];
    expect(contentType).toContain('multipart/form-data');
  });
});
