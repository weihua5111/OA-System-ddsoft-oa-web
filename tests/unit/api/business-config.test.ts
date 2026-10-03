/**
 * 业务配置 API 测试
 * @description 测试 modules/businessConfig.ts 中的所有 API 方法
 */
import axios from 'axios';
import { beforeEach, describe, expect, it } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import {
  deleteBusinessConfig,
  deleteBusinessInterface,
  fetchBusinessConfig,
  fetchBusinessConfigExtend,
  fetchBusinessConfigList,
  fetchBusinessFormList,
  fetchBusinessInterfaceList,
  fetchFormFields,
  saveBusinessConfig,
  saveBusinessConfigExtend,
  saveBusinessInterface,
  testBusinessInterface
} from '@/service/api/modules/businessConfig';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchBusinessConfigList - 获取业务配置列表', () => {
  it('should return config list', async () => {
    const mockData = {
      data: [
        { id: 'config-1', name: '配置1' },
        { id: 'config-2', name: '配置2' }
      ],
      totalCount: 2
    };
    mock.onPost(`${BASE_URL}/business/config/list`).reply(200, mockData);

    const result = await fetchBusinessConfigList({ pageNum: 1, pageSize: 10 });
    expect(result.data.data).toHaveLength(2);
  });

  it('should handle empty list', async () => {
    mock.onPost(`${BASE_URL}/business/config/list`).reply(200, { data: [], totalCount: 0 });

    const result = await fetchBusinessConfigList();
    expect(result.data.data).toHaveLength(0);
  });

  it('should pass pagination parameters', async () => {
    mock.onPost(`${BASE_URL}/business/config/list`).reply(200, { data: [], totalCount: 0 });

    await fetchBusinessConfigList({ pageNum: 2, pageSize: 20 });
    expect(mock.history.post[0].data).toContain('pageNum');
  });

  it('should handle API error', async () => {
    mock.onPost(`${BASE_URL}/business/config/list`).reply(500, 'Server error');

    await expect(fetchBusinessConfigList()).rejects.toThrow();
  });
});

describe('fetchBusinessConfig - 获取业务配置详情', () => {
  it('should return config detail', async () => {
    const mockData = { id: 'config-1', name: '业务配置1', mainTable: 'sys_user' };
    mock.onGet(`${BASE_URL}/business/config/config-1`).reply(200, mockData);

    const result = await fetchBusinessConfig('config-1');
    expect(result.data.name).toBe('业务配置1');
  });

  it('should handle 404 error', async () => {
    mock.onGet(`${BASE_URL}/business/config/999`).reply(404, 'Not found');

    await expect(fetchBusinessConfig('999')).rejects.toThrow();
  });
});

describe('saveBusinessConfig - 保存业务配置', () => {
  it('should save config successfully', async () => {
    mock.onPost(`${BASE_URL}/business/config`).reply(200);

    await expect(saveBusinessConfig({ name: '新配置', mainTable: 'new_table' })).resolves.toBeDefined();
  });

  it('should send complete config data', async () => {
    mock.onPost(`${BASE_URL}/business/config`).reply(200);

    await saveBusinessConfig({
      name: '完整配置',
      mainTable: 'main',
      subTable: 'sub',
      authType: 'dept'
    });
    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('deleteBusinessConfig - 删除业务配置', () => {
  it('should delete config successfully', async () => {
    mock.onDelete(`${BASE_URL}/business/config/config-1`).reply(200);

    await expect(deleteBusinessConfig('config-1')).resolves.toBeDefined();
  });

  it('should handle delete error', async () => {
    mock.onDelete(`${BASE_URL}/business/config/config-1`).reply(400, 'In use');

    await expect(deleteBusinessConfig('config-1')).rejects.toThrow();
  });
});

describe('fetchBusinessInterfaceList - 获取业务接口列表', () => {
  it('should return interface list', async () => {
    const mockData = [
      { id: 'int-1', interfaceName: '接口1', interfaceUrl: '/api/1' },
      { id: 'int-2', interfaceName: '接口2', interfaceUrl: '/api/2' }
    ];
    mock.onGet(`${BASE_URL}/business/config/config-1/interface/list`).reply(200, mockData);

    const result = await fetchBusinessInterfaceList('config-1');
    expect(result.data).toHaveLength(2);
  });

  it('should handle empty interface list', async () => {
    mock.onGet(`${BASE_URL}/business/config/config-1/interface/list`).reply(200, []);

    const result = await fetchBusinessInterfaceList('config-1');
    expect(result.data).toHaveLength(0);
  });
});

describe('saveBusinessInterface - 保存业务接口', () => {
  it('should save interface successfully', async () => {
    mock.onPost(`${BASE_URL}/business/config/interface`).reply(200);

    await expect(
      saveBusinessInterface({
        businessId: 'config-1',
        interfaceName: '新接口',
        interfaceUrl: '/api/new'
      })
    ).resolves.toBeDefined();
  });

  it('should handle SQL interface', async () => {
    mock.onPost(`${BASE_URL}/business/config/interface`).reply(200);

    await saveBusinessInterface({
      interfaceName: 'SQL查询',
      interfaceType: 'sql',
      sqlContent: 'SELECT * FROM users'
    });
    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('deleteBusinessInterface - 删除业务接口', () => {
  it('should delete interface successfully', async () => {
    mock.onDelete(`${BASE_URL}/business/config/interface/int-1`).reply(200);

    await expect(deleteBusinessInterface('int-1')).resolves.toBeDefined();
  });
});

describe('testBusinessInterface - 测试业务接口', () => {
  it('should test interface successfully', async () => {
    const mockData = '测试成功: {"result": true}';
    mock.onPost(`${BASE_URL}/business/config/interface/int-1/test`).reply(200, mockData);

    const result = await testBusinessInterface('int-1');
    expect(result.data).toContain('成功');
  });

  it('should handle test failure', async () => {
    const mockData = '测试失败: Connection refused';
    mock.onPost(`${BASE_URL}/business/config/interface/int-1/test`).reply(200, mockData);

    const result = await testBusinessInterface('int-1');
    expect(result.data).toBeDefined();
  });
});

describe('saveBusinessConfigExtend - 保存业务配置扩展', () => {
  it('should save extend config successfully', async () => {
    mock.onPost(`${BASE_URL}/business/config/extend`).reply(200);

    await expect(
      saveBusinessConfigExtend({
        id: 'config-1',
        autoBeginNumber: 1,
        autoNumberLength: 6,
        enableBusinessAudit: true,
        auditType: 'workflow'
      })
    ).resolves.toBeDefined();
  });

  it('should include auth config', async () => {
    mock.onPost(`${BASE_URL}/business/config/extend`).reply(200);

    await saveBusinessConfigExtend({
      id: 'config-1',
      authUsers: [{ id: 'user-1', name: '张三' }],
      authDepts: [{ id: 'dept-1', name: '技术部' }]
    });
    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('fetchBusinessConfigExtend - 获取业务配置扩展', () => {
  it('should return extend config', async () => {
    const mockData = {
      id: 'config-1',
      authUsers: [{ id: 'user-1', name: '张三' }],
      authDepts: [{ id: 'dept-1', name: '技术部' }],
      autoBeginNumber: 1000,
      enableBusinessAudit: true
    };
    mock.onGet(`${BASE_URL}/business/config/config-1/extend`).reply(200, mockData);

    const result = await fetchBusinessConfigExtend('config-1');
    expect(result.data.authUsers).toBeDefined();
  });

  it('should include workflow config', async () => {
    const mockData = {
      id: 'config-1',
      enableBusinessAudit: true,
      auditType: 'workflow',
      workflowId: 'wf-1',
      workflowName: '审批流程'
    };
    mock.onGet(`${BASE_URL}/business/config/config-1/extend`).reply(200, mockData);

    const result = await fetchBusinessConfigExtend('config-1');
    expect(result.data.workflowName).toBe('审批流程');
  });
});

describe('fetchBusinessFormList - 获取业务表单列表', () => {
  it('should return form list', async () => {
    const mockData = [
      { formId: 'form-1', formName: '请假单', version: 1 },
      { formId: 'form-2', formName: '报销单', version: 2 }
    ];
    mock.onGet(`${BASE_URL}/business/form/list`).reply(200, mockData);

    const result = await fetchBusinessFormList();
    expect(result.data).toHaveLength(2);
  });
});

describe('fetchFormFields - 获取表单字段列表', () => {
  it('should return field list', async () => {
    const mockData = [
      { fieldId: 'f1', fieldName: 'userName', fieldType: 'input' },
      { fieldId: 'f2', fieldName: 'amount', fieldType: 'number' }
    ];
    mock.onGet(`${BASE_URL}/business/form/form-1/fields`).reply(200, mockData);

    const result = await fetchFormFields('form-1');
    expect(result.data).toHaveLength(2);
  });

  it('should pass version parameter', async () => {
    mock.onGet(`${BASE_URL}/business/form/form-1/fields`).reply(200, []);

    await fetchFormFields('form-1', 2);
    expect(mock.history.get[0].params.version).toBe(2);
  });
});
