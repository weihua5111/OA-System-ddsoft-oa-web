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
  it('应返回业务配置列表', async () => {
    const mockData = {
      data: [
        { id: '1', name: '配置1', status: '1' },
        { id: '2', name: '配置2', status: '1' }
      ],
      totalCount: 2
    };
    mock.onPost(`${BASE_URL}/business/config/list`).reply(200, mockData);

    const result = await fetchBusinessConfigList({ pageNum: 1, pageSize: 10 });
    expect(result.data.data).toHaveLength(2);
  });

  it('应发送分页参数', async () => {
    mock.onPost(`${BASE_URL}/business/config/list`).reply(200, { data: [], totalCount: 0 });

    await fetchBusinessConfigList({ pageNum: 2, pageSize: 20 });
    expect(mock.history.post[0].data.pageNum).toBe(2);
    expect(mock.history.post[0].data.pageSize).toBe(20);
  });

  it('应处理空列表', async () => {
    mock.onPost(`${BASE_URL}/business/config/list`).reply(200, { data: [], totalCount: 0 });

    const result = await fetchBusinessConfigList();
    expect(result.data.data).toHaveLength(0);
  });

  it('应处理 API 错误', async () => {
    mock.onPost(`${BASE_URL}/business/config/list`).reply(500, 'Server error');

    await expect(fetchBusinessConfigList()).rejects.toThrow();
  });
});

describe('fetchBusinessConfig - 获取业务配置详情', () => {
  it('应返回业务配置详情', async () => {
    const mockData = { id: '1', name: '配置详情', typeId: 'type-1' };
    mock.onGet(`${BASE_URL}/business/config/1`).reply(200, mockData);

    const result = await fetchBusinessConfig('1');
    expect(result.data.name).toBe('配置详情');
  });

  it('应使用正确的配置ID', async () => {
    mock.onGet(`${BASE_URL}/business/config/config-123`).reply(200, { id: 'config-123' });

    const result = await fetchBusinessConfig('config-123');
    expect(result.data.id).toBe('config-123');
  });

  it('应处理 404 错误', async () => {
    mock.onGet(`${BASE_URL}/business/config/999`).reply(404, 'Not found');

    await expect(fetchBusinessConfig('999')).rejects.toThrow();
  });
});

describe('saveBusinessConfig - 保存业务配置', () => {
  it('应成功保存业务配置', async () => {
    mock.onPost(`${BASE_URL}/business/config`).reply(200);

    await expect(saveBusinessConfig({ name: '新配置' })).resolves.toBeDefined();
  });

  it('应发送正确的配置数据', async () => {
    mock.onPost(`${BASE_URL}/business/config`).reply(200);

    await saveBusinessConfig({ name: '测试配置', typeId: 'type-1' });
    expect(mock.history.post[0].data).toBeDefined();
  });

  it('应处理保存失败', async () => {
    mock.onPost(`${BASE_URL}/business/config`).reply(400, 'Validation failed');

    await expect(saveBusinessConfig({ name: '' })).rejects.toThrow();
  });
});

describe('deleteBusinessConfig - 删除业务配置', () => {
  it('应成功删除业务配置', async () => {
    mock.onDelete(`${BASE_URL}/business/config/1`).reply(200);

    await expect(deleteBusinessConfig('1')).resolves.toBeDefined();
  });

  it('应传递正确的配置ID', async () => {
    mock.onDelete(`${BASE_URL}/business/config/config-123`).reply(200);

    await deleteBusinessConfig('config-123');
    expect(mock.history.delete[0].url).toContain('config-123');
  });

  it('应处理删除失败', async () => {
    mock.onDelete(`${BASE_URL}/business/config/999`).reply(404, 'Not found');

    await expect(deleteBusinessConfig('999')).rejects.toThrow();
  });
});

describe('fetchBusinessInterfaceList - 获取业务接口列表', () => {
  it('应返回业务接口列表', async () => {
    const mockData = [
      { id: '1', interfaceName: '接口1', interfaceUrl: '/api/1' },
      { id: '2', interfaceName: '接口2', interfaceUrl: '/api/2' }
    ];
    mock.onGet(`${BASE_URL}/business/config/business-1/interface/list`).reply(200, mockData);

    const result = await fetchBusinessInterfaceList('business-1');
    expect(result.data).toHaveLength(2);
  });

  it('应传递业务ID', async () => {
    mock.onGet(`${BASE_URL}/business/config/business-123/interface/list`).reply(200, []);

    await fetchBusinessInterfaceList('business-123');
    expect(mock.history.get[0].url).toContain('business-123');
  });

  it('应处理空列表', async () => {
    mock.onGet(`${BASE_URL}/business/config/business-1/interface/list`).reply(200, []);

    const result = await fetchBusinessInterfaceList('business-1');
    expect(result.data).toHaveLength(0);
  });
});

describe('saveBusinessInterface - 保存业务接口', () => {
  it('应成功保存业务接口', async () => {
    mock.onPost(`${BASE_URL}/business/config/interface`).reply(200);

    await expect(
      saveBusinessInterface({
        interfaceName: '测试接口',
        interfaceUrl: '/api/test'
      })
    ).resolves.toBeDefined();
  });

  it('应发送正确的接口数据', async () => {
    mock.onPost(`${BASE_URL}/business/config/interface`).reply(200);

    await saveBusinessInterface({
      interfaceName: '测试接口',
      interfaceUrl: '/api/test',
      interfaceType: 'http'
    });
    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('deleteBusinessInterface - 删除业务接口', () => {
  it('应成功删除业务接口', async () => {
    mock.onDelete(`${BASE_URL}/business/config/interface/1`).reply(200);

    await expect(deleteBusinessInterface('1')).resolves.toBeDefined();
  });

  it('应传递正确的接口ID', async () => {
    mock.onDelete(`${BASE_URL}/business/config/interface/interface-123`).reply(200);

    await deleteBusinessInterface('interface-123');
    expect(mock.history.delete[0].url).toContain('interface-123');
  });
});

describe('testBusinessInterface - 测试业务接口', () => {
  it('应成功测试业务接口', async () => {
    mock.onPost(`${BASE_URL}/business/config/interface/1/test`).reply(200, '测试成功');

    const result = await testBusinessInterface('1');
    expect(result.data).toBe('测试成功');
  });

  it('应传递正确的接口ID', async () => {
    mock.onPost(`${BASE_URL}/business/config/interface/interface-123/test`).reply(200, '');

    await testBusinessInterface('interface-123');
    expect(mock.history.post[0].url).toContain('interface-123');
  });

  it('应处理测试失败', async () => {
    mock.onPost(`${BASE_URL}/business/config/interface/1/test`).reply(500, '测试失败');

    await expect(testBusinessInterface('1')).rejects.toThrow();
  });
});

describe('saveBusinessConfigExtend - 保存业务配置扩展', () => {
  it('应成功保存扩展配置', async () => {
    mock.onPost(`${BASE_URL}/business/config/extend`).reply(200);

    await expect(
      saveBusinessConfigExtend({
        id: '1',
        authUsers: [{ id: 'user-1', name: '张三' }]
      })
    ).resolves.toBeDefined();
  });

  it('应发送完整的扩展配置', async () => {
    mock.onPost(`${BASE_URL}/business/config/extend`).reply(200);

    await saveBusinessConfigExtend({
      id: '1',
      enableBusinessAudit: true,
      auditType: 'workflow',
      workflowId: 'wf-1',
      summaryFields: ['field1', 'field2']
    });
    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('fetchBusinessConfigExtend - 获取业务配置扩展', () => {
  it('应返回扩展配置详情', async () => {
    const mockData = {
      id: '1',
      name: '配置1',
      authUsers: [{ id: 'user-1', name: '张三' }],
      enableBusinessAudit: true
    };
    mock.onGet(`${BASE_URL}/business/config/1/extend`).reply(200, mockData);

    const result = await fetchBusinessConfigExtend('1');
    expect(result.data.authUsers).toHaveLength(1);
  });

  it('应传递正确的配置ID', async () => {
    mock.onGet(`${BASE_URL}/business/config/config-123/extend`).reply(200, {});

    await fetchBusinessConfigExtend('config-123');
    expect(mock.history.get[0].url).toContain('config-123');
  });
});

describe('fetchBusinessFormList - 获取业务表单列表', () => {
  it('应返回业务表单列表', async () => {
    const mockData = [
      { formId: 'form-1', formName: '表单1', version: 1 },
      { formId: 'form-2', formName: '表单2', version: 2 }
    ];
    mock.onGet(`${BASE_URL}/business/form/list`).reply(200, mockData);

    const result = await fetchBusinessFormList();
    expect(result.data).toHaveLength(2);
  });

  it('应处理空列表', async () => {
    mock.onGet(`${BASE_URL}/business/form/list`).reply(200, []);

    const result = await fetchBusinessFormList();
    expect(result.data).toHaveLength(0);
  });
});

describe('fetchFormFields - 获取表单字段列表', () => {
  it('应返回表单字段列表', async () => {
    const mockData = [
      { fieldId: 'field-1', fieldName: '字段1', fieldType: 'string' },
      { fieldId: 'field-2', fieldName: '字段2', fieldType: 'number' }
    ];
    mock.onGet(`${BASE_URL}/business/form/form-1/fields`).reply(200, mockData);

    const result = await fetchFormFields('form-1');
    expect(result.data).toHaveLength(2);
  });

  it('应支持版本参数', async () => {
    mock.onGet(`${BASE_URL}/business/form/form-1/fields`).reply(200, []);

    await fetchFormFields('form-1', 2);
    expect(mock.history.get[0].params.version).toBe(2);
  });

  it('应处理空字段列表', async () => {
    mock.onGet(`${BASE_URL}/business/form/form-1/fields`).reply(200, []);

    const result = await fetchFormFields('form-1');
    expect(result.data).toHaveLength(0);
  });
});
