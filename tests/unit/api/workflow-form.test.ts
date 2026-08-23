/**
 * 工作流表单 API 测试
 * @description 测试 workflow/form.ts 中的所有 API 方法
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  getFormList,
  getFormDetail,
  getFormJson,
  saveForm,
  saveFormNewVersion,
  deleteForm,
  deployForm,
  getFormVersions,
  getDeployedFormList,
  getFormCodes,
  checkFormCode,
  exportFormJson,
  importForm,
  previewForm,
  getCategoryList,
  getProcessList,
  getProcessDetail,
  getProcessXml,
  suspendProcess,
  activateProcess,
  getMyProcessList,
  startProcess,
  getProcessInstance,
  cancelProcess,
  getProcessTrace,
  getStartForm,
} from '@/service/api/workflow/form';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

// ==================== 表单管理 API ====================

describe('getFormList - 获取表单列表', () => {
  it('should return form list successfully', async () => {
    const mockData = {
      list: [
        { id: 1, name: '请假表单', code: 'leave' },
        { id: 2, name: '报销表单', code: 'expense' },
      ],
      total: 2,
    };
    mock.onGet(`${BASE_URL}/flow/form/list`).reply(200, mockData);

    const result = await getFormList({ page: 1, size: 10 });
    expect(result.data.list).toHaveLength(2);
  });

  it('should handle empty list', async () => {
    mock.onGet(`${BASE_URL}/flow/form/list`).reply(200, { list: [], total: 0 });

    const result = await getFormList();
    expect(result.data.list).toHaveLength(0);
  });
});

describe('getFormDetail - 获取表单详情', () => {
  it('should return form detail', async () => {
    const mockData = { id: 1, name: '请假表单', code: 'leave', json: '{}' };
    mock.onGet(`${BASE_URL}/flow/form/1`).reply(200, mockData);

    const result = await getFormDetail(1);
    expect(result.data.name).toBe('请假表单');
  });

  it('should handle 404 error', async () => {
    mock.onGet(`${BASE_URL}/flow/form/999`).reply(404);

    await expect(getFormDetail(999)).rejects.toThrow();
  });
});

describe('getFormJson - 获取表单JSON', () => {
  it('should return form json', async () => {
    const mockData = { json: '{"schema": {}}' };
    mock.onGet(`${BASE_URL}/flow/form/1/json`).reply(200, mockData);

    const result = await getFormJson(1);
    expect(result.data.json).toBeDefined();
  });
});

describe('saveForm - 保存表单', () => {
  it('should save form successfully', async () => {
    const mockId = 123;
    mock.onPost(`${BASE_URL}/flow/form/save`).reply(200, mockId);

    const result = await saveForm({
      name: '新表单',
      code: 'new-form',
      json: '{}',
    });
    expect(result.data).toBe(mockId);
  });

  it('should send correct data', async () => {
    mock.onPost(`${BASE_URL}/flow/form/save`).reply(200, 1);

    await saveForm({
      id: 1,
      name: '更新表单',
      code: 'update-form',
      json: '{}',
    });
    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('saveFormNewVersion - 保存为新版本', () => {
  it('should save new version successfully', async () => {
    mock.onPost(`${BASE_URL}/flow/form/saveVersion`).reply(200, 2);

    const result = await saveFormNewVersion({
      name: '表单v2',
      code: 'form-v2',
      json: '{}',
    });
    expect(result.data).toBe(2);
  });
});

describe('deleteForm - 删除表单', () => {
  it('should delete form successfully', async () => {
    mock.onDelete(`${BASE_URL}/flow/form/1`).reply(200);

    await expect(deleteForm(1)).resolves.toBeDefined();
  });
});

describe('deployForm - 部署表单', () => {
  it('should deploy form successfully', async () => {
    mock.onPost(`${BASE_URL}/flow/form/1/deploy`).reply(200);

    await expect(deployForm(1)).resolves.toBeDefined();
  });
});

describe('getFormVersions - 获取表单版本历史', () => {
  it('should return form versions', async () => {
    const mockData = [
      { id: 1, version: 1, isCurrent: false },
      { id: 2, version: 2, isCurrent: true },
    ];
    mock.onGet(`${BASE_URL}/flow/form/1/versions`).reply(200, mockData);

    const result = await getFormVersions(1);
    expect(result.data).toHaveLength(2);
  });
});

describe('getDeployedFormList - 获取已部署表单列表', () => {
  it('should return deployed forms', async () => {
    const mockData = [{ id: 1, name: '已部署表单' }];
    mock.onGet(`${BASE_URL}/flow/form/deployed`).reply(200, mockData);

    const result = await getDeployedFormList();
    expect(result.data).toHaveLength(1);
  });
});

describe('getFormCodes - 获取所有表单编码', () => {
  it('should return form codes', async () => {
    const mockData = [
      { code: 'leave', name: '请假' },
      { code: 'expense', name: '报销' },
    ];
    mock.onGet(`${BASE_URL}/flow/form/codes`).reply(200, mockData);

    const result = await getFormCodes();
    expect(result.data).toHaveLength(2);
  });
});

describe('checkFormCode - 检查编码唯一性', () => {
  it('should return true when code is unique', async () => {
    mock.onGet(`${BASE_URL}/flow/form/checkCode`).reply(200, true);

    const result = await checkFormCode('unique-code');
    expect(result.data).toBe(true);
  });

  it('should pass excludeId parameter', async () => {
    mock.onGet(`${BASE_URL}/flow/form/checkCode`).reply(200, true);

    await checkFormCode('code', 5);
    expect(mock.history.get[0].params).toEqual({ code: 'code', excludeId: 5 });
  });
});

describe('importForm - 导入表单', () => {
  it('should import form successfully', async () => {
    mock.onPost(`${BASE_URL}/flow/form/import`).reply(200, 10);

    const result = await importForm({
      name: '导入表单',
      code: 'import-form',
      json: '{}',
    });
    expect(result.data).toBe(10);
  });
});

describe('previewForm - 预览表单', () => {
  it('should return preview content', async () => {
    const mockData = '<form-preview>...</form-preview>';
    mock.onGet(`${BASE_URL}/flow/form/preview/1`).reply(200, mockData);

    const result = await previewForm(1, 'edit');
    expect(result.data).toBe(mockData);
  });

  it('should handle different modes', async () => {
    mock.onGet(`${BASE_URL}/flow/form/preview/1`, { params: { mode: 'view' } }).reply(200, 'view-content');

    await previewForm(1, 'view');
    expect(mock.history.get[0].params).toEqual({ mode: 'view' });
  });
});

// ==================== 流程定义 API ====================

describe('getCategoryList - 获取流程分类列表', () => {
  it('should return category list', async () => {
    const mockData = [
      { id: 1, name: '审批流程' },
      { id: 2, name: '知会流程' },
    ];
    mock.onGet(`${BASE_URL}/flow/definition/category/list`).reply(200, mockData);

    const result = await getCategoryList();
    expect(result.data).toHaveLength(2);
  });
});

describe('getProcessList - 获取流程定义列表', () => {
  it('should return process list', async () => {
    const mockData = {
      list: [{ id: 'def-1', name: '请假流程' }],
      total: 1,
    };
    mock.onGet(`${BASE_URL}/flow/definition/list`).reply(200, mockData);

    const result = await getProcessList({ page: 1, size: 10 });
    expect(result.data.list).toHaveLength(1);
  });
});

describe('getProcessDetail - 获取流程定义详情', () => {
  it('should return process detail', async () => {
    const mockData = { id: 'def-1', name: '请假流程', xml: '<bpmn/>' };
    mock.onGet(`${BASE_URL}/flow/definition/def-1`).reply(200, mockData);

    const result = await getProcessDetail('def-1');
    expect(result.data).toBeDefined();
  });
});

describe('getProcessXml - 获取流程XML', () => {
  it('should return process xml', async () => {
    const mockData = '<?xml version="1.0"?><bpmn/>';
    mock.onGet(`${BASE_URL}/flow/definition/def-1/xml`).reply(200, mockData);

    const result = await getProcessXml('def-1');
    expect(result.data).toBe(mockData);
  });
});

describe('suspendProcess - 挂起流程', () => {
  it('should suspend process successfully', async () => {
    mock.onPut(`${BASE_URL}/flow/definition/def-1/suspend`).reply(200);

    await expect(suspendProcess('def-1')).resolves.toBeDefined();
  });
});

describe('activateProcess - 激活流程', () => {
  it('should activate process successfully', async () => {
    mock.onPut(`${BASE_URL}/flow/definition/def-1/activate`).reply(200);

    await expect(activateProcess('def-1')).resolves.toBeDefined();
  });
});

// ==================== 流程实例 API ====================

describe('getMyProcessList - 获取我的流程列表', () => {
  it('should return my process list', async () => {
    const mockData = {
      list: [{ id: 'inst-1', title: '我的流程' }],
      total: 1,
    };
    mock.onGet(`${BASE_URL}/flow/instance/my`).reply(200, mockData);

    const result = await getMyProcessList();
    expect(result.data.list).toHaveLength(1);
  });
});

describe('startProcess - 启动流程', () => {
  it('should start process successfully', async () => {
    const mockData = 'inst-new-1';
    mock.onPost(`${BASE_URL}/flow/instance/start`).reply(200, mockData);

    const result = await startProcess({
      processKey: 'leave',
      businessKey: 'biz-1',
    });
    expect(result.data).toBe(mockData);
  });
});

describe('getProcessInstance - 获取流程实例详情', () => {
  it('should return process instance', async () => {
    const mockData = { id: 'inst-1', status: 'RUNNING' };
    mock.onGet(`${BASE_URL}/flow/instance/inst-1`).reply(200, mockData);

    const result = await getProcessInstance('inst-1');
    expect(result.data).toEqual(mockData);
  });
});

describe('cancelProcess - 取消流程', () => {
  it('should cancel process successfully', async () => {
    mock.onDelete(`${BASE_URL}/flow/instance/inst-1/cancel`).reply(200);

    await cancelProcess('inst-1', '不想继续');
    expect(mock.history.delete[0].url).toContain('/inst-1/cancel');
  });
});

describe('getProcessTrace - 获取流程追溯', () => {
  it('should return process trace', async () => {
    const mockData = { trace: [] };
    mock.onGet(`${BASE_URL}/flow/instance/inst-1/trace`).reply(200, mockData);

    const result = await getProcessTrace('inst-1');
    expect(result.data).toBeDefined();
  });
});

describe('getStartForm - 获取发起表单', () => {
  it('should return start form', async () => {
    const mockData = '<form>...</form>';
    mock.onGet(`${BASE_URL}/flow/instance/start/form/leave`).reply(200, mockData);

    const result = await getStartForm('leave');
    expect(result.data).toBe(mockData);
  });
});
