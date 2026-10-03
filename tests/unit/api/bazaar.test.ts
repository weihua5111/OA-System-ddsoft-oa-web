/**
 * 应用市场 API 测试
 * @description 测试 bazaar.ts 中的所有 API 方法
 */
import axios from 'axios';
import { beforeEach, describe, expect, it } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import {
  fetchGetAppDetails,
  fetchGetBazaarList,
  fetchGetBazaarTabList,
  fetchGetBoutiqueApps,
  fetchGetMarketClassifyList,
  fetchGetMarketClassifyShow,
  fetchGetMarketClassifyTree,
  fetchGetRecommendApps,
  fetchInstallApp
} from '@/service/api/bazaar';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchGetMarketClassifyList - 获取应用分类列表', () => {
  it('应返回应用分类列表', async () => {
    const mockData = {
      code: 200,
      data: [
        { id: 1, name: '分类1', code: 'code1' },
        { id: 2, name: '分类2', code: 'code2' }
      ]
    };
    mock.onGet(`${BASE_URL}/market/classify/list`).reply(200, mockData);

    const result = await fetchGetMarketClassifyList();
    expect(result.data.data).toHaveLength(2);
  });

  it('应处理空数据', async () => {
    mock.onGet(`${BASE_URL}/market/classify/list`).reply(200, { code: 200, data: [] });

    const result = await fetchGetMarketClassifyList();
    expect(result.data.data).toHaveLength(0);
  });

  it('应处理 API 错误', async () => {
    mock.onGet(`${BASE_URL}/market/classify/list`).reply(500, 'Server error');

    await expect(fetchGetMarketClassifyList()).rejects.toThrow();
  });
});

describe('fetchGetMarketClassifyShow - 获取显示的应用分类列表', () => {
  it('应返回显示的分类列表', async () => {
    const mockData = {
      code: 200,
      data: [{ id: 1, name: '热门分类', code: 'hot' }]
    };
    mock.onGet(`${BASE_URL}/market/classify/show`).reply(200, mockData);

    const result = await fetchGetMarketClassifyShow();
    expect(result.data.data).toHaveLength(1);
  });
});

describe('fetchGetMarketClassifyTree - 获取应用分类树', () => {
  it('应返回分类树', async () => {
    const mockData = {
      code: 200,
      data: [{ id: 1, name: '根分类', children: [{ id: 2, name: '子分类' }] }]
    };
    mock.onGet(`${BASE_URL}/market/classify/tree`).reply(200, mockData);

    const result = await fetchGetMarketClassifyTree();
    expect(result.data.data).toHaveLength(1);
    expect(result.data.data[0].children).toHaveLength(1);
  });
});

describe('fetchGetBazaarList - 获取应用列表', () => {
  it('应返回应用列表', async () => {
    const mockData = {
      code: 200,
      data: {
        records: [{ id: 1, appName: '应用1', price: 0 }],
        total: 10,
        pageNo: 1,
        pageSize: 10
      }
    };
    mock.onGet(`${BASE_URL}/market/major/list`).reply(200, mockData);

    const result = await fetchGetBazaarList({ pageNo: 1, pageSize: 10 });
    expect(result.data.data.records).toHaveLength(1);
  });

  it('应发送正确的分页参数', async () => {
    mock.onGet(`${BASE_URL}/market/major/list`).reply(200, { code: 200, data: { records: [], total: 0 } });

    await fetchGetBazaarList({ pageNo: 2, pageSize: 20 });
    expect(mock.history.get[0].params.pageNo).toBe(2);
    expect(mock.history.get[0].params.pageSize).toBe(20);
  });

  it('应支持筛选参数', async () => {
    mock.onGet(`${BASE_URL}/market/major/list`).reply(200, { code: 200, data: { records: [], total: 0 } });

    await fetchGetBazaarList({ appName: '测试应用', boutique: '1' });
    expect(mock.history.get[0].params.boutique).toBe('1');
  });

  it('应处理空数据', async () => {
    mock.onGet(`${BASE_URL}/market/major/list`).reply(200, { code: 200, data: { records: [], total: 0 } });

    const result = await fetchGetBazaarList({});
    expect(result.data.data.records).toHaveLength(0);
  });
});

describe('fetchGetAppDetails - 获取应用详情', () => {
  it('应返回应用详情', async () => {
    const mockData = {
      code: 200,
      data: { id: 1, appName: '应用详情', description: '应用描述' }
    };
    mock.onGet(`${BASE_URL}/market/major/1`).reply(200, mockData);

    const result = await fetchGetAppDetails({ id: 1 });
    expect(result.data.data.appName).toBe('应用详情');
  });

  it('应支持字符串类型ID', async () => {
    mock.onGet(`${BASE_URL}/market/major/app-123`).reply(200, { code: 200, data: { id: 'app-123' } });

    const result = await fetchGetAppDetails({ id: 'app-123' });
    expect(result.data.data.id).toBe('app-123');
  });

  it('应处理 404 错误', async () => {
    mock.onGet(`${BASE_URL}/market/major/999`).reply(404, 'Not found');

    await expect(fetchGetAppDetails({ id: 999 })).rejects.toThrow();
  });
});

describe('fetchInstallApp - 安装应用', () => {
  it('应成功安装应用', async () => {
    mock.onPost(`${BASE_URL}/market/quick`).reply(200, { code: 200 });

    await expect(fetchInstallApp({ appId: 1 })).resolves.toBeDefined();
  });

  it('应发送正确的应用ID', async () => {
    mock.onPost(`${BASE_URL}/market/quick`).reply(200, { code: 200 });

    await fetchInstallApp({ appId: 1 });
    expect(mock.history.post[0].data.appId).toBe(1);
  });

  it('应处理安装失败', async () => {
    mock.onPost(`${BASE_URL}/market/quick`).reply(400, 'Installation failed');

    await expect(fetchInstallApp({ appId: 999 })).rejects.toThrow();
  });
});

describe('fetchGetBoutiqueApps - 获取精品应用列表', () => {
  it('应返回精品应用列表', async () => {
    const mockData = {
      code: 200,
      data: [
        { id: 1, appName: '精品应用1', boutique: '1' },
        { id: 2, appName: '精品应用2', boutique: '1' }
      ]
    };
    mock.onGet(`${BASE_URL}/market/major/list`).reply(200, mockData);

    const result = await fetchGetBoutiqueApps({ pageNo: 1, pageSize: 10 });
    expect(result.data.data).toHaveLength(2);
  });

  it('应自动添加 boutique 参数', async () => {
    mock.onGet(`${BASE_URL}/market/major/list`).reply(200, { code: 200, data: [] });

    await fetchGetBoutiqueApps({ pageNo: 1 });
    expect(mock.history.get[0].params.boutique).toBe('1');
  });
});

describe('fetchGetRecommendApps - 获取推荐应用列表', () => {
  it('应返回推荐应用列表', async () => {
    const mockData = {
      code: 200,
      data: [{ id: 1, appName: '推荐应用1', recommend: '1' }]
    };
    mock.onGet(`${BASE_URL}/market/major/list`).reply(200, mockData);

    const result = await fetchGetRecommendApps({ pageNo: 1 });
    expect(result.data.data).toHaveLength(1);
  });

  it('应自动添加 recommend 参数', async () => {
    mock.onGet(`${BASE_URL}/market/major/list`).reply(200, { code: 200, data: [] });

    await fetchGetRecommendApps({ pageNo: 1 });
    expect(mock.history.get[0].params.recommend).toBe('1');
  });
});

describe('fetchGetBazaarTabList - 获取市场Tab分类', () => {
  it('应返回Tab分类列表', async () => {
    const mockData = {
      code: 200,
      data: [
        { id: '1', groupName: 'Tab分类1' },
        { id: '2', groupName: 'Tab分类2' }
      ]
    };
    mock.onGet(`${BASE_URL}/market/classify/show`).reply(200, mockData);

    const result = await fetchGetBazaarTabList();
    expect(result.data.data).toHaveLength(2);
  });
});
