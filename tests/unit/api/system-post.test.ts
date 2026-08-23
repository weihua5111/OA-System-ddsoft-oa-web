/**
 * 岗位管理 API 测试
 * @description 测试 modules/system/post.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchGetPostList,
  fetchGetPostDetail,
  fetchCreatePost,
  fetchUpdatePost,
  fetchBatchDeletePost,
} from '@/service/api/system/post';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchGetPostList - 获取岗位信息列表', () => {
  it('should return post list', async () => {
    const mockData = {
      rows: [{ id: 1, postCode: 'CEO', postName: '首席执行官' }],
      total: 10,
    };
    mock.onGet(`${BASE_URL}/system/post/list`).reply(200, mockData);

    const result = await fetchGetPostList({ pageNum: 1, pageSize: 10 });
    expect(result.data.rows).toHaveLength(1);
  });

  it('should pass search params', async () => {
    mock.onGet(`${BASE_URL}/system/post/list`).reply(200, { rows: [], total: 0 });

    await fetchGetPostList({ postName: '工程师' });
    expect(mock.history.get[0].params.postName).toBe('工程师');
  });
});

describe('fetchGetPostDetail - 获取岗位详情', () => {
  it('should return post detail', async () => {
    const mockData = { id: 1, postCode: 'CEO', postName: '首席执行官', status: '0' };
    mock.onGet(`${BASE_URL}/system/post/detail`).reply(200, mockData);

    const result = await fetchGetPostDetail(1);
    expect(result.data.postCode).toBe('CEO');
  });

  it('should handle string id', async () => {
    const mockData = { id: 'post-001', postCode: 'MGR', postName: '经理' };
    mock.onGet(`${BASE_URL}/system/post/detail`).reply(200, mockData);

    const result = await fetchGetPostDetail('post-001');
    expect(result.data.postName).toBe('经理');
  });
});

describe('fetchCreatePost - 新增岗位信息', () => {
  it('should create post successfully', async () => {
    mock.onPost(`${BASE_URL}/system/post`).reply(200, true);

    const data = { postCode: 'ENG', postName: '工程师', sort: 1 };
    const result = await fetchCreatePost(data);
    expect(result.data).toBe(true);
  });

  it('should send correct data', async () => {
    mock.onPost(`${BASE_URL}/system/post`).reply(200, true);

    const data = { postCode: 'TEST', postName: '测试岗', status: '0' };
    await fetchCreatePost(data);
    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('fetchUpdatePost - 修改岗位信息', () => {
  it('should update post successfully', async () => {
    mock.onPut(`${BASE_URL}/system/post`).reply(200, true);

    const data = { id: 1, postCode: 'ENG', postName: '高级工程师' };
    const result = await fetchUpdatePost(data);
    expect(result.data).toBe(true);
  });
});

describe('fetchBatchDeletePost - 批量删除岗位信息', () => {
  it('should delete posts successfully', async () => {
    mock.onDelete(`${BASE_URL}/system/post/1,2,3`).reply(200, true);

    const result = await fetchBatchDeletePost([1, 2, 3]);
    expect(result.data).toBe(true);
  });

  it('should handle single id', async () => {
    mock.onDelete(`${BASE_URL}/system/post/1`).reply(200, true);

    const result = await fetchBatchDeletePost([1]);
    expect(result.data).toBe(true);
  });
});
