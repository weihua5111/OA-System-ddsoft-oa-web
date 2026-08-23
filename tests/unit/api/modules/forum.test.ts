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

describe('论坛帖子 API', () => {
  describe('fetchForumPostList - 获取帖子列表', () => {
    it('should return forum post list', async () => {
      const mockData = { data: [{ id: 'p1', title: '帖子1', content: '内容' }], totalCount: 1 };
      mock.onPost(`${BASE_URL}/community/forum/post/list`).reply(200, mockData);

      const result = await fetchForumPostList({ keyword: '测试' });
      expect(result.data.data).toHaveLength(1);
    });

    it('should pass search params', async () => {
      mock.onPost(`${BASE_URL}/community/forum/post/list`).reply(200, { data: [], totalCount: 0 });
      await fetchForumPostList({ categoryId: 'c1', keyword: '搜索' });
      expect(mock.history.post[0].data).toContain('categoryId');
    });

    it('should handle empty list', async () => {
      mock.onPost(`${BASE_URL}/community/forum/post/list`).reply(200, { data: [], totalCount: 0 });
      const result = await fetchForumPostList({});
      expect(result.data.data).toHaveLength(0);
    });
  });

  describe('fetchForumPostDetail - 获取帖子详情', () => {
    it('should return forum post detail', async () => {
      const mockData = { id: 'p1', title: '帖子详情', content: '详细内容', replies: [] };
      mock.onGet(`${BASE_URL}/community/forum/post/p1`).reply(200, mockData);

      const result = await fetchForumPostDetail('p1');
      expect(result.data.title).toBe('帖子详情');
    });

    it('should handle 404 error', async () => {
      mock.onGet(`${BASE_URL}/community/forum/post/999`).reply(404, 'Not found');
      await expect(fetchForumPostDetail('999')).rejects.toThrow();
    });
  });

  describe('fetchForumPostCreate - 发布帖子', () => {
    it('should create post successfully', async () => {
      mock.onPost(`${BASE_URL}/community/forum/post`).reply(200, 'new-post-id');

      const result = await fetchForumPostCreate({ title: '新帖子', content: '内容' });
      expect(result.data).toBe('new-post-id');
    });

    it('should send correct post data', async () => {
      mock.onPost(`${BASE_URL}/community/forum/post`).reply(200, 'post-id');
      await fetchForumPostCreate({ title: '标题', content: '内容', categoryId: 'c1' });
      const data = JSON.parse(mock.history.post[0].data);
      expect(data.title).toBe('标题');
      expect(data.categoryId).toBe('c1');
    });
  });

  describe('fetchForumPostUpdate - 更新帖子', () => {
    it('should update post successfully', async () => {
      mock.onPut(`${BASE_URL}/community/forum/post/p1`).reply(200);

      await expect(fetchForumPostUpdate('p1', { title: '已更新' })).resolves.toBeUndefined();
    });
  });

  describe('fetchForumPostDelete - 删除帖子', () => {
    it('should delete post successfully', async () => {
      mock.onDelete(`${BASE_URL}/community/forum/post/p1`).reply(200);

      await expect(fetchForumPostDelete('p1')).resolves.toBeUndefined();
    });
  });

  describe('fetchForumPostLike - 点赞帖子', () => {
    it('should like post successfully', async () => {
      mock.onPost(`${BASE_URL}/community/forum/post/p1/like`).reply(200);

      await expect(fetchForumPostLike('p1')).resolves.toBeUndefined();
    });
  });
});

describe('论坛分类 API', () => {
  describe('fetchForumCategoryList - 获取分类列表', () => {
    it('should return category list', async () => {
      const mockData = [{ id: 'c1', name: '技术', postCount: 10 }];
      mock.onGet(`${BASE_URL}/community/forum/category/list`).reply(200, mockData);

      const result = await fetchForumCategoryList();
      expect(result.data).toHaveLength(1);
    });

    it('should handle empty categories', async () => {
      mock.onGet(`${BASE_URL}/community/forum/category/list`).reply(200, []);
      const result = await fetchForumCategoryList();
      expect(result.data).toHaveLength(0);
    });
  });
});

describe('论坛公告 API', () => {
  describe('fetchForumAnnouncementList - 获取公告列表', () => {
    it('should return announcement list', async () => {
      const mockData = [{ id: 'a1', title: '公告1', publishTime: '2024-01-01' }];
      mock.onGet(`${BASE_URL}/community/forum/announcement/list`).reply(200, mockData);

      const result = await fetchForumAnnouncementList();
      expect(result.data).toHaveLength(1);
    });
  });

  describe('fetchForumAnnouncementDetail - 获取公告详情', () => {
    it('should return announcement detail', async () => {
      const mockData = { id: 'a1', title: '公告详情', content: '详细内容' };
      mock.onGet(`${BASE_URL}/community/forum/announcement/a1`).reply(200, mockData);

      const result = await fetchForumAnnouncementDetail('a1');
      expect(result.data.title).toBe('公告详情');
    });
  });
});
