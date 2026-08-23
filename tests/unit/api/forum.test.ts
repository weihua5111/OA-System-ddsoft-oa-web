/**
 * 论坛 API 测试
 * @description 测试 modules/forum.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchForumPostList,
  fetchForumPostDetail,
  fetchForumPostCreate,
  fetchForumPostUpdate,
  fetchForumPostDelete,
  fetchForumPostLike,
  fetchForumCategoryList,
  fetchForumAnnouncementList,
  fetchForumAnnouncementDetail,
} from '@/service/api/modules/forum';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchForumPostList - 获取帖子列表', () => {
  it('should return post list', async () => {
    const mockData = {
      data: [
        { id: '1', title: '帖子1', authorName: '张三' },
        { id: '2', title: '帖子2', authorName: '李四' },
      ],
      totalCount: 10,
    };
    mock.onPost(`${BASE_URL}/community/forum/post/list`).reply(200, mockData);

    const result = await fetchForumPostList();
    expect(result.data.data).toHaveLength(2);
    expect(result.data.totalCount).toBe(10);
  });

  it('should filter by keyword', async () => {
    const mockData = { data: [{ id: '1', title: 'Vue教程' }], totalCount: 1 };
    mock.onPost(`${BASE_URL}/community/forum/post/list`).reply(200, mockData);

    const result = await fetchForumPostList({ keyword: 'Vue' });
    expect(result.data.data).toHaveLength(1);
  });

  it('should filter by category', async () => {
    const mockData = { data: [{ id: '1', categoryId: 'cat-1' }], totalCount: 5 };
    mock.onPost(`${BASE_URL}/community/forum/post/list`).reply(200, mockData);

    const result = await fetchForumPostList({ categoryId: 'cat-1' });
    expect(result.data.totalCount).toBe(5);
  });

  it('should paginate correctly', async () => {
    const mockData = { data: [], totalCount: 100 };
    mock.onPost(`${BASE_URL}/community/forum/post/list`).reply(200, mockData);

    const result = await fetchForumPostList({ pageNum: 2, pageSize: 20 });
    expect(mock.history.post[0].data).toContain('pageNum');
  });
});

describe('fetchForumPostDetail - 获取帖子详情', () => {
  it('should return post detail', async () => {
    const mockData = {
      id: '1',
      title: '帖子详情',
      content: '这是帖子内容',
      authorName: '张三',
      viewCount: 100,
      likeCount: 10,
    };
    mock.onGet(`${BASE_URL}/community/forum/post/1`).reply(200, mockData);

    const result = await fetchForumPostDetail('1');
    expect(result.data.title).toBe('帖子详情');
    expect(result.data.viewCount).toBe(100);
  });

  it('should handle string id', async () => {
    const mockData = { id: 'post-123', title: '字符串ID帖子' };
    mock.onGet(`${BASE_URL}/community/forum/post/post-123`).reply(200, mockData);

    const result = await fetchForumPostDetail('post-123');
    expect(result.data.title).toBe('字符串ID帖子');
  });
});

describe('fetchForumPostCreate - 发布帖子', () => {
  it('should create post successfully', async () => {
    mock.onPost(`${BASE_URL}/community/forum/post`).reply(200, 'new-post-id');

    const data = { title: '新帖子', content: '帖子内容' };
    const result = await fetchForumPostCreate(data);
    expect(result.data).toBe('new-post-id');
  });

  it('should send correct data', async () => {
    mock.onPost(`${BASE_URL}/community/forum/post`).reply(200, 'post-id');

    const data = { title: '测试标题', content: '测试内容', categoryId: 'cat-1' };
    await fetchForumPostCreate(data);
    expect(mock.history.post[0].data).toContain('测试标题');
  });

  it('should include optional tags', async () => {
    mock.onPost(`${BASE_URL}/community/forum/post`).reply(200, 'post-id');

    const data = { title: '带标签帖子', content: '内容', tags: ['JavaScript', 'Vue'] };
    await fetchForumPostCreate(data);
    expect(mock.history.post[0].data).toContain('tags');
  });
});

describe('fetchForumPostUpdate - 更新帖子', () => {
  it('should update post successfully', async () => {
    mock.onPut(`${BASE_URL}/community/forum/post/1`).reply(200);

    const data = { title: '已更新标题', content: '更新后的内容' };
    await expect(fetchForumPostUpdate('1', data)).resolves.toBeDefined();
  });

  it('should update partial data', async () => {
    mock.onPut(`${BASE_URL}/community/forum/post/1`).reply(200);

    const data = { title: '只更新标题' };
    await fetchForumPostUpdate('1', data);
    expect(mock.history.put[0].data).toContain('只更新标题');
  });

  it('should handle string id', async () => {
    mock.onPut(`${BASE_URL}/community/forum/post/post-123`).reply(200);

    const data = { content: '更新内容' };
    await expect(fetchForumPostUpdate('post-123', data)).resolves.toBeDefined();
  });
});

describe('fetchForumPostDelete - 删除帖子', () => {
  it('should delete post successfully', async () => {
    mock.onDelete(`${BASE_URL}/community/forum/post/1`).reply(200);

    await expect(fetchForumPostDelete('1')).resolves.toBeDefined();
  });

  it('should handle string id', async () => {
    mock.onDelete(`${BASE_URL}/community/forum/post/post-456`).reply(200);

    await expect(fetchForumPostDelete('post-456')).resolves.toBeDefined();
  });
});

describe('fetchForumPostLike - 点赞帖子', () => {
  it('should like post successfully', async () => {
    mock.onPost(`${BASE_URL}/community/forum/post/1/like`).reply(200);

    await expect(fetchForumPostLike('1')).resolves.toBeDefined();
  });

  it('should handle string id', async () => {
    mock.onPost(`${BASE_URL}/community/forum/post/post-789/like`).reply(200);

    await expect(fetchForumPostLike('post-789')).resolves.toBeDefined();
  });
});

describe('fetchForumCategoryList - 获取分类列表', () => {
  it('should return category list', async () => {
    const mockData = [
      { id: 'cat-1', name: '技术', postCount: 50 },
      { id: 'cat-2', name: '生活', postCount: 30 },
    ];
    mock.onGet(`${BASE_URL}/community/forum/category/list`).reply(200, mockData);

    const result = await fetchForumCategoryList();
    expect(result.data).toHaveLength(2);
    expect(result.data[0].name).toBe('技术');
  });

  it('should return categories with icons', async () => {
    const mockData = [{ id: 'cat-1', name: '技术', icon: 'code.png' }];
    mock.onGet(`${BASE_URL}/community/forum/category/list`).reply(200, mockData);

    const result = await fetchForumCategoryList();
    expect(result.data[0].icon).toBe('code.png');
  });
});

describe('fetchForumAnnouncementList - 获取公告列表', () => {
  it('should return announcement list', async () => {
    const mockData = [
      { id: '1', title: '公告1', publishTime: '2024-01-15' },
      { id: '2', title: '公告2', publishTime: '2024-01-10' },
    ];
    mock.onGet(`${BASE_URL}/community/forum/announcement/list`).reply(200, mockData);

    const result = await fetchForumAnnouncementList();
    expect(result.data).toHaveLength(2);
  });

  it('should return announcements with content', async () => {
    const mockData = [
      { id: '1', title: '重要公告', content: '这是公告内容', publishTime: '2024-01-20' },
    ];
    mock.onGet(`${BASE_URL}/community/forum/announcement/list`).reply(200, mockData);

    const result = await fetchForumAnnouncementList();
    expect(result.data[0].content).toBe('这是公告内容');
  });
});

describe('fetchForumAnnouncementDetail - 获取公告详情', () => {
  it('should return announcement detail', async () => {
    const mockData = {
      id: '1',
      title: '公告详情',
      content: '这是公告的详细内容',
      publishTime: '2024-01-15 10:00:00',
    };
    mock.onGet(`${BASE_URL}/community/forum/announcement/1`).reply(200, mockData);

    const result = await fetchForumAnnouncementDetail('1');
    expect(result.data.title).toBe('公告详情');
    expect(result.data.content).toBe('这是公告的详细内容');
  });

  it('should handle string id', async () => {
    const mockData = { id: 'ann-123', title: '字符串ID公告' };
    mock.onGet(`${BASE_URL}/community/forum/announcement/ann-123`).reply(200, mockData);

    const result = await fetchForumAnnouncementDetail('ann-123');
    expect(result.data.title).toBe('字符串ID公告');
  });
});
