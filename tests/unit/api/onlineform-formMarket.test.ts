/**
 * 表单市场 API 测试
 * @description 测试 onlineform/formMarket.ts 中的所有 API 方法
 */
import axios from 'axios';
import { beforeEach, describe, expect, it } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import {
  checkFormMarketFavorite,
  fetchFormMarketDetail,
  fetchFormMarketFavorites,
  fetchFormMarketList,
  publishFormToMarket,
  searchFormMarket,
  toggleFormMarketFavorite,
  unpublishFormFromMarket,
  useFormFromMarket
} from '@/service/api/onlineform/formMarket';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchFormMarketList - 获取市场表单列表', () => {
  it('should return market form list with pagination', async () => {
    const mockData = {
      records: [
        { id: 'market-1', formName: '请假申请', price: 0, isFree: true },
        { id: 'market-2', formName: '报销申请', price: 99, isFree: false }
      ],
      total: 2,
      pageNum: 1,
      pageSize: 10
    };
    mock.onGet(`${BASE_URL}/formMarket/list`).reply(200, mockData);

    const result = await fetchFormMarketList({ pageNo: 1, pageSize: 10 });
    expect(result.data.records).toHaveLength(2);
    expect(result.data.total).toBe(2);
  });

  it('should handle empty list', async () => {
    mock.onGet(`${BASE_URL}/formMarket/list`).reply(200, { records: [], total: 0, pageNum: 1, pageSize: 10 });

    const result = await fetchFormMarketList({ pageNo: 1, pageSize: 10 });
    expect(result.data.records).toHaveLength(0);
  });

  it('should pass filter parameters', async () => {
    const params = { keyword: '请假', category: 'recommend', pageNo: 1, pageSize: 20 };
    mock
      .onGet(`${BASE_URL}/formMarket/list`, { params })
      .reply(200, { records: [], total: 0, pageNum: 1, pageSize: 20 });

    await fetchFormMarketList(params);
    expect(mock.history.get[0].params.keyword).toBe('请假');
  });

  it('should handle API error', async () => {
    mock.onGet(`${BASE_URL}/formMarket/list`).reply(500, 'Server error');

    await expect(fetchFormMarketList({ pageNo: 1 })).rejects.toThrow();
  });

  it('should filter by price type', async () => {
    const params = { priceType: 'free', pageNo: 1, pageSize: 10 };
    mock
      .onGet(`${BASE_URL}/formMarket/list`, { params })
      .reply(200, { records: [], total: 0, pageNum: 1, pageSize: 10 });

    await fetchFormMarketList(params);
    expect(mock.history.get[0].params.priceType).toBe('free');
  });

  it('should sort by hot', async () => {
    const params = { sortBy: 'hot', pageNo: 1, pageSize: 10 };
    mock
      .onGet(`${BASE_URL}/formMarket/list`, { params })
      .reply(200, { records: [], total: 0, pageNum: 1, pageSize: 10 });

    await fetchFormMarketList(params);
    expect(mock.history.get[0].params.sortBy).toBe('hot');
  });
});

describe('fetchFormMarketDetail - 获取表单详情', () => {
  it('should return market form detail', async () => {
    const mockData = {
      id: 'market-1',
      formId: 'form-1',
      formName: '请假申请',
      description: '用于提交请假申请',
      price: 0,
      isFree: true,
      viewCount: 100,
      useCount: 50
    };
    mock.onGet(`${BASE_URL}/formMarket/market-1`).reply(200, mockData);

    const result = await fetchFormMarketDetail('market-1');
    expect(result.data.formName).toBe('请假申请');
  });

  it('should handle 404 error', async () => {
    mock.onGet(`${BASE_URL}/formMarket/999`).reply(404, 'Not found');

    await expect(fetchFormMarketDetail('999')).rejects.toThrow();
  });

  it('should include favorite status', async () => {
    const mockData = {
      id: 'market-1',
      formName: '测试表单',
      isFavorited: true
    };
    mock.onGet(`${BASE_URL}/formMarket/market-1`).reply(200, mockData);

    const result = await fetchFormMarketDetail('market-1');
    expect(result.data.isFavorited).toBe(true);
  });
});

describe('publishFormToMarket - 发布表单到市场', () => {
  it('should publish successfully', async () => {
    const mockData = { id: 'market-new', formId: 'form-new', price: 0 };
    mock.onPost(`${BASE_URL}/formMarket/publish`).reply(200, mockData);

    const result = await publishFormToMarket({
      formId: 'form-new',
      price: 0,
      description: '新表单'
    });
    expect(result.data).toBeDefined();
  });

  it('should publish with price', async () => {
    const mockData = { id: 'market-new', price: 99 };
    mock.onPost(`${BASE_URL}/formMarket/publish`).reply(200, mockData);

    const result = await publishFormToMarket({
      formId: 'form-new',
      price: 99,
      recommend: '1'
    });
    expect(result.data.price).toBe(99);
  });

  it('should handle publish error', async () => {
    mock.onPost(`${BASE_URL}/formMarket/publish`).reply(400, 'Already published');

    await expect(publishFormToMarket({ formId: 'form-1' })).rejects.toThrow();
  });
});

describe('unpublishFormFromMarket - 下架表单', () => {
  it('should unpublish successfully', async () => {
    mock.onPost(`${BASE_URL}/formMarket/unpublish`).reply(200);

    await expect(unpublishFormFromMarket('market-1')).resolves.toBeDefined();
  });

  it('should handle unpublish error', async () => {
    mock.onPost(`${BASE_URL}/formMarket/unpublish`).reply(400, 'Cannot unpublish');

    await expect(unpublishFormFromMarket('market-1')).rejects.toThrow();
  });
});

describe('toggleFormMarketFavorite - 收藏/取消收藏', () => {
  it('should toggle favorite successfully', async () => {
    mock.onPost(`${BASE_URL}/formMarket/favorite`).reply(200);

    await expect(toggleFormMarketFavorite('market-1')).resolves.toBeDefined();
  });

  it('should pass marketId parameter', async () => {
    mock.onPost(`${BASE_URL}/formMarket/favorite`).reply(200);

    await toggleFormMarketFavorite('market-123');
    expect(mock.history.post[0].params.marketId).toBe('market-123');
  });
});

describe('fetchFormMarketFavorites - 获取收藏列表', () => {
  it('should return favorites list', async () => {
    const mockData = [
      { id: 'fav-1', formName: '请假申请', isFavorited: true },
      { id: 'fav-2', formName: '报销申请', isFavorited: true }
    ];
    mock.onGet(`${BASE_URL}/formMarket/favorites`).reply(200, mockData);

    const result = await fetchFormMarketFavorites();
    expect(result.data).toHaveLength(2);
  });

  it('should handle empty favorites', async () => {
    mock.onGet(`${BASE_URL}/formMarket/favorites`).reply(200, []);

    const result = await fetchFormMarketFavorites();
    expect(result.data).toHaveLength(0);
  });
});

describe('checkFormMarketFavorite - 检查收藏状态', () => {
  it('should return favorited true', async () => {
    mock.onGet(`${BASE_URL}/formMarket/isFavorited`).reply(200, true);

    const result = await checkFormMarketFavorite('market-1');
    expect(result.data).toBe(true);
  });

  it('should return favorited false', async () => {
    mock.onGet(`${BASE_URL}/formMarket/isFavorited`).reply(200, false);

    const result = await checkFormMarketFavorite('market-1');
    expect(result.data).toBe(false);
  });

  it('should pass marketId parameter', async () => {
    mock.onGet(`${BASE_URL}/formMarket/isFavorited`).reply(200, false);

    await checkFormMarketFavorite('market-123');
    expect(mock.history.get[0].params.marketId).toBe('market-123');
  });
});

describe('searchFormMarket - 搜索表单', () => {
  it('should return search results', async () => {
    const mockData = {
      records: [
        { id: 's1', formName: '请假申请' },
        { id: 's2', formName: '请假记录' }
      ],
      total: 2,
      pageNum: 1,
      pageSize: 10
    };
    mock.onGet(`${BASE_URL}/formMarket/search`).reply(200, mockData);

    const result = await searchFormMarket({ keyword: '请假' });
    expect(result.data.records).toHaveLength(2);
  });

  it('should handle no results', async () => {
    mock.onGet(`${BASE_URL}/formMarket/search`).reply(200, { records: [], total: 0, pageNum: 1, pageSize: 10 });

    const result = await searchFormMarket({ keyword: '不存在' });
    expect(result.data.records).toHaveLength(0);
  });
});

describe('useFormFromMarket - 使用表单(创建副本)', () => {
  it('should use form successfully', async () => {
    const mockData = { id: 'form-copy', formName: '请假申请(副本)' };
    mock.onPost(`${BASE_URL}/formMarket/use`).reply(200, mockData);

    const result = await useFormFromMarket('market-1');
    expect(result.data.formName).toContain('副本');
  });

  it('should handle already used', async () => {
    const mockData = { id: 'form-existing', formName: '请假申请' };
    mock.onPost(`${BASE_URL}/formMarket/use`).reply(200, mockData);

    const result = await useFormFromMarket('market-1');
    expect(result.data.id).toBeDefined();
  });

  it('should pass marketId parameter', async () => {
    mock.onPost(`${BASE_URL}/formMarket/use`).reply(200, {});

    await useFormFromMarket('market-123');
    expect(mock.history.post[0].params.marketId).toBe('market-123');
  });
});
