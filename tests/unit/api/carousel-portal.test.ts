/**
 * 门户轮播图 API 测试
 * @description 测试 carousel/index.ts 中的所有 API 方法（门户端轮播图）
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchActiveCarousels,
  fetchAllCarousels,
  fetchCarouselList,
  fetchCarouselById,
  createCarousel,
  updateCarousel,
  deleteCarousel,
  batchDeleteCarousel,
  toggleCarouselStatus,
  batchUpdateSortOrder,
  saveCarousel,
} from '@/service/api/carousel/index';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchActiveCarousels - 获取已启用轮播图列表', () => {
  it('should return active carousels', async () => {
    const mockData = [
      { id: 1, name: 'Banner1', title: '首页Banner1', image: '/img/banner1.jpg', status: 1 },
      { id: 2, name: 'Banner2', title: '首页Banner2', image: '/img/banner2.jpg', status: 1 },
    ];
    mock.onGet(`${BASE_URL}/portal/carousel/list`).reply(200, mockData);

    const result = await fetchActiveCarousels();
    expect(result.data).toHaveLength(2);
  });

  it('should handle empty list', async () => {
    mock.onGet(`${BASE_URL}/portal/carousel/list`).reply(200, []);

    const result = await fetchActiveCarousels();
    expect(result.data).toHaveLength(0);
  });
});

describe('fetchAllCarousels (portal) - 获取所有轮播图列表', () => {
  it('should return all carousels', async () => {
    const mockData = [{ id: 1, name: '全部轮播图' }];
    mock.onGet(`${BASE_URL}/portal/carousel/all`).reply(200, mockData);

    const result = await fetchAllCarousels();
    expect(result.data).toHaveLength(1);
  });
});

describe('fetchCarouselList (portal) - 分页获取轮播图列表', () => {
  it('should return paged carousel list', async () => {
    const mockData = [
      { id: 1, name: '轮播图1' },
      { id: 2, name: '轮播图2' },
    ];
    mock.onGet(`${BASE_URL}/portal/carousel/list/paged`).reply(200, mockData);

    const result = await fetchCarouselList({ pageNo: 1, pageSize: 10 });
    expect(result.data).toHaveLength(2);
  });

  it('should pass pagination params', async () => {
    mock.onGet(`${BASE_URL}/portal/carousel/list/paged`).reply(200, []);

    await fetchCarouselList({ pageNo: 2, pageSize: 20, keyword: '首页', status: 1 });
    expect(mock.history.get[0].params.pageNo).toBe(2);
    expect(mock.history.get[0].params.keyword).toBe('首页');
  });
});

describe('fetchCarouselById (portal) - 获取轮播图详情', () => {
  it('should return carousel detail', async () => {
    const mockData = { id: 5, name: '轮播图详情', title: '详情标题' };
    mock.onGet(`${BASE_URL}/portal/carousel/5`).reply(200, mockData);

    const result = await fetchCarouselById(5);
    expect(result.data.title).toBe('详情标题');
  });

  it('should handle 404 error', async () => {
    mock.onGet(`${BASE_URL}/portal/carousel/999`).reply(404, 'Not found');

    await expect(fetchCarouselById(999)).rejects.toThrow();
  });
});

describe('createCarousel (portal) - 创建轮播图', () => {
  it('should create carousel successfully', async () => {
    mock.onPost(`${BASE_URL}/portal/carousel`).reply(200, 10);

    const result = await createCarousel({ name: '新轮播图', title: '新标题', image: '/img/new.jpg' });
    expect(result.data).toBe(10);
  });
});

describe('updateCarousel (portal) - 更新轮播图', () => {
  it('should update carousel successfully', async () => {
    mock.onPut(`${BASE_URL}/portal/carousel/5`).reply(200);

    await expect(updateCarousel(5, { name: '更新轮播图' })).resolves.toBeDefined();
  });
});

describe('deleteCarousel (portal) - 删除轮播图', () => {
  it('should delete carousel successfully', async () => {
    mock.onDelete(`${BASE_URL}/portal/carousel/5`).reply(200);

    await expect(deleteCarousel(5)).resolves.toBeDefined();
  });
});

describe('batchDeleteCarousel - 批量删除轮播图', () => {
  it('should batch delete successfully', async () => {
    mock.onDelete(`${BASE_URL}/portal/carousel/batch`).reply(200);

    await expect(batchDeleteCarousel([1, 2, 3])).resolves.toBeDefined();
  });
});

describe('toggleCarouselStatus - 切换轮播图状态', () => {
  it('should toggle status successfully', async () => {
    mock.onPut(`${BASE_URL}/portal/carousel/5/toggle`).reply(200);

    await expect(toggleCarouselStatus(5)).resolves.toBeDefined();
  });
});

describe('batchUpdateSortOrder - 批量更新排序', () => {
  it('should update sort order successfully', async () => {
    mock.onPut(`${BASE_URL}/portal/carousel/sort`).reply(200);

    await expect(batchUpdateSortOrder([3, 1, 2])).resolves.toBeDefined();
  });
});

describe('saveCarousel - 保存轮播图（兼容旧API）', () => {
  it('should call createCarousel when no id provided', async () => {
    mock.onPost(`${BASE_URL}/portal/carousel`).reply(200, 20);

    const result = await saveCarousel({ name: '新保存', title: '标题' });
    expect(result.data).toBe(20);
  });

  it('should call updateCarousel when id provided', async () => {
    mock.onPut(`${BASE_URL}/portal/carousel/15`).reply(200);

    await expect(saveCarousel({ id: 15, name: '更新保存' })).resolves.toBeDefined();
  });
});
