/**
 * 图集管理 API 测试
 * @description 测试 atlas/index.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchAtlasList,
  fetchAtlasDetail,
  createAtlas,
  updateAtlas,
  deleteAtlas,
} from '@/service/api/atlas';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchAtlasList - 获取图集列表', () => {
  it('应返回图集列表', async () => {
    const mockData = [
      { id: '1', name: '图集1', cover: 'http://example.com/cover1.jpg' },
      { id: '2', name: '图集2', cover: 'http://example.com/cover2.jpg' }
    ];
    mock.onGet(`${BASE_URL}/portal/atlas/list`).reply(200, mockData);

    const result = await fetchAtlasList();
    expect(result.data).toHaveLength(2);
  });

  it('应处理空数据', async () => {
    mock.onGet(`${BASE_URL}/portal/atlas/list`).reply(200, []);

    const result = await fetchAtlasList();
    expect(result.data).toHaveLength(0);
  });

  it('应处理 API 错误', async () => {
    mock.onGet(`${BASE_URL}/portal/atlas/list`).reply(500, 'Server error');

    await expect(fetchAtlasList()).rejects.toThrow();
  });
});

describe('fetchAtlasDetail - 获取图集详情', () => {
  it('应返回图集详情', async () => {
    const mockData = { id: '1', name: '图集详情', images: ['img1.jpg', 'img2.jpg'] };
    mock.onGet(`${BASE_URL}/portal/atlas/detail/1`).reply(200, mockData);

    const result = await fetchAtlasDetail('1');
    expect(result.data.name).toBe('图集详情');
  });

  it('应传递正确的图集ID', async () => {
    mock.onGet(`${BASE_URL}/portal/atlas/detail/atlas-123`).reply(200, { id: 'atlas-123' });

    const result = await fetchAtlasDetail('atlas-123');
    expect(result.data.id).toBe('atlas-123');
  });

  it('应处理 404 错误', async () => {
    mock.onGet(`${BASE_URL}/portal/atlas/detail/999`).reply(404, 'Not found');

    await expect(fetchAtlasDetail('999')).rejects.toThrow();
  });
});

describe('createAtlas - 创建图集', () => {
  it('应成功创建图集', async () => {
    mock.onPost(`${BASE_URL}/portal/atlas`).reply(200);

    await expect(createAtlas({ name: '新图集' })).resolves.toBeDefined();
  });

  it('应发送正确的图集数据', async () => {
    mock.onPost(`${BASE_URL}/portal/atlas`).reply(200);

    await createAtlas({ name: '测试图集', cover: 'http://example.com/cover.jpg' });
    expect(mock.history.post[0].data.name).toBe('测试图集');
  });

  it('应处理创建失败', async () => {
    mock.onPost(`${BASE_URL}/portal/atlas`).reply(400, 'Validation failed');

    await expect(createAtlas({ name: '' })).rejects.toThrow();
  });
});

describe('updateAtlas - 更新图集', () => {
  it('应成功更新图集', async () => {
    mock.onPut(`${BASE_URL}/portal/atlas`).reply(200);

    await expect(updateAtlas({ id: '1', name: '更新后的图集' })).resolves.toBeDefined();
  });

  it('应发送正确的更新数据', async () => {
    mock.onPut(`${BASE_URL}/portal/atlas`).reply(200);

    await updateAtlas({ id: '1', name: '修改后的名称' });
    expect(mock.history.put[0].data.name).toBe('修改后的名称');
  });
});

describe('deleteAtlas - 删除图集', () => {
  it('应成功删除图集', async () => {
    mock.onDelete(`${BASE_URL}/portal/atlas/1`).reply(200);

    await expect(deleteAtlas('1')).resolves.toBeDefined();
  });

  it('应传递正确的图集ID', async () => {
    mock.onDelete(`${BASE_URL}/portal/atlas/atlas-123`).reply(200);

    await deleteAtlas('atlas-123');
    expect(mock.history.delete[0].url).toContain('atlas-123');
  });

  it('应处理删除失败', async () => {
    mock.onDelete(`${BASE_URL}/portal/atlas/999`).reply(404, 'Not found');

    await expect(deleteAtlas('999')).rejects.toThrow();
  });
});
