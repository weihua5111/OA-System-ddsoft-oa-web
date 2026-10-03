/**
 * 专题系统 API 测试
 * @description 测试 specialSystem.ts 中的所有 API 方法
 */
import axios from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import type { Special } from '@/service/api/specialSystem';
import {
  checkSpecialPermission,
  collectOrCancel,
  createSpecial,
  deleteAppSpecial,
  deleteServiceSpecial,
  deleteSpecial,
  deleteWorkSpecial,
  downloadFile,
  filterSpecialsByPermission,
  generateShareImage,
  getAppSpecialById,
  getAppSpecialList,
  getServiceSpecialById,
  getServiceSpecialList,
  getSpecialClass,
  getSpecialDetail,
  getSpecialList,
  getSubclassListValue,
  getWorkSpecialById,
  getWorkSpecialList,
  saveAppSpecial,
  saveServiceSpecial,
  saveWorkSpecial,
  shareSpecial,
  updateSpecial
} from '@/service/api/specialSystem';

const BASE_URL = '/api';

let mock: MockAdapter;

vi.mock('@/service/request', () => ({
  request: axios.create()
}));

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 50 });
});

describe('getServiceSpecialList - 获取服务专题列表', () => {
  it('应正确返回服务专题列表', async () => {
    const mockData = [
      { id: 's1', name: '服务专题A' },
      { id: 's2', name: '服务专题B' }
    ];
    mock.onGet(`${BASE_URL}/business/special/service/list`).reply(200, mockData);
    const result = await getServiceSpecialList();
    expect(result.data).toHaveLength(2);
  });

  it('应处理空数据', async () => {
    mock.onGet(`${BASE_URL}/business/special/service/list`).reply(200, []);
    const result = await getServiceSpecialList();
    expect(result.data).toHaveLength(0);
  });
});

describe('getServiceSpecialById - 获取服务专题详情', () => {
  it('应正确返回服务专题详情', async () => {
    const mockData = { id: 's1', name: '服务专题详情', content: '内容' };
    mock.onGet(`${BASE_URL}/business/special/service/s1`).reply(200, mockData);
    const result = await getServiceSpecialById('s1');
    expect(result.data.id).toBe('s1');
    expect(result.data.content).toBe('内容');
  });

  it('应处理 404 错误', async () => {
    mock.onGet(`${BASE_URL}/business/special/service/notfound`).reply(404);
    await expect(getServiceSpecialById('notfound')).rejects.toThrow();
  });
});

describe('saveServiceSpecial - 保存服务专题', () => {
  it('应正确保存服务专题', async () => {
    mock.onPost(`${BASE_URL}/business/special/service`).reply(200, { code: 200 });
    const result = await saveServiceSpecial({ name: '新服务专题' });
    expect(result).toBeDefined();
  });

  it('应发送专题数据', async () => {
    mock.onPost(`${BASE_URL}/business/special/service`).reply(200, { code: 200 });
    await saveServiceSpecial({ name: '测试专题', synopsis: '简介' });
    expect(mock.history.post[0].data.name).toBe('测试专题');
  });

  it('应处理保存失败', async () => {
    mock.onPost(`${BASE_URL}/business/special/service`).reply(500);
    await expect(saveServiceSpecial({ name: '失败' })).rejects.toThrow();
  });
});

describe('deleteServiceSpecial - 删除服务专题', () => {
  it('应正确删除服务专题', async () => {
    mock.onDelete(`${BASE_URL}/business/special/service/s1`).reply(200, { code: 200 });
    await expect(deleteServiceSpecial('s1')).resolves.toBeDefined();
  });

  it('应传递正确的专题ID', async () => {
    mock.onDelete(`${BASE_URL}/business/special/service/service-abc`).reply(200);
    await deleteServiceSpecial('service-abc');
    expect(mock.history.delete[0].url).toContain('service-abc');
  });
});

describe('getWorkSpecialList - 获取办事专题列表', () => {
  it('应正确返回办事专题列表', async () => {
    const mockData = [{ id: 'w1', name: '办事专题A' }];
    mock.onGet(`${BASE_URL}/business/special/work/list`).reply(200, mockData);
    const result = await getWorkSpecialList();
    expect(result.data).toHaveLength(1);
  });
});

describe('getWorkSpecialById - 获取办事专题详情', () => {
  it('应正确返回办事专题详情', async () => {
    const mockData = { id: 'w1', name: '办事专题详情' };
    mock.onGet(`${BASE_URL}/business/special/work/w1`).reply(200, mockData);
    const result = await getWorkSpecialById('w1');
    expect(result.data.id).toBe('w1');
  });
});

describe('saveWorkSpecial - 保存办事专题', () => {
  it('应正确保存办事专题', async () => {
    mock.onPost(`${BASE_URL}/business/special/work`).reply(200, { code: 200 });
    const result = await saveWorkSpecial({ name: '新办事专题' });
    expect(result).toBeDefined();
  });
});

describe('deleteWorkSpecial - 删除办事专题', () => {
  it('应正确删除办事专题', async () => {
    mock.onDelete(`${BASE_URL}/business/special/work/w1`).reply(200, { code: 200 });
    await expect(deleteWorkSpecial('w1')).resolves.toBeDefined();
  });
});

describe('getAppSpecialList - 获取系统专题列表', () => {
  it('应正确返回系统专题列表', async () => {
    const mockData = [{ id: 'a1', name: '系统专题A' }];
    mock.onGet(`${BASE_URL}/business/special/app/list`).reply(200, mockData);
    const result = await getAppSpecialList();
    expect(result.data).toHaveLength(1);
  });
});

describe('getAppSpecialById - 获取系统专题详情', () => {
  it('应正确返回系统专题详情', async () => {
    const mockData = { id: 'a1', name: '系统专题详情' };
    mock.onGet(`${BASE_URL}/business/special/app/a1`).reply(200, mockData);
    const result = await getAppSpecialById('a1');
    expect(result.data.id).toBe('a1');
  });
});

describe('saveAppSpecial - 保存系统专题', () => {
  it('应正确保存系统专题', async () => {
    mock.onPost(`${BASE_URL}/business/special/app`).reply(200, { code: 200 });
    const result = await saveAppSpecial({ name: '新系统专题' });
    expect(result).toBeDefined();
  });
});

describe('deleteAppSpecial - 删除系统专题', () => {
  it('应正确删除系统专题', async () => {
    mock.onDelete(`${BASE_URL}/business/special/app/a1`).reply(200, { code: 200 });
    await expect(deleteAppSpecial('a1')).resolves.toBeDefined();
  });
});

describe('getSpecialList - 旧版获取专题列表 (兼容API)', () => {
  it('应正确返回专题列表', async () => {
    const mockData = [{ id: 's1', name: '专题A', type: 'service' }];
    mock.onGet(`${BASE_URL}/business/special/service/list`).reply(200, mockData);
    const result = await getSpecialList({ type: 'service' });
    expect(result.data).toHaveLength(1);
  });
});

describe('getSpecialDetail - 旧版获取专题详情 (兼容API)', () => {
  it('应正确返回服务专题详情', async () => {
    const mockData = { id: 'service_s1', name: '服务专题', type: 'service' };
    mock.onGet(`${BASE_URL}/business/special/service/service_s1`).reply(200, mockData);
    const result = await getSpecialDetail('service_s1');
    expect(result.data.id).toBe('service_s1');
  });

  it('应正确返回办事专题详情', async () => {
    const mockData = { id: 'work_w1', name: '办事专题', type: 'work' };
    mock.onGet(`${BASE_URL}/business/special/work/work_w1`).reply(200, mockData);
    const result = await getSpecialDetail('work_w1');
    expect(result.data.id).toBe('work_w1');
  });

  it('应正确返回系统专题详情', async () => {
    const mockData = { id: 'app_a1', name: '系统专题', type: 'app' };
    mock.onGet(`${BASE_URL}/business/special/app/app_a1`).reply(200, mockData);
    const result = await getSpecialDetail('app_a1');
    expect(result.data.id).toBe('app_a1');
  });
});

describe('createSpecial - 旧版创建专题 (兼容API)', () => {
  it('应正确创建服务专题', async () => {
    mock.onPost(`${BASE_URL}/business/special/service`).reply(200, { code: 200 });
    const result = await createSpecial({ name: '新专题', type: 'service' });
    expect(result).toBeDefined();
  });
});

describe('updateSpecial - 旧版更新专题 (兼容API)', () => {
  it('应正确更新专题', async () => {
    mock.onPut(`${BASE_URL}/business/special/service/s1`).reply(200, { code: 200 });
    const result = await updateSpecial('s1', { name: '已更新' });
    expect(result).toBeDefined();
  });
});

describe('deleteSpecial - 旧版删除专题 (兼容API)', () => {
  it('应正确删除服务专题', async () => {
    mock.onDelete(`${BASE_URL}/business/special/service/s1`).reply(200, { code: 200 });
    await expect(deleteSpecial('s1')).resolves.toBeDefined();
  });
});

describe('getSpecialClass - 获取专题分类 (兼容API)', () => {
  it('应返回空分类列表', async () => {
    const result = await getSpecialClass();
    expect(result).toBeDefined();
    expect(result.code).toBe(0);
  });
});

describe('collectOrCancel - 收藏/取消收藏 (兼容API)', () => {
  it('应返回待开发提示', async () => {
    const result = await collectOrCancel('s1', 'collect');
    expect(result).toBeDefined();
    expect(result.code).toBe(0);
  });
});

describe('shareSpecial - 分享专题 (兼容API)', () => {
  it('应返回待开发提示', async () => {
    const result = await shareSpecial('s1', 'wechat');
    expect(result).toBeDefined();
    expect(result.code).toBe(0);
  });
});

describe('generateShareImage - 生成分享图片 (兼容API)', () => {
  it('应返回待开发提示', async () => {
    const result = await generateShareImage('s1');
    expect(result).toBeDefined();
    expect(result.code).toBe(0);
  });
});

describe('downloadFile - 下载附件 (兼容API)', () => {
  it('应正确处理下载请求', async () => {
    const blobData = new Blob(['file content'], { type: 'application/octet-stream' });
    mock.onGet(`${BASE_URL}/common/download`).reply(200, blobData);
    const result = await downloadFile('test.pdf', '/uploads/test.pdf');
    expect(result).toBeDefined();
  });
});

describe('checkSpecialPermission - 权限检查', () => {
  it('无权限限制时应返回 true', () => {
    const special: Special = { id: 's1', name: '无限制专题' };
    const result = checkSpecialPermission(special);
    expect(result).toBe(true);
  });
});

describe('filterSpecialsByPermission - 权限过滤', () => {
  it('应正确过滤专题列表', () => {
    const specials: Special[] = [
      { id: 's1', name: '专题1' },
      { id: 's2', name: '专题2' }
    ];
    const result = filterSpecialsByPermission(specials);
    expect(result).toHaveLength(2);
  });

  it('应处理空列表', () => {
    const result = filterSpecialsByPermission([]);
    expect(result).toHaveLength(0);
  });

  it('应处理 null/undefined', () => {
    expect(filterSpecialsByPermission(null as any)).toHaveLength(0);
    expect(filterSpecialsByPermission(undefined as any)).toHaveLength(0);
  });
});

describe('getSubclassListValue - 获取字典子项 (兼容API)', () => {
  it('应正确处理请求', async () => {
    mock.onGet(`${BASE_URL}/system/dict/data/type/sys_user_sex`).reply(200, [{ label: '男', value: '1' }]);
    const result = await getSubclassListValue('sys_user_sex');
    expect(result).toBeDefined();
  });
});
