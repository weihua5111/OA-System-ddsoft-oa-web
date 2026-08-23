/**
 * 消息通知 API 测试
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import axios from 'axios';
import {
  fetchFindUnreadCountList,
  fetchFindPcTotalNoticeList,
  fetchFindNoticeList,
  fetchFindSystemNoticeList,
  fetchReadNotice,
  fetchBatchReadNotice,
  fetchReadAllNotice,
  fetchDeleteNotice,
  fetchBatchDeleteNotice,
  fetchFindModuleList,
  fetchFindOptionsList,
  fetchInitUserNoticeOption,
  fetchGetUnreadTotal,
  fetchWebSocketUnreadCount
} from '@/service/api/notification';

describe('消息通知 API', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(axios);
  });

  afterEach(() => {
    mock.restore();
  });

  describe('fetchFindUnreadCountList', () => {
    it('应正确获取未读数列表', async () => {
      const mockData = [
        { code: 'system', name: '系统通知', count: 5 },
        { code: 'workflow', name: '流程通知', count: 3 }
      ];
      mock.onGet('/msg/notice/findUnreadCountList').reply(200, mockData);
      const result = await fetchFindUnreadCountList();
      expect(result.data).toHaveLength(2);
    });
  });

  describe('fetchFindPcTotalNoticeList', () => {
    it('应正确获取PC全部消息列表', async () => {
      const mockData = {
        data: [
          { id: '1', content: '消息1', readFlag: '0' },
          { id: '2', content: '消息2', readFlag: '1' }
        ],
        totalCount: 2,
        code: '200',
        success: true
      };
      mock.onGet('/msg/notice/findPcTotalNoticeList').reply(200, mockData);
      const result = await fetchFindPcTotalNoticeList({ pageNo: 1, pageSize: 10 });
      expect(result.data.data).toHaveLength(2);
    });

    it('应支持查询参数', async () => {
      mock.onGet('/msg/notice/findPcTotalNoticeList').reply(200, { data: [], totalCount: 0 });
      await fetchFindPcTotalNoticeList({ readFlag: '0', moduleCode: 'system' });
      expect(mock.history.get[0].params.readFlag).toBe('0');
    });
  });

  describe('fetchFindNoticeList', () => {
    it('应正确按模块获取消息列表', async () => {
      const mockData = { data: [{ id: '1', moduleCode: 'workflow' }], totalCount: 1 };
      mock.onGet('/msg/notice/findNoticeList').reply(200, mockData);
      const result = await fetchFindNoticeList({ moduleCode: 'workflow' });
      expect(result.data.data).toHaveLength(1);
    });
  });

  describe('fetchFindSystemNoticeList', () => {
    it('应正确获取系统消息列表', async () => {
      const mockData = { data: [{ id: '1', moduleCode: 'system' }], totalCount: 1 };
      mock.onGet('/msg/notice/findSystemNoticeList').reply(200, mockData);
      const result = await fetchFindSystemNoticeList({});
      expect(result.data.data).toHaveLength(1);
    });
  });

  describe('fetchReadNotice', () => {
    it('应正确标记单条消息已读', async () => {
      mock.onPut('/msg/notice/readNotice').reply(200, true);
      const result = await fetchReadNotice('1');
      expect(result.data).toBe(true);
    });

    it('应传递消息ID', async () => {
      mock.onPut('/msg/notice/readNotice').reply(200, true);
      await fetchReadNotice(123);
      expect(mock.history.put[0].params.id).toBe(123);
    });
  });

  describe('fetchBatchReadNotice', () => {
    it('应正确批量标记已读', async () => {
      mock.onPut('/msg/notice/batchReadNotice').reply(200, true);
      const result = await fetchBatchReadNotice(['1', '2', '3']);
      expect(result.data).toBe(true);
    });
  });

  describe('fetchReadAllNotice', () => {
    it('应正确标记全部已读', async () => {
      mock.onPut('/msg/notice/readAllNotice').reply(200, true);
      const result = await fetchReadAllNotice();
      expect(result.data).toBe(true);
    });
  });

  describe('fetchDeleteNotice', () => {
    it('应正确删除消息', async () => {
      mock.onDelete('/msg/notice/1').reply(200, true);
      const result = await fetchDeleteNotice('1');
      expect(result.data).toBe(true);
    });
  });

  describe('fetchBatchDeleteNotice', () => {
    it('应正确批量删除消息', async () => {
      mock.onDelete('/msg/notice/batchDeleteNotice').reply(200, true);
      const result = await fetchBatchDeleteNotice(['1', '2']);
      expect(result.data).toBe(true);
    });
  });

  describe('fetchFindModuleList', () => {
    it('应正确获取消息模块列表', async () => {
      const mockData = [
        { code: 'system', name: '系统', sort: 1 },
        { code: 'workflow', name: '流程', sort: 2 }
      ];
      mock.onGet('/msg/notice/findModuleList').reply(200, mockData);
      const result = await fetchFindModuleList({ optionType: '1' });
      expect(result.data).toHaveLength(2);
    });
  });

  describe('fetchFindOptionsList', () => {
    it('应正确获取消息设置列表', async () => {
      const mockData = [{ code: 'system', status: '1' }];
      mock.onGet('/msg/notice/findOptionsList').reply(200, mockData);
      const result = await fetchFindOptionsList({ optionType: '1' });
      expect(result.data).toHaveLength(1);
    });
  });

  describe('fetchInitUserNoticeOption', () => {
    it('应正确初始化用户消息设置', async () => {
      mock.onPost('/msg/notice/initUserNoticeOption').reply(200, true);
      const result = await fetchInitUserNoticeOption([
        { code: 'system', name: '系统', sort: 1, status: '1' }
      ]);
      expect(result.data).toBe(true);
    });
  });

  describe('fetchGetUnreadTotal', () => {
    it('应正确获取未读总数', async () => {
      const mockData = { idList: ['1', '2', '3'], count: 3 };
      mock.onGet('/msg/notice/getUnreadTotal').reply(200, mockData);
      const result = await fetchGetUnreadTotal();
      expect(result.data.count).toBe(3);
    });
  });

  describe('fetchWebSocketUnreadCount', () => {
    it('应正确通过WebSocket获取未读数', async () => {
      mock.onGet('/msg/websocket/unreadCount').reply(200, 10);
      const result = await fetchWebSocketUnreadCount();
      expect(result.data).toBe(10);
    });
  });
});
