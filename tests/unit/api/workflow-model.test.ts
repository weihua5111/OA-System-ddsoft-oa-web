/**
 * 流程模型管理 API 测试
 * @description 测试 workflow/model.ts 中的所有 API 方法
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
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
} from '@/service/api/workflow/model';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchModelList - 获取模型列表', () => {
  it('should return model list', async () => {
    const mockData = {
      rows: [
        { id: '1', name: '请假模型', key: 'leave', version: 1 },
        { id: '2', name: '报销模型', key: 'expense', version: 1 },
      ],
      total: 2,
    };
    mock.onGet(`${BASE_URL}/workflow/model/page`).reply(200, mockData);

    const result = await fetchModelList({ pageNum: 1, pageSize: 10 });
    expect(result.data.rows).toHaveLength(2);
  });

  it('should pass query parameters', async () => {
    const params = { name: '请假', key: 'leave', categoryId: 'cat-1' };
    mock.onGet(`${BASE_URL}/workflow/model/page`, { params }).reply(200, { rows: [], total: 0 });

    await fetchModelList(params);
  });
});

describe('fetchModelDetail - 获取模型详情', () => {
  it('should return model detail', async () => {
    const mockData = { id: '1', name: '请假模型', key: 'leave' };
    mock.onGet(`${BASE_URL}/workflow/model/1`).reply(200, mockData);

    const result = await fetchModelDetail('1');
    expect(result.data.name).toBe('请假模型');
  });

  it('should handle string id', async () => {
    mock.onGet(`${BASE_URL}/workflow/model/model-123`).reply(200, {});

    await fetchModelDetail('model-123');
    expect(mock.history.get[0].url).toContain('/model/model-123');
  });
});

describe('fetchModelXml - 获取模型XML', () => {
  it('should return model xml', async () => {
    const mockData = '<?xml version="1.0"?><bpmn/>';
    mock.onGet(`${BASE_URL}/workflow/model/1/xml`).reply(200, mockData);

    const result = await fetchModelXml('1');
    expect(result.data).toBe(mockData);
  });
});

describe('fetchCreateModel - 新增模型', () => {
  it('should create model successfully', async () => {
    const mockData = { id: 'new-model-1' };
    mock.onPost(`${BASE_URL}/workflow/model`).reply(200, mockData);

    const result = await fetchCreateModel({
      name: '新模型',
      key: 'new-model',
      description: '描述',
    });
    expect(result.data).toBeDefined();
  });
});

describe('fetchUpdateModel - 更新模型基本信息', () => {
  it('should update model successfully', async () => {
    mock.onPut(`${BASE_URL}/workflow/model/1`).reply(200);

    await expect(
      fetchUpdateModel('1', { name: '更新模型', description: '新描述' })
    ).resolves.toBeDefined();
  });
});

describe('fetchSaveModelXml - 保存模型XML', () => {
  it('should save model xml successfully', async () => {
    mock.onPut(`${BASE_URL}/workflow/model/1/xml`).reply(200);

    await fetchSaveModelXml('1', '<bpmn>xml content</bpmn>');
    expect(mock.history.put[0].data).toContain('xml');
  });
});

describe('fetchDeployModel - 部署模型', () => {
  it('should deploy model successfully', async () => {
    const mockData = { definitionId: 'def-new-1' };
    mock.onPost(`${BASE_URL}/workflow/model/1/deploy`).reply(200, mockData);

    const result = await fetchDeployModel('1');
    expect(result.data.definitionId).toBe('def-new-1');
  });
});

describe('fetchDeleteModel - 删除模型', () => {
  it('should delete model successfully', async () => {
    mock.onDelete(`${BASE_URL}/workflow/model/1`).reply(200);

    await expect(fetchDeleteModel('1')).resolves.toBeDefined();
  });
});

describe('fetchModelVersions - 获取模型版本列表', () => {
  it('should return model versions', async () => {
    const mockData = [
      { id: '1', version: 1, name: 'v1' },
      { id: '2', version: 2, name: 'v2' },
    ];
    mock.onGet(`${BASE_URL}/workflow/model/1/versions`).reply(200, mockData);

    const result = await fetchModelVersions('1');
    expect(result.data).toHaveLength(2);
  });
});

describe('fetchImportModel - 导入模型', () => {
  it('should import model successfully', async () => {
    const mockData = { id: 'imported-model' };
    mock.onPost(`${BASE_URL}/workflow/model/import`).reply(200, mockData);

    const formData = new FormData();
    formData.append('file', new Blob(['bpmn content']));

    const result = await fetchImportModel(formData);
    expect(result.data).toBeDefined();
  });
});

describe('fetchCopyModel - 复制模型', () => {
  it('should copy model successfully', async () => {
    const mockData = { id: 'copy-of-1' };
    mock.onPost(`${BASE_URL}/workflow/model/1/copy`).reply(200, mockData);

    const result = await fetchCopyModel('1');
    expect(result.data).toBeDefined();
  });
});

describe('fetchCategoryList - 获取模型分类列表', () => {
  it('should return category list', async () => {
    const mockData = [
      { id: '1', name: '审批类' },
      { id: '2', name: '知会类' },
    ];
    mock.onGet(`${BASE_URL}/workflow/category/list`).reply(200, mockData);

    const result = await fetchCategoryList();
    expect(result.data).toHaveLength(2);
  });
});

describe('fetchCategoryTree - 获取模型分类树', () => {
  it('should return category tree', async () => {
    const mockData = [
      { id: '1', name: '根分类', children: [{ id: '2', name: '子分类' }] },
    ];
    mock.onGet(`${BASE_URL}/workflow/category/tree`).reply(200, mockData);

    const result = await fetchCategoryTree();
    expect(result.data[0].children).toBeDefined();
  });
});

describe('fetchModelBpmnXml - 获取BPMN XML', () => {
  it('should return bpmn xml', async () => {
    const mockData = '<bpmn>content</bpmn>';
    mock.onGet(`${BASE_URL}/workflow/bpmn/model/bpmnXml`, { params: { modelId: 'model-1' } }).reply(200, mockData);

    const result = await fetchModelBpmnXml('model-1');
    expect(result.data).toBe(mockData);
  });
});

describe('fetchSaveModelBpmnXml - 保存BPMN XML', () => {
  it('should save bpmn xml successfully', async () => {
    mock.onPost(`${BASE_URL}/workflow/bpmn/model/saveBpmnXml`).reply(200, 'success');

    await expect(
      fetchSaveModelBpmnXml({ modelId: 'model-1', bpmnXml: '<bpmn/>' })
    ).resolves.toBeDefined();
  });
});

describe('fetchDeployProc - 部署流程模型', () => {
  it('should deploy proc successfully', async () => {
    mock.onPost(`${BASE_URL}/workflow/bpmn/model/deploy`).reply(200, 'def-new');

    await expect(fetchDeployProc({ modelId: 'model-1' })).resolves.toBeDefined();
  });
});

describe('fetchExportProcModel - 导出流程模型', () => {
  it('should export proc model successfully', async () => {
    const blobData = new Blob(['bpmn content'], { type: 'application/xml' });
    mock.onGet(`${BASE_URL}/workflow/bpmn/model/export`).reply(200, blobData);

    const result = await fetchExportProcModel('model-1');
    expect(result.data).toBeInstanceOf(Blob);
  });
});

describe('fetchImportProcModel - 导入流程模型', () => {
  it('should import proc model successfully', async () => {
    mock.onPost(`${BASE_URL}/workflow/bpmn/model/import`).reply(200, 'imported-id');

    const formData = new FormData();
    formData.append('file', new Blob(['bpmn']));

    const result = await fetchImportProcModel(formData);
    expect(result.data).toBeDefined();
  });
});
