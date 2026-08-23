/**
 * useNoticeStore 单元测试
 * 测试通知状态管理
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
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
        time: '2024-01-01 12:00:00',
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

    it('should preserve notice order (FIFO)', () => {
      const store = useNoticeStore();
      const notice1 = { title: 'First', read: false, message: {}, time: '2024-01-01' };
      const notice2 = { title: 'Second', read: false, message: {}, time: '2024-01-02' };

      store.addNotice(notice1);
      store.addNotice(notice2);

      expect(store.state.notices[0].title).toBe('First');
      expect(store.state.notices[1].title).toBe('Second');
    });

    it('should handle notice with all fields', () => {
      const store = useNoticeStore();
      const notice = {
        title: 'Complete Notice',
        read: false,
        message: { id: 1, content: 'Detailed message' },
        time: '2024-01-01 12:00:00',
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
      expect(store.state.notices[0].title).toBe('First');
      expect(store.state.notices[1].title).toBe('Last');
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

      expect(store.state.notices[0].read).toBe(true);
      expect(store.state.notices[1].read).toBe(false);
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
    it('should mark all notices as read', () => {
      const store = useNoticeStore();
      const notice1 = { title: 'Notice 1', read: false, message: {}, time: '2024-01-01' };
      const notice2 = { title: 'Notice 2', read: false, message: {}, time: '2024-01-02' };
      const notice3 = { title: 'Notice 3', read: false, message: {}, time: '2024-01-03' };

      store.addNotice(notice1);
      store.addNotice(notice2);
      store.addNotice(notice3);

      store.readAll();

      expect(store.state.notices.every(n => n.read)).toBe(true);
    });

    it('should work on empty notices list', () => {
      const store = useNoticeStore();
      expect(() => store.readAll()).not.toThrow();
    });

    it('should handle mixed read/unread states', () => {
      const store = useNoticeStore();
      const notice1 = { title: 'Read', read: true, message: {}, time: '2024-01-01' };
      const notice2 = { title: 'Unread', read: false, message: {}, time: '2024-01-02' };

      store.addNotice(notice1);
      store.addNotice(notice2);
      store.readAll();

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

    it('should handle batch operations', () => {
      const store = useNoticeStore();

      // Add multiple notifications
      for (let i = 0; i < 5; i++) {
        store.addNotice({ title: `Notice ${i}`, read: false, message: {}, time: `2024-01-${i + 1}` });
      }
      expect(store.state.notices.length).toBe(5);

      // Mark all as read
      store.readAll();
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
        timestamp: Date.now(),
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
});
