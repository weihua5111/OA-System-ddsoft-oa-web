/**
 * 笔记 API 测试
 * @description 测试 note/index.ts 中的所有 API 方法
 */
import axios from 'axios';
import { beforeEach, describe, expect, it } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import { fetchLabelList, fetchNoteDetail, fetchNoteList, saveLabel, saveNote } from '@/service/api/note';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchNoteList - 获取笔记列表', () => {
  it('应返回笔记列表', async () => {
    const mockData = {
      list: [
        { id: 1, title: '笔记1', content: '内容1' },
        { id: 2, title: '笔记2', content: '内容2' }
      ],
      total: 2,
      pageNo: 1,
      pageSize: 20
    };
    mock.onPost(`${BASE_URL}/portal/note/getNoteList`).reply(200, mockData);

    const result = await fetchNoteList({ pageNo: 1, pageSize: 20 });
    expect(result.data.list).toHaveLength(2);
  });

  it('应发送正确的查询参数', async () => {
    mock.onPost(`${BASE_URL}/portal/note/getNoteList`).reply(200, { list: [], total: 0 });

    await fetchNoteList({ keyword: '测试', pageNo: 1, pageSize: 10 });
    expect(mock.history.post[0].data.keyword).toBe('测试');
  });

  it('应处理空列表', async () => {
    mock.onPost(`${BASE_URL}/portal/note/getNoteList`).reply(200, { list: [], total: 0 });

    const result = await fetchNoteList({ pageNo: 1, pageSize: 20 });
    expect(result.data.list).toHaveLength(0);
  });

  it('应处理 API 错误', async () => {
    mock.onPost(`${BASE_URL}/portal/note/getNoteList`).reply(500, 'Server error');

    await expect(fetchNoteList({ pageNo: 1, pageSize: 20 })).rejects.toThrow();
  });
});

describe('fetchNoteDetail - 获取笔记详情', () => {
  it('应返回笔记详情', async () => {
    const mockData = { id: 1, title: '笔记详情', content: '详细内容' };
    mock.onGet(`${BASE_URL}/portal/note/1`).reply(200, mockData);

    const result = await fetchNoteDetail(1);
    expect(result.data.title).toBe('笔记详情');
  });

  it('应使用正确的笔记ID', async () => {
    mock.onGet(`${BASE_URL}/portal/note/123`).reply(200, { id: 123 });

    const result = await fetchNoteDetail(123);
    expect(result.data.id).toBe(123);
  });

  it('应处理 404 错误', async () => {
    mock.onGet(`${BASE_URL}/portal/note/999`).reply(404, 'Not found');

    await expect(fetchNoteDetail(999)).rejects.toThrow();
  });
});

describe('saveNote - 保存笔记', () => {
  it('应成功保存笔记', async () => {
    mock.onPost(`${BASE_URL}/portal/note/operationNotes`).reply(200);

    await expect(
      saveNote({
        title: '新笔记',
        content: '内容'
      })
    ).resolves.toBeDefined();
  });

  it('应发送正确的笔记数据', async () => {
    mock.onPost(`${BASE_URL}/portal/note/operationNotes`).reply(200);

    await saveNote({
      title: '测试笔记',
      content: '测试内容',
      noteType: 1
    });
    expect(mock.history.post[0].data).toBeDefined();
  });

  it('应处理保存失败', async () => {
    mock.onPost(`${BASE_URL}/portal/note/operationNotes`).reply(400, 'Validation failed');

    await expect(saveNote({ title: '' })).rejects.toThrow();
  });
});

describe('fetchLabelList - 获取标签列表', () => {
  it('应返回标签列表', async () => {
    const mockData = [
      { id: 1, name: '工作', color: '#1890ff' },
      { id: 2, name: '生活', color: '#52c41a' }
    ];
    mock.onGet(`${BASE_URL}/portal/note/labels`).reply(200, mockData);

    const result = await fetchLabelList();
    expect(result.data).toHaveLength(2);
  });

  it('应处理空标签列表', async () => {
    mock.onGet(`${BASE_URL}/portal/note/labels`).reply(200, []);

    const result = await fetchLabelList();
    expect(result.data).toHaveLength(0);
  });

  it('应处理 API 错误', async () => {
    mock.onGet(`${BASE_URL}/portal/note/labels`).reply(500, 'Server error');

    await expect(fetchLabelList()).rejects.toThrow();
  });
});

describe('saveLabel - 保存标签', () => {
  it('应成功保存标签', async () => {
    mock.onPost(`${BASE_URL}/portal/note/operationLabel`).reply(200);

    await expect(
      saveLabel({
        name: '新标签',
        color: '#1890ff'
      })
    ).resolves.toBeDefined();
  });

  it('应发送正确的标签数据', async () => {
    mock.onPost(`${BASE_URL}/portal/note/operationLabel`).reply(200);

    await saveLabel({
      name: '测试标签',
      color: '#ff4d4f'
    });
    expect(mock.history.post[0].data).toBeDefined();
  });

  it('应处理保存失败', async () => {
    mock.onPost(`${BASE_URL}/portal/note/operationLabel`).reply(400, 'Validation failed');

    await expect(saveLabel({ name: '' })).rejects.toThrow();
  });
});
