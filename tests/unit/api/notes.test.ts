/**
 * 笔记管理 API 测试
 * @description 测试 notes/index.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchNoteList,
  fetchTopNotes,
  fetchStarNotes,
  fetchNoteDetail,
  searchNotes,
  createNote,
  updateNote,
  deleteNote,
  permanentDeleteNote,
  restoreNote,
  toggleNoteTop,
  toggleNoteStar,
  fetchNoteLabels,
  createNoteLabel,
  deleteNoteLabel,
  fetchNoteShares,
  createNoteShare,
  fetchShareByCode,
  disableNoteShare,
  fetchNoteRecords
} from '@/service/api/notes';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchNoteList - 获取笔记列表', () => {
  it('应返回笔记列表', async () => {
    const mockData = [
      { id: 1, title: '笔记1', userId: 'user-1' },
      { id: 2, title: '笔记2', userId: 'user-1' }
    ];
    mock.onGet(`${BASE_URL}/portal/note/list`).reply(200, mockData);

    const result = await fetchNoteList({ userId: 'user-1', page: 1, pageSize: 20 });
    expect(result.data).toHaveLength(2);
  });

  it('应传递分页参数', async () => {
    mock.onGet(`${BASE_URL}/portal/note/list`).reply(200, []);

    await fetchNoteList({ userId: 'user-1', page: 2, pageSize: 10 });
    expect(mock.history.get[0].params.page).toBe(2);
    expect(mock.history.get[0].params.pageSize).toBe(10);
  });

  it('应处理空列表', async () => {
    mock.onGet(`${BASE_URL}/portal/note/list`).reply(200, []);

    const result = await fetchNoteList({ userId: 'user-1' });
    expect(result.data).toHaveLength(0);
  });
});

describe('fetchTopNotes - 获取置顶笔记', () => {
  it('应返回置顶笔记列表', async () => {
    const mockData = [
      { id: 1, title: '置顶笔记1', topFlag: '1' },
      { id: 2, title: '置顶笔记2', topFlag: '1' }
    ];
    mock.onGet(`${BASE_URL}/portal/note/top`).reply(200, mockData);

    const result = await fetchTopNotes('user-1');
    expect(result.data).toHaveLength(2);
  });

  it('应传递 userId 参数', async () => {
    mock.onGet(`${BASE_URL}/portal/note/top`).reply(200, []);

    await fetchTopNotes('user-123');
    expect(mock.history.get[0].params.userId).toBe('user-123');
  });
});

describe('fetchStarNotes - 获取星标笔记', () => {
  it('应返回星标笔记列表', async () => {
    const mockData = [
      { id: 1, title: '星标笔记1', starFlag: '1' }
    ];
    mock.onGet(`${BASE_URL}/portal/note/star`).reply(200, mockData);

    const result = await fetchStarNotes('user-1');
    expect(result.data).toHaveLength(1);
  });

  it('应传递 userId 参数', async () => {
    mock.onGet(`${BASE_URL}/portal/note/star`).reply(200, []);

    await fetchStarNotes('user-456');
    expect(mock.history.get[0].params.userId).toBe('user-456');
  });
});

describe('fetchNoteDetail - 获取笔记详情', () => {
  it('应返回笔记详情', async () => {
    const mockData = { id: 1, title: '笔记详情', content: '详细内容', userId: 'user-1' };
    mock.onGet(`${BASE_URL}/portal/note/1`).reply(200, mockData);

    const result = await fetchNoteDetail(1, 'user-1');
    expect(result.data.title).toBe('笔记详情');
  });

  it('应传递笔记ID和用户ID', async () => {
    mock.onGet(`${BASE_URL}/portal/note/123`).reply(200, {});

    await fetchNoteDetail(123, 'user-789');
    expect(mock.history.get[0].params.userId).toBe('user-789');
  });

  it('应处理 404 错误', async () => {
    mock.onGet(`${BASE_URL}/portal/note/999`).reply(404, 'Not found');

    await expect(fetchNoteDetail(999, 'user-1')).rejects.toThrow();
  });
});

describe('searchNotes - 搜索笔记', () => {
  it('应返回搜索结果', async () => {
    const mockData = [
      { id: 1, title: '搜索结果1' },
      { id: 2, title: '搜索结果2' }
    ];
    mock.onGet(`${BASE_URL}/portal/note/search`).reply(200, mockData);

    const result = await searchNotes('user-1', '测试');
    expect(result.data).toHaveLength(2);
  });

  it('应传递搜索关键词', async () => {
    mock.onGet(`${BASE_URL}/portal/note/search`).reply(200, []);

    await searchNotes('user-1', '关键字');
    expect(mock.history.get[0].params.keyword).toBe('关键字');
  });

  it('应处理空搜索结果', async () => {
    mock.onGet(`${BASE_URL}/portal/note/search`).reply(200, []);

    const result = await searchNotes('user-1', '不存在');
    expect(result.data).toHaveLength(0);
  });
});

describe('createNote - 创建笔记', () => {
  it('应成功创建笔记', async () => {
    mock.onPost(`${BASE_URL}/portal/note`).reply(200, 1);

    const result = await createNote({ title: '新笔记', content: '内容' });
    expect(result.data).toBe(1);
  });

  it('应发送正确的笔记数据', async () => {
    mock.onPost(`${BASE_URL}/portal/note`).reply(200, 1);

    await createNote({
      title: '测试笔记',
      content: '测试内容',
      noteType: 1,
      category: '工作'
    });
    expect(mock.history.post[0].data).toBeDefined();
  });

  it('应处理创建失败', async () => {
    mock.onPost(`${BASE_URL}/portal/note`).reply(400, 'Validation failed');

    await expect(createNote({ title: '' })).rejects.toThrow();
  });
});

describe('updateNote - 更新笔记', () => {
  it('应成功更新笔记', async () => {
    mock.onPut(`${BASE_URL}/portal/note/1`).reply(200);

    await expect(updateNote(1, { title: '更新后' })).resolves.toBeDefined();
  });

  it('应发送更新的数据', async () => {
    mock.onPut(`${BASE_URL}/portal/note/1`).reply(200);

    await updateNote(1, { title: '新标题', content: '新内容' });
    expect(mock.history.put[0].data).toBeDefined();
  });
});

describe('deleteNote - 删除笔记', () => {
  it('应成功删除笔记', async () => {
    mock.onDelete(`${BASE_URL}/portal/note/1`).reply(200);

    await expect(deleteNote(1, 'user-1')).resolves.toBeDefined();
  });

  it('应传递正确的参数', async () => {
    mock.onDelete(`${BASE_URL}/portal/note/2`).reply(200);

    await deleteNote(2, 'user-123');
    expect(mock.history.delete[0].params.userId).toBe('user-123');
  });
});

describe('permanentDeleteNote - 永久删除笔记', () => {
  it('应成功永久删除笔记', async () => {
    mock.onDelete(`${BASE_URL}/portal/note/1/permanent`).reply(200);

    await expect(permanentDeleteNote(1, 'user-1')).resolves.toBeDefined();
  });

  it('应传递正确的参数', async () => {
    mock.onDelete(`${BASE_URL}/portal/note/2/permanent`).reply(200);

    await permanentDeleteNote(2, 'user-456');
    expect(mock.history.delete[0].params.userId).toBe('user-456');
  });
});

describe('restoreNote - 恢复笔记', () => {
  it('应成功恢复笔记', async () => {
    mock.onPost(`${BASE_URL}/portal/note/1/restore`).reply(200);

    await expect(restoreNote(1, 'user-1')).resolves.toBeDefined();
  });

  it('应传递正确的参数', async () => {
    mock.onPost(`${BASE_URL}/portal/note/2/restore`).reply(200);

    await restoreNote(2, 'user-789');
    expect(mock.history.post[0].params.userId).toBe('user-789');
  });
});

describe('toggleNoteTop - 切换置顶状态', () => {
  it('应成功切换置顶状态', async () => {
    mock.onPut(`${BASE_URL}/portal/note/1/top`).reply(200);

    await expect(toggleNoteTop(1, 'user-1')).resolves.toBeDefined();
  });

  it('应传递正确的参数', async () => {
    mock.onPut(`${BASE_URL}/portal/note/2/top`).reply(200);

    await toggleNoteTop(2, 'user-123');
    expect(mock.history.put[0].params.userId).toBe('user-123');
  });
});

describe('toggleNoteStar - 切换星标状态', () => {
  it('应成功切换星标状态', async () => {
    mock.onPut(`${BASE_URL}/portal/note/1/star`).reply(200);

    await expect(toggleNoteStar(1, 'user-1')).resolves.toBeDefined();
  });

  it('应传递正确的参数', async () => {
    mock.onPut(`${BASE_URL}/portal/note/2/star`).reply(200);

    await toggleNoteStar(2, 'user-456');
    expect(mock.history.put[0].params.userId).toBe('user-456');
  });
});

describe('fetchNoteLabels - 获取标签列表', () => {
  it('应返回标签列表', async () => {
    const mockData = [
      { id: 1, name: '工作', color: '#1890ff' },
      { id: 2, name: '生活', color: '#52c41a' }
    ];
    mock.onGet(`${BASE_URL}/portal/note/label/list`).reply(200, mockData);

    const result = await fetchNoteLabels('user-1');
    expect(result.data).toHaveLength(2);
  });

  it('应传递 userId 参数', async () => {
    mock.onGet(`${BASE_URL}/portal/note/label/list`).reply(200, []);

    await fetchNoteLabels('user-123');
    expect(mock.history.get[0].params.userId).toBe('user-123');
  });
});

describe('createNoteLabel - 创建标签', () => {
  it('应成功创建标签', async () => {
    mock.onPost(`${BASE_URL}/portal/note/label`).reply(200, 1);

    const result = await createNoteLabel('user-1', { name: '新标签', color: '#1890ff' });
    expect(result.data).toBe(1);
  });

  it('应发送正确的标签数据', async () => {
    mock.onPost(`${BASE_URL}/portal/note/label`).reply(200, 1);

    await createNoteLabel('user-1', { name: '测试标签', color: '#ff4d4f' });
    expect(mock.history.post[0].params.userId).toBe('user-1');
  });
});

describe('deleteNoteLabel - 删除标签', () => {
  it('应成功删除标签', async () => {
    mock.onDelete(`${BASE_URL}/portal/note/label/1`).reply(200);

    await expect(deleteNoteLabel(1, 'user-1')).resolves.toBeDefined();
  });

  it('应传递正确的参数', async () => {
    mock.onDelete(`${BASE_URL}/portal/note/label/2`).reply(200);

    await deleteNoteLabel(2, 'user-123');
    expect(mock.history.delete[0].params.userId).toBe('user-123');
  });
});

describe('fetchNoteShares - 获取笔记分享列表', () => {
  it('应返回分享列表', async () => {
    const mockData = [
      { id: 1, shareCode: 'ABC123', title: '分享1' },
      { id: 2, shareCode: 'DEF456', title: '分享2' }
    ];
    mock.onGet(`${BASE_URL}/portal/note/1/share/list`).reply(200, mockData);

    const result = await fetchNoteShares(1);
    expect(result.data).toHaveLength(2);
  });

  it('应传递笔记ID', async () => {
    mock.onGet(`${BASE_URL}/portal/note/123/share/list`).reply(200, []);

    await fetchNoteShares(123);
    expect(mock.history.get[0].url).toContain('/note/123/share/list');
  });
});

describe('createNoteShare - 创建分享', () => {
  it('应成功创建分享', async () => {
    mock.onPost(`${BASE_URL}/portal/note/1/share`).reply(200, 'SHARE123');

    const result = await createNoteShare(1, { shareTitle: '分享标题' });
    expect(result.data).toBe('SHARE123');
  });

  it('应发送分享配置数据', async () => {
    mock.onPost(`${BASE_URL}/portal/note/1/share`).reply(200, 'SHARE456');

    await createNoteShare(1, {
      shareTitle: '测试分享',
      shareType: 'public',
      expireType: '7d'
    });
    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('fetchShareByCode - 根据分享码获取分享', () => {
  it('应返回分享信息', async () => {
    const mockData = { id: 1, shareCode: 'ABC123', title: '分享详情' };
    mock.onGet(`${BASE_URL}/portal/note/share/ABC123`).reply(200, mockData);

    const result = await fetchShareByCode('ABC123');
    expect(result.data.shareCode).toBe('ABC123');
  });

  it('应处理分享码不存在', async () => {
    mock.onGet(`${BASE_URL}/portal/note/share/INVALID`).reply(404, 'Not found');

    await expect(fetchShareByCode('INVALID')).rejects.toThrow();
  });
});

describe('disableNoteShare - 禁用分享', () => {
  it('应成功禁用分享', async () => {
    mock.onPut(`${BASE_URL}/portal/note/share/1/disable`).reply(200);

    await expect(disableNoteShare(1)).resolves.toBeDefined();
  });

  it('应传递分享ID', async () => {
    mock.onPut(`${BASE_URL}/portal/note/share/123/disable`).reply(200);

    await disableNoteShare(123);
    expect(mock.history.put[0].url).toContain('/share/123/disable');
  });
});

describe('fetchNoteRecords - 获取笔记操作记录', () => {
  it('应返回操作记录', async () => {
    const mockData = [
      { id: 1, action: 'create', createTime: '2024-01-01 10:00:00' },
      { id: 2, action: 'update', createTime: '2024-01-02 10:00:00' }
    ];
    mock.onGet(`${BASE_URL}/portal/note/1/records`).reply(200, mockData);

    const result = await fetchNoteRecords(1);
    expect(result.data).toHaveLength(2);
  });

  it('应支持自定义 limit', async () => {
    mock.onGet(`${BASE_URL}/portal/note/1/records`).reply(200, []);

    await fetchNoteRecords(1, 100);
    expect(mock.history.get[0].params.limit).toBe(100);
  });

  it('应使用默认 limit 值', async () => {
    mock.onGet(`${BASE_URL}/portal/note/1/records`).reply(200, []);

    await fetchNoteRecords(1);
    expect(mock.history.get[0].params.limit).toBe(50);
  });
});
