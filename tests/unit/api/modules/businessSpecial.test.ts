/**
 * 业务专题 API 测试
 * @description 测试 modules/businessSpecial.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchServiceSpecialList,
  fetchServiceSpecial,
  saveServiceSpecial,
  deleteServiceSpecial,
  fetchWorkSpecialList,
  fetchWorkSpecial,
  saveWorkSpecial,
  deleteWorkSpecial,
  fetchAppSpecialList,
  fetchAppSpecial,
  saveAppSpecial,
  deleteAppSpecial,
  fetchLoginConfigList,
  saveLoginConfig,
  deleteLoginConfig,
  chooseLoginConfig,
  LOGIN_WAY_OPTIONS,
  LOGIN_STYLE_OPTIONS
} from '@/service/api/modules/businessSpecial';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchServiceSpecialList - 获取服务专题列表', () => {
  it('应返回服务专题列表', async () => {
    const mockData = [
      { id: 'service-1', name: '服务专题1', status: '1' },
      { id: 'service-2', name: '服务专题2', status: '1' }
    ];
    mock.onGet(`${BASE_URL}/market/special/service/list`).reply(200, mockData);

    const result = await fetchServiceSpecialList();
    expect(result.data).toHaveLength(2);
  });

  it('应处理空列表', async () => {
    mock.onGet(`${BASE_URL}/market/special/service/list`).reply(200, []);

    const result = await fetchServiceSpecialList();
    expect(result.data).toHaveLength(0);
  });

  it('应处理 API 错误', async () => {
    mock.onGet(`${BASE_URL}/market/special/service/list`).reply(500, 'Server error');

    await expect(fetchServiceSpecialList()).rejects.toThrow();
  });
});

describe('fetchServiceSpecial - 获取服务专题详情', () => {
  it('应返回服务专题详情', async () => {
    const mockData = { id: 'service-1', name: '服务专题1', content: '内容' };
    mock.onGet(`${BASE_URL}/market/special/service/service-1`).reply(200, mockData);

    const result = await fetchServiceSpecial('service-1');
    expect(result.data.name).toBe('服务专题1');
  });

  it('应处理 404 错误', async () => {
    mock.onGet(`${BASE_URL}/market/special/service/999`).reply(404, 'Not found');

    await expect(fetchServiceSpecial('999')).rejects.toThrow();
  });
});

describe('saveServiceSpecial - 保存服务专题', () => {
  it('应成功保存服务专题', async () => {
    mock.onPost(`${BASE_URL}/market/special/service`).reply(200);

    await expect(saveServiceSpecial({ name: '新服务专题' })).resolves.toBeDefined();
  });

  it('应发送正确的专题数据', async () => {
    mock.onPost(`${BASE_URL}/market/special/service`).reply(200);

    await saveServiceSpecial({ name: '测试专题', title: '标题' });
    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('deleteServiceSpecial - 删除服务专题', () => {
  it('应成功删除服务专题', async () => {
    mock.onDelete(`${BASE_URL}/market/special/service/service-1`).reply(200);

    await expect(deleteServiceSpecial('service-1')).resolves.toBeDefined();
  });

  it('应处理删除失败', async () => {
    mock.onDelete(`${BASE_URL}/market/special/service/999`).reply(404, 'Not found');

    await expect(deleteServiceSpecial('999')).rejects.toThrow();
  });
});

describe('fetchWorkSpecialList - 获取办事专题列表', () => {
  it('应返回办事专题列表', async () => {
    const mockData = [
      { id: 'work-1', name: '办事专题1', status: '1' }
    ];
    mock.onGet(`${BASE_URL}/market/special/work/list`).reply(200, mockData);

    const result = await fetchWorkSpecialList();
    expect(result.data).toHaveLength(1);
  });

  it('应处理空列表', async () => {
    mock.onGet(`${BASE_URL}/market/special/work/list`).reply(200, []);

    const result = await fetchWorkSpecialList();
    expect(result.data).toHaveLength(0);
  });
});

describe('fetchWorkSpecial - 获取办事专题详情', () => {
  it('应返回办事专题详情', async () => {
    const mockData = { id: 'work-1', name: '办事专题1', content: '内容' };
    mock.onGet(`${BASE_URL}/market/special/work/work-1`).reply(200, mockData);

    const result = await fetchWorkSpecial('work-1');
    expect(result.data.name).toBe('办事专题1');
  });
});

describe('saveWorkSpecial - 保存办事专题', () => {
  it('应成功保存办事专题', async () => {
    mock.onPost(`${BASE_URL}/market/special/work`).reply(200);

    await expect(saveWorkSpecial({ name: '新办事专题' })).resolves.toBeDefined();
  });

  it('应发送正确的专题数据', async () => {
    mock.onPost(`${BASE_URL}/market/special/work`).reply(200);

    await saveWorkSpecial({ name: '测试专题' });
    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('deleteWorkSpecial - 删除办事专题', () => {
  it('应成功删除办事专题', async () => {
    mock.onDelete(`${BASE_URL}/market/special/work/work-1`).reply(200);

    await expect(deleteWorkSpecial('work-1')).resolves.toBeDefined();
  });
});

describe('fetchAppSpecialList - 获取系统专题列表', () => {
  it('应返回系统专题列表', async () => {
    const mockData = [
      { id: 'app-1', name: '系统专题1', status: '1' }
    ];
    mock.onGet(`${BASE_URL}/market/special/app/list`).reply(200, mockData);

    const result = await fetchAppSpecialList();
    expect(result.data).toHaveLength(1);
  });

  it('应处理空列表', async () => {
    mock.onGet(`${BASE_URL}/market/special/app/list`).reply(200, []);

    const result = await fetchAppSpecialList();
    expect(result.data).toHaveLength(0);
  });
});

describe('fetchAppSpecial - 获取系统专题详情', () => {
  it('应返回系统专题详情', async () => {
    const mockData = { id: 'app-1', name: '系统专题1', content: '内容' };
    mock.onGet(`${BASE_URL}/market/special/app/app-1`).reply(200, mockData);

    const result = await fetchAppSpecial('app-1');
    expect(result.data.name).toBe('系统专题1');
  });
});

describe('saveAppSpecial - 保存系统专题', () => {
  it('应成功保存系统专题', async () => {
    mock.onPost(`${BASE_URL}/market/special/app`).reply(200);

    await expect(saveAppSpecial({ name: '新系统专题' })).resolves.toBeDefined();
  });

  it('应发送正确的专题数据', async () => {
    mock.onPost(`${BASE_URL}/market/special/app`).reply(200);

    await saveAppSpecial({ name: '测试专题' });
    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('deleteAppSpecial - 删除系统专题', () => {
  it('应成功删除系统专题', async () => {
    mock.onDelete(`${BASE_URL}/market/special/app/app-1`).reply(200);

    await expect(deleteAppSpecial('app-1')).resolves.toBeDefined();
  });
});

describe('fetchLoginConfigList - 获取登录配置列表', () => {
  it('应返回登录配置列表', async () => {
    const mockData = [
      { id: 'login-1', configKey: 'theme', configValue: 'dark' },
      { id: 'login-2', configKey: 'logo', configValue: 'logo.png' }
    ];
    mock.onGet(`${BASE_URL}/market/special/login-config/list`).reply(200, mockData);

    const result = await fetchLoginConfigList('system-1');
    expect(result.data).toHaveLength(2);
  });

  it('应传递 systemId 参数', async () => {
    mock.onGet(`${BASE_URL}/market/special/login-config/list`).reply(200, []);

    await fetchLoginConfigList('system-123');
    expect(mock.history.get[0].params.systemId).toBe('system-123');
  });

  it('应支持 configType 参数', async () => {
    mock.onGet(`${BASE_URL}/market/special/login-config/list`).reply(200, []);

    await fetchLoginConfigList('system-1', 'login');
    expect(mock.history.get[0].params.configType).toBe('login');
  });
});

describe('saveLoginConfig - 保存登录配置', () => {
  it('应成功保存登录配置', async () => {
    mock.onPost(`${BASE_URL}/market/special/login-config`).reply(200);

    await expect(saveLoginConfig({
      systemId: 'system-1',
      configKey: 'theme',
      configValue: 'dark'
    })).resolves.toBeDefined();
  });

  it('应发送正确的配置数据', async () => {
    mock.onPost(`${BASE_URL}/market/special/login-config`).reply(200);

    await saveLoginConfig({
      systemId: 'system-1',
      configKey: 'logo',
      configValue: 'new-logo.png',
      configType: 'style'
    });
    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('deleteLoginConfig - 删除登录配置', () => {
  it('应成功删除登录配置', async () => {
    mock.onDelete(`${BASE_URL}/market/special/login-config/login-1`).reply(200);

    await expect(deleteLoginConfig('login-1')).resolves.toBeDefined();
  });

  it('应传递正确的配置ID', async () => {
    mock.onDelete(`${BASE_URL}/market/special/login-config/login-123`).reply(200);

    await deleteLoginConfig('login-123');
    expect(mock.history.delete[0].url).toContain('login-123');
  });
});

describe('chooseLoginConfig - 选择登录配置', () => {
  it('应成功选择登录配置', async () => {
    mock.onPost(`${BASE_URL}/market/special/login-config/choose`).reply(200);

    await expect(chooseLoginConfig('system-1', ['login-1', 'login-2'])).resolves.toBeDefined();
  });

  it('应发送系统ID和配置ID列表', async () => {
    mock.onPost(`${BASE_URL}/market/special/login-config/choose`).reply(200);

    await chooseLoginConfig('system-123', ['login-a', 'login-b']);
    expect(mock.history.post[0].params.systemId).toBe('system-123');
    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('LOGIN_WAY_OPTIONS - 登录方式选项常量', () => {
  it('应包含预定义的登录方式', () => {
    expect(LOGIN_WAY_OPTIONS).toBeDefined();
    expect(LOGIN_WAY_OPTIONS.length).toBeGreaterThan(0);
  });

  it('应包含账号密码登录', () => {
    const accountOption = LOGIN_WAY_OPTIONS.find(opt => opt.key === 'account');
    expect(accountOption).toBeDefined();
    expect(accountOption!.enabled).toBe(true);
  });

  it('应包含手机验证码登录', () => {
    const smsOption = LOGIN_WAY_OPTIONS.find(opt => opt.key === 'sms');
    expect(smsOption).toBeDefined();
  });
});

describe('LOGIN_STYLE_OPTIONS - 登录样式选项常量', () => {
  it('应包含预定义的登录样式', () => {
    expect(LOGIN_STYLE_OPTIONS).toBeDefined();
    expect(LOGIN_STYLE_OPTIONS.length).toBeGreaterThan(0);
  });

  it('应包含默认样式', () => {
    const defaultStyle = LOGIN_STYLE_OPTIONS.find(opt => opt.value === 'default');
    expect(defaultStyle).toBeDefined();
    expect(defaultStyle!.label).toBe('默认样式');
  });
});
