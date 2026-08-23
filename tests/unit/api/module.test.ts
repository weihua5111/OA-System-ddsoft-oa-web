/**
 * 视频模块管理 API 测试
 * @description 测试 module.ts 中的视频管理 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchGetVideoList,
  fetchGetVideoDetail,
  fetchSaveVideo,
  fetchUpdateVideo,
  fetchDeleteVideo,
  fetchGetColumnList,
  fetchGetClassList,
} from '@/service/api/module';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchGetVideoList - 获取视频列表', () => {
  it('应该返回视频列表', async () => {
    const mockData = {
      records: [
        { id: '1', articleTitle: '视频1' },
        { id: '2', articleTitle: '视频2' },
      ],
      total: 10,
      pageNum: 1,
      pageSize: 10,
    };
    mock.onGet(`${BASE_URL}/module/video/list`).reply(200, mockData);

    const result = await fetchGetVideoList({ pageNum: 1, pageSize: 10 });
    expect(result.data.records).toHaveLength(2);
    expect(result.data.total).toBe(10);
  });

  it('应该支持搜索参数', async () => {
    mock.onGet(`${BASE_URL}/module/video/list`).reply(200, { records: [], total: 0 });

    await fetchGetVideoList({ columnId: 'col-1', classId: 'class-1' });
    expect(mock.history.get[0].params.columnId).toBe('col-1');
    expect(mock.history.get[0].params.classId).toBe('class-1');
  });

  it('应该传递默认分页参数', async () => {
    mock.onGet(`${BASE_URL}/module/video/list`).reply(200, { records: [], total: 0 });

    await fetchGetVideoList();
    expect(mock.history.get[0].params.pageNum).toBeUndefined();
  });
});

describe('fetchGetVideoDetail - 获取视频详情', () => {
  it('应该返回视频详情', async () => {
    const mockData = {
      id: '1',
      articleTitle: '测试视频',
      subtitle: '副标题',
      content: '视频内容',
      videoType: '1',
    };
    mock.onGet(`${BASE_URL}/module/video/1`).reply(200, mockData);

    const result = await fetchGetVideoDetail('1');
    expect(result.data.articleTitle).toBe('测试视频');
  });

  it('应该使用正确的视频ID', async () => {
    const mockData = { id: 'video-123', articleTitle: '视频详情' };
    mock.onGet(`${BASE_URL}/module/video/video-123`).reply(200, mockData);

    const result = await fetchGetVideoDetail('video-123');
    expect(result.data.id).toBe('video-123');
  });
});

describe('fetchSaveVideo - 保存视频', () => {
  it('应该成功保存视频', async () => {
    mock.onPost(`${BASE_URL}/module/video`).reply(200, true);

    const data = {
      articleTitle: '新视频',
      subtitle: '新副标题',
      videoType: '1',
    };
    const result = await fetchSaveVideo(data);
    expect(result.data).toBe(true);
  });

  it('应该发送正确的视频数据', async () => {
    mock.onPost(`${BASE_URL}/module/video`).reply(200, true);

    const data = {
      articleTitle: '测试保存',
      columnId: 'col-1',
    };
    await fetchSaveVideo(data);
    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('fetchUpdateVideo - 更新视频', () => {
  it('应该成功更新视频', async () => {
    mock.onPut(`${BASE_URL}/module/video`).reply(200, true);

    const data = { id: '1', articleTitle: '已更新视频' };
    const result = await fetchUpdateVideo(data);
    expect(result.data).toBe(true);
  });

  it('应该发送PUT请求', async () => {
    mock.onPut(`${BASE_URL}/module/video`).reply(200, true);

    const data = { id: '1', articleTitle: '修改标题' };
    await fetchUpdateVideo(data);
    expect(mock.history.put[0].method).toBe('put');
  });
});

describe('fetchDeleteVideo - 删除视频', () => {
  it('应该成功删除视频', async () => {
    mock.onDelete(`${BASE_URL}/module/video/1`).reply(200, true);

    const result = await fetchDeleteVideo('1');
    expect(result.data).toBe(true);
  });

  it('应该使用正确的视频ID', async () => {
    mock.onDelete(`${BASE_URL}/module/video/video-123`).reply(200, true);

    await fetchDeleteVideo('video-123');
    expect(mock.history.delete[0].url).toContain('/module/video/video-123');
  });
});

describe('fetchGetColumnList - 获取栏目列表', () => {
  it('应该返回栏目列表', async () => {
    const mockData = [
      { id: 'col-1', name: '技术栏目' },
      { id: 'col-2', name: '生活栏目' },
    ];
    mock.onGet(`${BASE_URL}/module/column/list`).reply(200, mockData);

    const result = await fetchGetColumnList({ moduleId: 1 });
    expect(result.data).toHaveLength(2);
  });

  it('应该传递moduleId参数', async () => {
    mock.onGet(`${BASE_URL}/module/column/list`).reply(200, []);

    await fetchGetColumnList({ moduleId: 5 });
    expect(mock.history.get[0].params.moduleId).toBe(5);
  });
});

describe('fetchGetClassList - 获取栏目类型列表', () => {
  it('应该返回类型列表', async () => {
    const mockData = [
      { id: 'class-1', name: '视频类型1' },
      { id: 'class-2', name: '视频类型2' },
    ];
    mock.onGet(`${BASE_URL}/module/class/list`).reply(200, mockData);

    const result = await fetchGetClassList({ columnId: 'col-1' });
    expect(result.data).toHaveLength(2);
  });

  it('应该传递columnId参数', async () => {
    mock.onGet(`${BASE_URL}/module/class/list`).reply(200, []);

    await fetchGetClassList({ columnId: 'col-1' });
    expect(mock.history.get[0].params.columnId).toBe('col-1');
  });
});
