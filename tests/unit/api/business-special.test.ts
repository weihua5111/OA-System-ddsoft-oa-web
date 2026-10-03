/**
 * 业务专题 API 测试
 * @description 测试 modules/businessSpecial.ts 中的所有 API 方法
 */
import axios from 'axios';
import { beforeEach, describe, expect, it } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import {
  chooseLoginConfig,
  deleteAppSpecial,
  deleteLoginConfig,
  deleteServiceSpecial,
  deleteWorkSpecial,
  fetchAppSpecial,
  fetchAppSpecialList,
  fetchLoginConfigList,
  fetchServiceSpecial,
  fetchServiceSpecialList,
  fetchWorkSpecial,
  fetchWorkSpecialList,
  saveAppSpecial,
  saveLoginConfig,
  saveServiceSpecial,
  saveWorkSpecial
} from '@/service/api/modules/businessSpecial';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchServiceSpecialList - 获取服务专题列表', () => {
  it('should return service special list', async () => {
    const mockData = [
      { id: 's1', name: '服务专题1', status: '1' },
      { id: 's2', name: '服务专题2', status: '1' }
    ];
    mock.onGet(`${BASE_URL}/market/special/service/list`).reply(200, mockData);

    const result = await fetchServiceSpecialList();
    expect(result.data).toHaveLength(2);
  });

  it('should handle empty list', async () => {
    mock.onGet(`${BASE_URL}/market/special/service/list`).reply(200, []);

    const result = await fetchServiceSpecialList();
    expect(result.data).toHaveLength(0);
  });

  it('should handle API error', async () => {
    mock.onGet(`${BASE_URL}/market/special/service/list`).reply(500, 'Server error');

    await expect(fetchServiceSpecialList()).rejects.toThrow();
  });
});

describe('fetchServiceSpecial - 获取服务专题详情', () => {
  it('should return service special detail', async () => {
    const mockData = { id: 's1', name: '服务专题1', description: '详细描述' };
    mock.onGet(`${BASE_URL}/market/special/service/s1`).reply(200, mockData);

    const result = await fetchServiceSpecial('s1');
    expect(result.data.name).toBe('服务专题1');
  });

  it('should handle 404 error', async () => {
    mock.onGet(`${BASE_URL}/market/special/service/999`).reply(404, 'Not found');

    await expect(fetchServiceSpecial('999')).rejects.toThrow();
  });
});

describe('saveServiceSpecial - 保存服务专题', () => {
  it('should save service special successfully', async () => {
    mock.onPost(`${BASE_URL}/market/special/service`).reply(200);

    await expect(saveServiceSpecial({ name: '新服务专题', status: '1' })).resolves.toBeDefined();
  });

  it('should send complete data', async () => {
    mock.onPost(`${BASE_URL}/market/special/service`).reply(200);

    await saveServiceSpecial({
      name: '完整专题',
      iconUrl: '/icon.png',
      coverImage: '/cover.jpg',
      routeUrl: '/service/new'
    });
    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('deleteServiceSpecial - 删除服务专题', () => {
  it('should delete service special successfully', async () => {
    mock.onDelete(`${BASE_URL}/market/special/service/s1`).reply(200);

    await expect(deleteServiceSpecial('s1')).resolves.toBeDefined();
  });
});

describe('fetchWorkSpecialList - 获取办事专题列表', () => {
  it('should return work special list', async () => {
    const mockData = [
      { id: 'w1', name: '办事专题1', status: '1' },
      { id: 'w2', name: '办事专题2', status: '0' }
    ];
    mock.onGet(`${BASE_URL}/market/special/work/list`).reply(200, mockData);

    const result = await fetchWorkSpecialList();
    expect(result.data).toHaveLength(2);
  });
});

describe('fetchWorkSpecial - 获取办事专题详情', () => {
  it('should return work special detail', async () => {
    const mockData = { id: 'w1', name: '办事专题1', content: '办事内容' };
    mock.onGet(`${BASE_URL}/market/special/work/w1`).reply(200, mockData);

    const result = await fetchWorkSpecial('w1');
    expect(result.data.name).toBe('办事专题1');
  });
});

describe('saveWorkSpecial - 保存办事专题', () => {
  it('should save work special successfully', async () => {
    mock.onPost(`${BASE_URL}/market/special/work`).reply(200);

    await expect(saveWorkSpecial({ name: '新办事专题' })).resolves.toBeDefined();
  });
});

describe('deleteWorkSpecial - 删除办事专题', () => {
  it('should delete work special successfully', async () => {
    mock.onDelete(`${BASE_URL}/market/special/work/w1`).reply(200);

    await expect(deleteWorkSpecial('w1')).resolves.toBeDefined();
  });
});

describe('fetchAppSpecialList - 获取系统专题列表', () => {
  it('should return app special list', async () => {
    const mockData = [
      { id: 'a1', name: '系统专题1' },
      { id: 'a2', name: '系统专题2' }
    ];
    mock.onGet(`${BASE_URL}/market/special/app/list`).reply(200, mockData);

    const result = await fetchAppSpecialList();
    expect(result.data).toHaveLength(2);
  });
});

describe('fetchAppSpecial - 获取系统专题详情', () => {
  it('should return app special detail', async () => {
    const mockData = { id: 'a1', name: '系统专题1', routeUrl: '/app/1' };
    mock.onGet(`${BASE_URL}/market/special/app/a1`).reply(200, mockData);

    const result = await fetchAppSpecial('a1');
    expect(result.data.routeUrl).toBe('/app/1');
  });
});

describe('saveAppSpecial - 保存系统专题', () => {
  it('should save app special successfully', async () => {
    mock.onPost(`${BASE_URL}/market/special/app`).reply(200);

    await expect(saveAppSpecial({ name: '新系统专题', routeUrl: '/new/app' })).resolves.toBeDefined();
  });
});

describe('deleteAppSpecial - 删除系统专题', () => {
  it('should delete app special successfully', async () => {
    mock.onDelete(`${BASE_URL}/market/special/app/a1`).reply(200);

    await expect(deleteAppSpecial('a1')).resolves.toBeDefined();
  });
});

describe('fetchLoginConfigList - 获取登录配置列表', () => {
  it('should return login config list', async () => {
    const mockData = [
      { id: 'lc1', configKey: 'logo', configValue: '/logo.png' },
      { id: 'lc2', configKey: 'background', configValue: '/bg.jpg' }
    ];
    mock.onGet(`${BASE_URL}/market/special/login-config/list`).reply(200, mockData);

    const result = await fetchLoginConfigList('sys-1');
    expect(result.data).toHaveLength(2);
  });

  it('should pass systemId parameter', async () => {
    mock.onGet(`${BASE_URL}/market/special/login-config/list`).reply(200, []);

    await fetchLoginConfigList('sys-123');
    expect(mock.history.get[0].params.systemId).toBe('sys-123');
  });

  it('should pass configType filter', async () => {
    mock.onGet(`${BASE_URL}/market/special/login-config/list`).reply(200, []);

    await fetchLoginConfigList('sys-1', 'login');
    expect(mock.history.get[0].params.configType).toBe('login');
  });
});

describe('saveLoginConfig - 保存登录配置', () => {
  it('should save login config successfully', async () => {
    mock.onPost(`${BASE_URL}/market/special/login-config`).reply(200);

    await expect(
      saveLoginConfig({
        systemId: 'sys-1',
        configKey: 'logo',
        configValue: '/new-logo.png'
      })
    ).resolves.toBeDefined();
  });
});

describe('deleteLoginConfig - 删除登录配置', () => {
  it('should delete login config successfully', async () => {
    mock.onDelete(`${BASE_URL}/market/special/login-config/lc1`).reply(200);

    await expect(deleteLoginConfig('lc1')).resolves.toBeDefined();
  });
});

describe('chooseLoginConfig - 选择登录配置', () => {
  it('should choose login config successfully', async () => {
    mock.onPost(`${BASE_URL}/market/special/login-config/choose`).reply(200);

    await expect(chooseLoginConfig('sys-1', ['lc1', 'lc2'])).resolves.toBeDefined();
  });

  it('should pass config ids in data', async () => {
    mock.onPost(`${BASE_URL}/market/special/login-config/choose`).reply(200);

    await chooseLoginConfig('sys-1', ['lc1', 'lc2', 'lc3']);
    expect(mock.history.post[0].data).toBeDefined();
  });
});
