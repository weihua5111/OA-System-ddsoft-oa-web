/**
 * 通知公告 API 测试
 * @description 测试 modules/system/notice.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchGetNoticeList,
  fetchCreateNotice,
  fetchUpdateNotice,
  fetchBatchDeleteNotice,
} from '@/service/api/system/notice';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchGetNoticeList - 获取通知公告列表', () => {
  it('should return notice list', async () => {
    const mockData = {
      rows: [{ id: 1, noticeTitle: '系统公告', noticeType: '1' }],
      total: 10,
    };
    mock.onGet(`${BASE_URL}/system/notice/list`).reply(200, mockData);

    const result = await fetchGetNoticeList({ pageNum: 1, pageSize: 10 });
    expect(result.data.rows).toHaveLength(1);
  });

  it('should pass search params', async () => {
    mock.onGet(`${BASE_URL}/system/notice/list`).reply(200, { rows: [], total: 0 });

    await fetchGetNoticeList({ noticeTitle: '测试公告' });
    expect(mock.history.get[0].params.noticeTitle).toBe('测试公告');
  });
});

describe('fetchCreateNotice - 新增通知公告', () => {
  it('should create notice successfully', async () => {
    mock.onPost(`${BASE_URL}/system/notice`).reply(200, true);

    const data = { noticeTitle: '新公告', noticeContent: '公告内容', noticeType: '1' };
    const result = await fetchCreateNotice(data);
    expect(result.data).toBe(true);
  });

  it('should send correct data', async () => {
    mock.onPost(`${BASE_URL}/system/notice`).reply(200, true);

    const data = { noticeTitle: '测试', noticeType: '2', status: '0' };
    await fetchCreateNotice(data);
    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('fetchUpdateNotice - 修改通知公告', () => {
  it('should update notice successfully', async () => {
    mock.onPut(`${BASE_URL}/system/notice`).reply(200, true);

    const data = { id: 1, noticeTitle: '已更新', noticeType: '1' };
    const result = await fetchUpdateNotice(data);
    expect(result.data).toBe(true);
  });
});

describe('fetchBatchDeleteNotice - 批量删除通知公告', () => {
  it('should delete notices successfully', async () => {
    mock.onDelete(`${BASE_URL}/system/notice/1,2,3`).reply(200, true);

    const result = await fetchBatchDeleteNotice([1, 2, 3]);
    expect(result.data).toBe(true);
  });

  it('should handle single id', async () => {
    mock.onDelete(`${BASE_URL}/system/notice/1`).reply(200, true);

    const result = await fetchBatchDeleteNotice([1]);
    expect(result.data).toBe(true);
  });
});
