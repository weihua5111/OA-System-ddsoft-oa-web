/**
 * 轮播图 API 测试
 * @description 测试 carousel.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchCarouselList,
  fetchAllCarousels,
  fetchCarouselById,
  createCarousel,
  updateCarousel,
  deleteCarousel,
  toggleCarouselStatus,
  uploadCarouselImage,
  batchUpdateSort,
  exportCarousels,
} from '@/service/api/carousel';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchCarouselList - 获取轮播图列表', () => {
  it('应返回轮播图列表', async () => {
    const mockData = {
      list: [
        { id: 1, name: '轮播图1', image: 'http://example.com/1.jpg', status: 1 },
        { id: 2, name: '轮播图2', image: 'http://example.com/2.jpg', status: 1 }
      ],
      total: 2,
      pageNo: 1,
      pageSize: 10
    };
    mock.onGet(`${BASE_URL}/admin/carousel/list`).reply(200, mockData);

    const result = await fetchCarouselList({ pageNo: 1, pageSize: 10 });
    expect(result.data.list).toHaveLength(2);
  });

  it('应发送正确的分页参数', async () => {
    mock.onGet(`${BASE_URL}/admin/carousel/list`).reply(200, { list: [], total: 0, pageNo: 1, pageSize: 1 });

    await fetchCarouselList({ pageNo: 3, pageSize: 5 });
    expect(mock.history.get[0].params.pageNo).toBe(3);
    expect(mock.history.get[0].params.pageSize).toBe(5);
  });

  it('应支持筛选参数', async () => {
    mock.onGet(`${BASE_URL}/admin/carousel/list`).reply(200, { list: [], total: 0 });

    await fetchCarouselList({ type: 'home', status: 1 });
    expect(mock.history.get[0].params.type).toBe('home');
  });

  it('应处理空数据', async () => {
    mock.onGet(`${BASE_URL}/admin/carousel/list`).reply(200, { list: [], total: 0 });

    const result = await fetchCarouselList({});
    expect(result.data.list).toHaveLength(0);
  });
});

describe('fetchAllCarousels - 获取所有轮播图', () => {
  it('应返回所有轮播图', async () => {
    const mockData = [
      { id: 1, name: '轮播图1' },
      { id: 2, name: '轮播图2' }
    ];
    mock.onGet(`${BASE_URL}/admin/carousel/all`).reply(200, mockData);

    const result = await fetchAllCarousels();
    expect(result.data).toHaveLength(2);
  });

  it('应处理 API 错误', async () => {
    mock.onGet(`${BASE_URL}/admin/carousel/all`).reply(500, 'Server error');

    await expect(fetchAllCarousels()).rejects.toThrow();
  });
});

describe('fetchCarouselById - 获取轮播图详情', () => {
  it('应返回轮播图详情', async () => {
    const mockData = { id: 1, name: '轮播图详情', image: 'http://example.com/detail.jpg' };
    mock.onGet(`${BASE_URL}/admin/carousel/1`).reply(200, mockData);

    const result = await fetchCarouselById(1);
    expect(result.data.name).toBe('轮播图详情');
  });

  it('应支持字符串类型ID', async () => {
    mock.onGet(`${BASE_URL}/admin/carousel/carousel-123`).reply(200, { id: 'carousel-123' });

    const result = await fetchCarouselById('carousel-123');
    expect(result.data.id).toBe('carousel-123');
  });

  it('应处理 404 错误', async () => {
    mock.onGet(`${BASE_URL}/admin/carousel/999`).reply(404, 'Not found');

    await expect(fetchCarouselById(999)).rejects.toThrow();
  });
});

describe('createCarousel - 创建轮播图', () => {
  it('应成功创建轮播图', async () => {
    mock.onPost(`${BASE_URL}/admin/carousel`).reply(200, { id: 1 });

    const result = await createCarousel({ name: '新轮播图', image: 'http://example.com/new.jpg' });
    expect(result.data.id).toBe(1);
  });

  it('应发送正确的轮播图数据', async () => {
    mock.onPost(`${BASE_URL}/admin/carousel`).reply(200, { id: 1 });

    await createCarousel({ name: '测试轮播图', url: 'http://example.com', sort: 1 });
    expect(mock.history.post[0].data.name).toBe('测试轮播图');
  });

  it('应处理创建失败', async () => {
    mock.onPost(`${BASE_URL}/admin/carousel`).reply(400, 'Validation failed');

    await expect(createCarousel({ name: '' })).rejects.toThrow();
  });
});

describe('updateCarousel - 更新轮播图', () => {
  it('应成功更新轮播图', async () => {
    mock.onPut(`${BASE_URL}/admin/carousel/1`).reply(200);

    await expect(updateCarousel(1, { name: '更新后的轮播图' })).resolves.toBeDefined();
  });

  it('应发送正确的更新数据', async () => {
    mock.onPut(`${BASE_URL}/admin/carousel/1`).reply(200);

    await updateCarousel(1, { name: '修改后的名称', image: 'http://example.com/new.jpg' });
    expect(mock.history.put[0].data.name).toBe('修改后的名称');
  });

  it('应传递正确的轮播图ID', async () => {
    mock.onPut(`${BASE_URL}/admin/carousel/carousel-123`).reply(200);

    await updateCarousel('carousel-123', { name: '更新' });
    expect(mock.history.put[0].url).toContain('carousel-123');
  });
});

describe('deleteCarousel - 删除轮播图', () => {
  it('应成功删除轮播图', async () => {
    mock.onDelete(`${BASE_URL}/admin/carousel/1`).reply(200);

    await expect(deleteCarousel(1)).resolves.toBeDefined();
  });

  it('应支持字符串类型ID', async () => {
    mock.onDelete(`${BASE_URL}/admin/carousel/carousel-123`).reply(200);

    await deleteCarousel('carousel-123');
    expect(mock.history.delete[0].url).toContain('carousel-123');
  });

  it('应处理删除失败', async () => {
    mock.onDelete(`${BASE_URL}/admin/carousel/999`).reply(404, 'Not found');

    await expect(deleteCarousel(999)).rejects.toThrow();
  });
});

describe('toggleCarouselStatus - 切换轮播图状态', () => {
  it('应成功切换状态', async () => {
    mock.onPatch(`${BASE_URL}/admin/carousel/1/toggle`).reply(200);

    await expect(toggleCarouselStatus(1)).resolves.toBeDefined();
  });

  it('应传递正确的轮播图ID', async () => {
    mock.onPatch(`${BASE_URL}/admin/carousel/carousel-123/toggle`).reply(200);

    await toggleCarouselStatus('carousel-123');
    expect(mock.history.patch[0].url).toContain('carousel-123');
  });
});

describe('uploadCarouselImage - 上传轮播图片', () => {
  it('应成功上传图片', async () => {
    const mockData = [{ url: 'http://example.com/uploaded.jpg' }];
    mock.onPost(`${BASE_URL}/admin/carousel/upload`).reply(200, mockData);

    const mockFile = new File([''], 'test.jpg', { type: 'image/jpeg' });
    const result = await uploadCarouselImage(mockFile);
    expect(result.data).toHaveLength(1);
  });

  it('应使用正确的Content-Type', async () => {
    mock.onPost(`${BASE_URL}/admin/carousel/upload`).reply(200, []);

    const mockFile = new File([''], 'test.jpg', { type: 'image/jpeg' });
    await uploadCarouselImage(mockFile);
    expect(mock.history.post[0].headers['Content-Type']).toContain('multipart/form-data');
  });
});

describe('batchUpdateSort - 批量更新排序', () => {
  it('应成功批量更新排序', async () => {
    mock.onPut(`${BASE_URL}/admin/carousel/batch/sort`).reply(200);

    await expect(batchUpdateSort([3, 1, 2])).resolves.toBeDefined();
  });

  it('应发送正确的ID数组', async () => {
    mock.onPut(`${BASE_URL}/admin/carousel/batch/sort`).reply(200);

    await batchUpdateSort([1, 2, 3]);
    expect(mock.history.put[0].data.ids).toEqual([1, 2, 3]);
  });
});

describe('exportCarousels - 导出轮播图', () => {
  it('应成功导出轮播图', async () => {
    const blobData = new Blob(['id,name\n1,轮播图1'], { type: 'text/csv' });
    mock.onGet(`${BASE_URL}/admin/carousel/export`).reply(200, blobData);

    const result = await exportCarousels();
    expect(result).resolves.toBeDefined();
  });

  it('应支持筛选参数', async () => {
    const blobData = new Blob([''], { type: 'text/csv' });
    mock.onGet(`${BASE_URL}/admin/carousel/export`).reply(200, blobData);

    await exportCarousels({ type: 'home', status: 1 });
    expect(mock.history.get[0].params.type).toBe('home');
  });
});
