/**
 * 全局搜索 API 测试
 * @description 测试 search/index.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchSearch,
  fetchSearchHistory,
  fetchSearchFavorites,
  addSearchFavorite,
  removeSearchFavorite,
  deleteSearchHistory,
  clearSearchHistory,
  clearSearchFavorites
} from '@/service/api/search';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchSearch - 全局搜索', () => {
  it('应返回搜索结果', async () => {
    const mockData = {
      list: [
        { id: '1', title: '搜索结果1', type: 'note' },
        { id: '2', title: '搜索结果2', type: 'workflow' }
      ],
      total: 2
    };
    mock.onGet(`${BASE_URL}/portal/search`).reply(200, mockData);

    const result = await fetchSearch({ keyword: '测试' });
    expect(result.data.list).toHaveLength(2);
  });

  it('应传递搜索关键词', async () => {
    mock.onGet(`${BASE_URL}/portal/search`).reply(200, { list: [], total: 0 });

    await fetchSearch({ keyword: '测试关键字' });
    expect(mock.history.get[0].params.keyword).toBe('测试关键字');
  });

  it('应支持多参数搜索', async () => {
    mock.onGet(`${BASE_URL}/portal/search`).reply(200, { list: [], total: 0 });

    await fetchSearch({ keyword: '测试', type: 'note', pageNo: 1, pageSize: 20 });
    expect(mock.history.get[0].params.keyword).toBe('测试');
    expect(mock.history.get[0].params.type).toBe('note');
  });

  it('应处理空搜索结果', async () => {
    mock.onGet(`${BASE_URL}/portal/search`).reply(200, { list: [], total: 0 });

    const result = await fetchSearch({ keyword: '不存在' });
    expect(result.data.list).toHaveLength(0);
  });

  it('应处理 API 错误', async () => {
    mock.onGet(`${BASE_URL}/portal/search`).reply(500, 'Server error');

    await expect(fetchSearch({ keyword: '测试' })).rejects.toThrow();
  });
});

describe('fetchSearchHistory - 获取搜索历史', () => {
  it('应返回搜索历史列表', async () => {
    const mockData = [
      { id: 1, keyword: '搜索1', searchTime: '2024-01-01 10:00:00' },
      { id: 2, keyword: '搜索2', searchTime: '2024-01-02 10:00:00' }
    ];
    mock.onGet(`${BASE_URL}/portal/search/history`).reply(200, mockData);

    const result = await fetchSearchHistory('user-1');
    expect(result.data).toHaveLength(2);
  });

  it('应传递 userId 和 limit 参数', async () => {
    mock.onGet(`${BASE_URL}/portal/search/history`).reply(200, []);

    await fetchSearchHistory('user-123', 10);
    expect(mock.history.get[0].params.userId).toBe('user-123');
    expect(mock.history.get[0].params.limit).toBe(10);
  });

  it('应使用默认 limit 值', async () => {
    mock.onGet(`${BASE_URL}/portal/search/history`).reply(200, []);

    await fetchSearchHistory('user-1');
    expect(mock.history.get[0].params.limit).toBe(20);
  });

  it('应处理空历史列表', async () => {
    mock.onGet(`${BASE_URL}/portal/search/history`).reply(200, []);

    const result = await fetchSearchHistory('user-1');
    expect(result.data).toHaveLength(0);
  });
});

describe('fetchSearchFavorites - 获取搜索收藏', () => {
  it('应返回搜索收藏列表', async () => {
    const mockData = [
      { id: 1, keyword: '收藏1', createTime: '2024-01-01 10:00:00' },
      { id: 2, keyword: '收藏2', createTime: '2024-01-02 10:00:00' }
    ];
    mock.onGet(`${BASE_URL}/portal/search/favorite`).reply(200, mockData);

    const result = await fetchSearchFavorites('user-1');
    expect(result.data).toHaveLength(2);
  });

  it('应传递 userId 参数', async () => {
    mock.onGet(`${BASE_URL}/portal/search/favorite`).reply(200, []);

    await fetchSearchFavorites('user-456');
    expect(mock.history.get[0].params.userId).toBe('user-456');
  });

  it('应处理空收藏列表', async () => {
    mock.onGet(`${BASE_URL}/portal/search/favorite`).reply(200, []);

    const result = await fetchSearchFavorites('user-1');
    expect(result.data).toHaveLength(0);
  });
});

describe('addSearchFavorite - 收藏搜索关键词', () => {
  it('应成功收藏关键词', async () => {
    mock.onPost(`${BASE_URL}/portal/search/favorite`).reply(200, 1);

    const result = await addSearchFavorite({ userId: 'user-1', keyword: '测试' });
    expect(result.data).toBe(1);
  });

  it('应发送正确的收藏数据', async () => {
    mock.onPost(`${BASE_URL}/portal/search/favorite`).reply(200, 1);

    await addSearchFavorite({ userId: 'user-1', keyword: '测试关键词' });
    expect(mock.history.post[0].params).toBeDefined();
  });

  it('应处理收藏失败', async () => {
    mock.onPost(`${BASE_URL}/portal/search/favorite`).reply(400, 'Validation failed');

    await expect(addSearchFavorite({ userId: 'user-1', keyword: '' })).rejects.toThrow();
  });
});

describe('removeSearchFavorite - 取消收藏', () => {
  it('应成功取消收藏', async () => {
    mock.onDelete(`${BASE_URL}/portal/search/favorite/1`).reply(200);

    await expect(removeSearchFavorite(1, 'user-1')).resolves.toBeDefined();
  });

  it('应传递正确的收藏ID和用户ID', async () => {
    mock.onDelete(`${BASE_URL}/portal/search/favorite/2`).reply(200);

    await removeSearchFavorite(2, 'user-123');
    expect(mock.history.delete[0].params.userId).toBe('user-123');
  });

  it('应处理取消收藏失败', async () => {
    mock.onDelete(`${BASE_URL}/portal/search/favorite/999`).reply(404, 'Not found');

    await expect(removeSearchFavorite(999, 'user-1')).rejects.toThrow();
  });
});

describe('deleteSearchHistory - 删除单条搜索历史', () => {
  it('应成功删除搜索历史', async () => {
    mock.onDelete(`${BASE_URL}/portal/search/history`).reply(200);

    await expect(deleteSearchHistory('user-1', '测试关键词')).resolves.toBeDefined();
  });

  it('应传递正确的用户ID和关键词', async () => {
    mock.onDelete(`${BASE_URL}/portal/search/history`).reply(200);

    await deleteSearchHistory('user-123', '要删除的关键词');
    expect(mock.history.delete[0].params.userId).toBe('user-123');
    expect(mock.history.delete[0].params.keyword).toBe('要删除的关键词');
  });

  it('应处理删除失败', async () => {
    mock.onDelete(`${BASE_URL}/portal/search/history`).reply(500, 'Server error');

    await expect(deleteSearchHistory('user-1', '关键词')).rejects.toThrow();
  });
});

describe('clearSearchHistory - 清空搜索历史', () => {
  it('应成功清空搜索历史', async () => {
    mock.onDelete(`${BASE_URL}/portal/search/history/all`).reply(200);

    await expect(clearSearchHistory('user-1')).resolves.toBeDefined();
  });

  it('应传递 userId 参数', async () => {
    mock.onDelete(`${BASE_URL}/portal/search/history/all`).reply(200);

    await clearSearchHistory('user-456');
    expect(mock.history.delete[0].params.userId).toBe('user-456');
  });

  it('应处理清空失败', async () => {
    mock.onDelete(`${BASE_URL}/portal/search/history/all`).reply(500, 'Server error');

    await expect(clearSearchHistory('user-1')).rejects.toThrow();
  });
});

describe('clearSearchFavorites - 清空搜索收藏', () => {
  it('应成功清空搜索收藏', async () => {
    mock.onDelete(`${BASE_URL}/portal/search/favorite/all`).reply(200);

    await expect(clearSearchFavorites('user-1')).resolves.toBeDefined();
  });

  it('应传递 userId 参数', async () => {
    mock.onDelete(`${BASE_URL}/portal/search/favorite/all`).reply(200);

    await clearSearchFavorites('user-789');
    expect(mock.history.delete[0].params.userId).toBe('user-789');
  });

  it('应处理清空失败', async () => {
    mock.onDelete(`${BASE_URL}/portal/search/favorite/all`).reply(500, 'Server error');

    await expect(clearSearchFavorites('user-1')).rejects.toThrow();
  });
});
