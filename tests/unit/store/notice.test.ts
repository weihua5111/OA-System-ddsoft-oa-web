/**
 * useNoticeStore 单元测试
 * 测试通知状态管理
 */
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useNoticeStore } from '@/store/modules/notice';

describe('useNoticeStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  describe('State - Initial Values', () => {
    it('should have empty notices initially', () => {
      const store = useNoticeStore();
      expect(store.state.notices).toEqual([]);
    });
  });

  describe('Actions - addNotice', () => {
    it('should add a notice to the list', () => {
      const store = useNoticeStore();
      const notice = {
        title: 'Test Notice',
        read: false,
        message: 'This is a test message',
        time: '2024-01-01 12:00:00'
      };

      store.addNotice(notice);

      expect(store.state.notices.length).toBe(1);
      expect(store.state.notices[0]).toEqual(notice);
    });

    it('should add multiple notices', () => {
      const store = useNoticeStore();
      const notice1 = { title: 'Notice 1', read: false, message: {}, time: '2024-01-01' };
      const notice2 = { title: 'Notice 2', read: false, message: {}, time: '2024-01-02' };

      store.addNotice(notice1);
      store.addNotice(notice2);

      expect(store.state.notices.length).toBe(2);
    });

    // addNotice 用 unshift，通知列表有意「最新在前」（超长时从头部截断保留最近 50 条）。
    // 原用例名为 FIFO 并断言最早那条在 [0]，与实现意图相反，属测试期望写错。
    it('should keep newest notice first', () => {
      const store = useNoticeStore();
      const notice1 = { title: 'First', read: false, message: {}, time: '2024-01-01' };
      const notice2 = { title: 'Second', read: false, message: {}, time: '2024-01-02' };

      store.addNotice(notice1);
      store.addNotice(notice2);

      expect(store.state.notices[0].title).toBe('Second');
      expect(store.state.notices[1].title).toBe('First');
    });

    it('should handle notice with all fields', () => {
      const store = useNoticeStore();
      const notice = {
        title: 'Complete Notice',
        read: false,
        message: { id: 1, content: 'Detailed message' },
        time: '2024-01-01 12:00:00'
      };

      store.addNotice(notice);

      expect(store.state.notices[0]).toEqual(notice);
    });
  });

  describe('Actions - removeNotice', () => {
    it('should remove a specific notice', () => {
      const store = useNoticeStore();
      const notice1 = { title: 'To Remove', read: false, message: {}, time: '2024-01-01' };
      const notice2 = { title: 'To Keep', read: false, message: {}, time: '2024-01-02' };

      store.addNotice(notice1);
      store.addNotice(notice2);
      store.removeNotice(notice1);

      expect(store.state.notices.length).toBe(1);
      expect(store.state.notices[0].title).toBe('To Keep');
    });

    it('should handle removing non-existent notice gracefully', () => {
      const store = useNoticeStore();
      const notice = { title: 'Existing', read: false, message: {}, time: '2024-01-01' };
      const nonExistent = { title: 'NonExistent', read: false, message: {}, time: '2024-01-02' };

      store.addNotice(notice);
      store.removeNotice(nonExistent);

      expect(store.state.notices.length).toBe(1);
    });

    it('should remove from middle of list', () => {
      const store = useNoticeStore();
      const notice1 = { title: 'First', read: false, message: {}, time: '2024-01-01' };
      const notice2 = { title: 'Middle', read: false, message: {}, time: '2024-01-02' };
      const notice3 = { title: 'Last', read: false, message: {}, time: '2024-01-03' };

      store.addNotice(notice1);
      store.addNotice(notice2);
      store.addNotice(notice3);
      store.removeNotice(notice2);

      expect(store.state.notices.length).toBe(2);
      // 按 title 定位而非下标：列表是最新在前，下标会随插入顺序变化
      const titles = store.state.notices.map(n => n.title);
      expect(titles).toContain('First');
      expect(titles).toContain('Last');
      expect(titles).not.toContain('Middle');
    });
  });

  describe('Actions - readNotice', () => {
    it('should mark a notice as read', () => {
      const store = useNoticeStore();
      const notice = { title: 'Unread', read: false, message: {}, time: '2024-01-01' };

      store.addNotice(notice);
      expect(store.state.notices[0].read).toBe(false);

      store.readNotice(notice);
      expect(store.state.notices[0].read).toBe(true);
    });

    it('should not affect other notices when marking one as read', () => {
      const store = useNoticeStore();
      const notice1 = { title: 'Notice 1', read: false, message: {}, time: '2024-01-01' };
      const notice2 = { title: 'Notice 2', read: false, message: {}, time: '2024-01-02' };

      store.addNotice(notice1);
      store.addNotice(notice2);
      store.readNotice(notice1);

      // 按 title 定位：列表最新在前，[0] 是 notice2 而不是 notice1
      const byTitle = (t: string) => store.state.notices.find(n => n.title === t);
      expect(byTitle('Notice 1')?.read).toBe(true);
      expect(byTitle('Notice 2')?.read).toBe(false);
    });

    it('should handle already read notice', () => {
      const store = useNoticeStore();
      const notice = { title: 'Already Read', read: true, message: {}, time: '2024-01-01' };

      store.addNotice(notice);
      store.readNotice(notice);

      expect(store.state.notices[0].read).toBe(true);
    });
  });

  describe('Actions - readAll', () => {
    it('should mark all notices as read', async () => {
      const store = useNoticeStore();
      const notice1 = { title: 'Notice 1', read: false, message: {}, time: '2024-01-01' };
      const notice2 = { title: 'Notice 2', read: false, message: {}, time: '2024-01-02' };
      const notice3 = { title: 'Notice 3', read: false, message: {}, time: '2024-01-03' };

      store.addNotice(notice1);
      store.addNotice(notice2);
      store.addNotice(notice3);

      await store.readAll();

      expect(store.state.notices.every(n => n.read)).toBe(true);
    });

    it('should work on empty notices list', () => {
      const store = useNoticeStore();
      expect(() => store.readAll()).not.toThrow();
    });

    it('should handle mixed read/unread states', async () => {
      const store = useNoticeStore();
      const notice1 = { title: 'Read', read: true, message: {}, time: '2024-01-01' };
      const notice2 = { title: 'Unread', read: false, message: {}, time: '2024-01-02' };

      store.addNotice(notice1);
      store.addNotice(notice2);
      await store.readAll();

      expect(store.state.notices.every(n => n.read)).toBe(true);
    });
  });

  describe('Actions - clearNotice', () => {
    it('should clear all notices', () => {
      const store = useNoticeStore();
      const notice1 = { title: 'Notice 1', read: false, message: {}, time: '2024-01-01' };
      const notice2 = { title: 'Notice 2', read: true, message: {}, time: '2024-01-02' };

      store.addNotice(notice1);
      store.addNotice(notice2);
      expect(store.state.notices.length).toBe(2);

      store.clearNotice();
      expect(store.state.notices).toEqual([]);
    });

    it('should work on empty list', () => {
      const store = useNoticeStore();
      expect(() => store.clearNotice()).not.toThrow();
      expect(store.state.notices).toEqual([]);
    });
  });

  describe('Data Flow', () => {
    it('should support typical notification workflow', () => {
      const store = useNoticeStore();

      // Add notification
      const notice = { title: 'New Message', read: false, message: { id: 1 }, time: '2024-01-01' };
      store.addNotice(notice);
      expect(store.state.notices.length).toBe(1);

      // Mark as read
      store.readNotice(notice);
      expect(store.state.notices[0].read).toBe(true);

      // Remove notification
      store.removeNotice(notice);
      expect(store.state.notices.length).toBe(0);
    });

    it('should handle batch operations', async () => {
      const store = useNoticeStore();

      // Add multiple notifications
      for (let i = 0; i < 5; i++) {
        store.addNotice({ title: `Notice ${i}`, read: false, message: {}, time: `2024-01-${i + 1}` });
      }
      expect(store.state.notices.length).toBe(5);

      // Mark all as read
      await store.readAll();
      expect(store.state.notices.every(n => n.read)).toBe(true);

      // Clear all
      store.clearNotice();
      expect(store.state.notices).toEqual([]);
    });
  });

  describe('Edge Cases', () => {
    it('should handle notice with empty message', () => {
      const store = useNoticeStore();
      const notice = { title: 'Empty', read: false, message: null, time: '2024-01-01' };

      store.addNotice(notice);
      expect(store.state.notices.length).toBe(1);
    });

    it('should handle notice with complex message object', () => {
      const store = useNoticeStore();
      const complexMessage = {
        type: 'alert',
        data: { id: 123, items: [{ name: 'item1' }, { name: 'item2' }] },
        timestamp: Date.now()
      };
      const notice = { title: 'Complex', read: false, message: complexMessage, time: '2024-01-01' };

      store.addNotice(notice);
      expect(store.state.notices[0].message).toEqual(complexMessage);
    });

    it('should handle repeated remove operations', () => {
      const store = useNoticeStore();
      const notice = { title: 'Repeat', read: false, message: {}, time: '2024-01-01' };

      store.addNotice(notice);
      store.removeNotice(notice);
      store.removeNotice(notice);

      expect(store.state.notices.length).toBe(0);
    });
  });

  /**
   * 同一条通知后端会 WebSocket + SSE 各推一次（pushNoticeToUser 两条都无条件发），
   * web 端两条通道都连，两侧又都弹窗 —— 不去重就是一条通知弹两遍、列表两条。
   * 这里锁住「按通知 id 去重」，且只对站内信生效，不碰 IM 的合并语义。
   */
  describe('pushMessage - 跨通道去重', () => {
    const oa = (id: number | string) => ({
      id,
      title: '流程待办',
      read: false,
      message: '你有一条待办',
      contentUrl: '/workflow/detail/1',
      time: '2026-12-11 10:00:00',
      kind: 'oa' as const
    });

    it('同一 id 第二次推送返回 false 且不重复入列', () => {
      const store = useNoticeStore();
      expect(store.pushMessage(oa(1001))).toBe(true);
      expect(store.pushMessage(oa(1001))).toBe(false);
      expect(store.state.notices.length).toBe(1);
    });

    it('重复推送不重复累加未读角标', () => {
      const store = useNoticeStore();
      store.pushMessage(oa(1002));
      const afterFirst = store.unreadCount;
      store.pushMessage(oa(1002));
      expect(store.unreadCount).toBe(afterFirst);
    });

    it('不同 id 各自入列并各自计数', () => {
      const store = useNoticeStore();
      expect(store.pushMessage(oa(2001))).toBe(true);
      expect(store.pushMessage(oa(2002))).toBe(true);
      expect(store.state.notices.length).toBe(2);
    });

    it('id 类型不同但值相同仍视为同一条（服务端可能下发字符串）', () => {
      const store = useNoticeStore();
      store.pushMessage(oa(3001));
      expect(store.pushMessage(oa('3001'))).toBe(false);
      expect(store.state.notices.length).toBe(1);
    });

    it('IM 预览不受站内信 id 规则影响', () => {
      const store = useNoticeStore();
      const im = { id: 4001, title: '会话', read: false, message: '预览', time: '2026-12-11', kind: 'im' as const };
      expect(store.pushMessage(im)).toBe(true);
      expect(store.pushMessage(im)).toBe(true);
    });

    it('无 id 的站内信不做 id 去重（避免把不同消息误判成同一条）', () => {
      const store = useNoticeStore();
      const noId = { title: '无 id', read: false, message: 'A', time: '2026-12-11', kind: 'oa' as const };
      expect(store.pushMessage(noId)).toBe(true);
      expect(store.pushMessage({ ...noId, message: 'B' })).toBe(true);
      expect(store.state.notices.length).toBe(2);
    });
  });
});
