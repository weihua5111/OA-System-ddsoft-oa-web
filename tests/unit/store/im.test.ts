/**
 * useImStore 单元测试
 * 测试即时通讯状态管理
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useImStore } from '@/store/modules/im';

// Mock @/utils/storage
vi.mock('@/utils/storage', () => ({
  localStg: {
    get: vi.fn((key: string) => {
      const mockData: Record<string, unknown> = {
        user_id: 'test-user-id',
        user_name: 'Test User',
        user_avatar: 'avatar.png',
      };
      return mockData[key];
    }),
    set: vi.fn(),
    remove: vi.fn(),
  },
}));

// Mock IM API
vi.mock('@/views/_business/im/im/api/index', () => ({
  fetchSessionList: vi.fn().mockResolvedValue([]),
  fetchMyGroups: vi.fn().mockResolvedValue([]),
  fetchChatHistory: vi.fn().mockResolvedValue([]),
  fetchSendMessage: vi.fn().mockResolvedValue({}),
  fetchMarkAsRead: vi.fn().mockResolvedValue({}),
  fetchWithdrawMessage: vi.fn().mockResolvedValue({}),
  fetchDeleteSession: vi.fn().mockResolvedValue({}),
  fetchPinSession: vi.fn().mockResolvedValue({}),
  fetchUnpinSession: vi.fn().mockResolvedValue({}),
  fetchSetNotDisturb: vi.fn().mockResolvedValue({}),
  fetchCreateGroup: vi.fn().mockResolvedValue({}),
  fetchSysMsgUnreadCount: vi.fn().mockResolvedValue(0),
  fetchUploadFile: vi.fn().mockResolvedValue({
    relativeUrl: '/uploads/test.jpg',
    name: 'test.jpg',
    size: 1024,
  }),
}));

// Mock IM types
vi.mock('@/views/_business/im/im/types/im', () => ({
  Session: {},
  Message: {},
  Group: {},
  Contact: {},
  ContactCategoryData: {},
  AssistantSetting: {},
  SysMessage: {},
  MessageContentType: 'text',
  SendMessageParams: {},
}));

describe('useImStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  describe('State - Initial Values', () => {
    it('should have currentUser initialized from storage', () => {
      const store = useImStore();
      expect(store.currentUser.value.id).toBe('test-user-id');
      expect(store.currentUser.value.name).toBe('Test User');
      expect(store.currentUser.value.avatar).toBe('avatar.png');
    });

    it('should have empty sessionList initially', () => {
      const store = useImStore();
      expect(store.sessionList.value).toEqual([]);
    });

    it('should have empty groupList initially', () => {
      const store = useImStore();
      expect(store.groupList.value).toEqual([]);
    });

    it('should have null currentSessionId initially', () => {
      const store = useImStore();
      expect(store.currentSessionId.value).toBeNull();
    });

    it('should have currentSessionType as friend initially', () => {
      const store = useImStore();
      expect(store.currentSessionType.value).toBe('friend');
    });

    it('should have empty messageList initially', () => {
      const store = useImStore();
      expect(store.messageList.value).toEqual([]);
    });

    it('should have empty contactData initially', () => {
      const store = useImStore();
      expect(store.contactData.value).toEqual([]);
    });

    it('should have null assistantSetting initially', () => {
      const store = useImStore();
      expect(store.assistantSetting.value).toBeNull();
    });

    it('should have empty sysMessageList initially', () => {
      const store = useImStore();
      expect(store.sysMessageList.value).toEqual([]);
    });

    it('should have sysUnreadCount as 0 initially', () => {
      const store = useImStore();
      expect(store.sysUnreadCount.value).toBe(0);
    });

    it('should have imVisible as false initially', () => {
      const store = useImStore();
      expect(store.imVisible.value).toBe(false);
    });

    it('should have loading as false initially', () => {
      const store = useImStore();
      expect(store.loading.value).toBe(false);
    });

    it('should have tabValue as 1 initially', () => {
      const store = useImStore();
      expect(store.tabValue.value).toBe('1');
    });

    it('should have empty searchKeyword initially', () => {
      const store = useImStore();
      expect(store.searchKeyword.value).toBe('');
    });
  });

  describe('Getters - Computed Values', () => {
    it('should return totalUnreadCount as sum of session unreads', () => {
      const store = useImStore();
      store.sessionList.value = [
        { id: '1', unRead: 3 } as any,
        { id: '2', unRead: 5 } as any,
      ];

      expect(store.totalUnreadCount.value).toBe(8);
    });

    it('should return 0 for totalUnreadCount when no sessions', () => {
      const store = useImStore();
      expect(store.totalUnreadCount.value).toBe(0);
    });

    it('should filter sessionList by searchKeyword', () => {
      const store = useImStore();
      store.sessionList.value = [
        { id: '1', name: 'Alice' } as any,
        { id: '2', name: 'Bob' } as any,
        { id: '3', name: 'Charlie' } as any,
      ];
      store.searchKeyword.value = 'Ali';

      expect(store.filteredSessionList.value.length).toBe(1);
      expect(store.filteredSessionList.value[0].name).toBe('Alice');
    });

    it('should return all sessions when searchKeyword is empty', () => {
      const store = useImStore();
      store.sessionList.value = [
        { id: '1', name: 'Alice' } as any,
        { id: '2', name: 'Bob' } as any,
      ];
      store.searchKeyword.value = '';

      expect(store.filteredSessionList.value.length).toBe(2);
    });

    it('should filter groupList by searchKeyword', () => {
      const store = useImStore();
      store.groupList.value = [
        { id: '1', groupName: 'Team A' } as any,
        { id: '2', groupName: 'Team B' } as any,
      ];
      store.searchKeyword.value = 'Team';

      expect(store.filteredGroupList.value.length).toBe(2);
    });

    it('should return currentSession when session is selected', () => {
      const store = useImStore();
      const session = { id: 'session-1', name: 'Test Session' } as any;
      store.sessionList.value = [session];
      store.currentSessionId.value = 'session-1';

      expect(store.currentSession.value).toEqual(session);
    });

    it('should return null for currentSession when no session selected', () => {
      const store = useImStore();
      store.currentSessionId.value = null;

      expect(store.currentSession.value).toBeNull();
    });
  });

  describe('Actions - initIM', () => {
    it('should initialize IM data', async () => {
      const store = useImStore();
      await store.initIM();

      expect(store.loading.value).toBe(false);
    });
  });

  describe('Actions - fetchSessionList', () => {
    it('should fetch and set session list', async () => {
      const store = useImStore();
      await store.fetchSessionList();

      expect(Array.isArray(store.sessionList.value)).toBe(true);
    });
  });

  describe('Actions - fetchMyGroups', () => {
    it('should fetch and set group list', async () => {
      const store = useImStore();
      await store.fetchMyGroups();

      expect(Array.isArray(store.groupList.value)).toBe(true);
    });
  });

  describe('Actions - selectSession', () => {
    it('should set current session id and type', async () => {
      const store = useImStore();
      const session = { id: 's1', type: 'friend' as const, unRead: 5 } as any;

      store.selectSession(session);

      expect(store.currentSessionId.value).toBe('s1');
      expect(store.currentSessionType.value).toBe('friend');
    });

    it('should set group type for group sessions', async () => {
      const store = useImStore();
      const session = { id: 'g1', type: 'group' as const, unRead: 0 } as any;

      store.selectSession(session);

      expect(store.currentSessionType.value).toBe('group');
    });
  });

  describe('Actions - loadHistoryMessages', () => {
    it('should load messages for session', async () => {
      const store = useImStore();
      await store.loadHistoryMessages('user-1', 'friend');

      expect(Array.isArray(store.messageList.value)).toBe(true);
    });
  });

  describe('Actions - changeTab', () => {
    it('should change tab value', () => {
      const store = useImStore();
      store.changeTab('2');

      expect(store.tabValue.value).toBe('2');
    });

    it('should change to contacts tab', () => {
      const store = useImStore();
      store.changeTab('3');

      expect(store.tabValue.value).toBe('3');
    });
  });

  describe('Actions - searchSession', () => {
    it('should set search keyword', () => {
      const store = useImStore();
      store.searchSession('search term');

      expect(store.searchKeyword.value).toBe('search term');
    });

    it('should clear search when empty string', () => {
      const store = useImStore();
      store.searchKeyword.value = 'previous';
      store.searchSession('');

      expect(store.searchKeyword.value).toBe('');
    });
  });

  describe('Actions - sendMessage', () => {
    it('should throw error when no session selected', async () => {
      const store = useImStore();
      store.currentSessionId.value = null;

      await expect(
        store.sendMessage({ content: 'Hello', contentType: 'text' })
      ).rejects.toThrow('未选择会话');
    });

    it('should add message to list when session selected', async () => {
      const store = useImStore();
      store.currentSessionId.value = 'session-1';
      store.currentSessionType.value = 'friend';

      await store.sendMessage({ content: 'Hello', contentType: 'text' });

      expect(store.messageList.value.length).toBeGreaterThan(0);
    });
  });

  describe('Actions - markAsRead', () => {
    it('should mark session as read', async () => {
      const store = useImStore();
      store.sessionList.value = [
        { id: 's1', unRead: 5 } as any,
      ];

      await store.markAsRead('s1');

      expect(store.sessionList.value[0].unRead).toBe(0);
    });
  });

  describe('Actions - withdrawMessage', () => {
    it('should remove message from list', async () => {
      const store = useImStore();
      store.messageList.value = [
        { msgId: 'msg-1', content: 'Test' } as any,
      ];

      await store.withdrawMessage('msg-1');

      expect(store.messageList.value.length).toBe(0);
    });
  });

  describe('Actions - deleteSession', () => {
    it('should remove session from list', async () => {
      const store = useImStore();
      store.sessionList.value = [
        { id: 's1', name: 'Session 1' } as any,
        { id: 's2', name: 'Session 2' } as any,
      ];
      store.currentSessionId.value = 's1';

      await store.deleteSession('s1');

      expect(store.sessionList.value.length).toBe(1);
      expect(store.sessionList.value[0].id).toBe('s2');
    });
  });

  describe('Actions - togglePinSession', () => {
    it('should toggle session pin status', async () => {
      const store = useImStore();
      store.sessionList.value = [
        { id: 's1', isTop: false } as any,
      ];

      await store.togglePinSession('s1', false);

      expect(store.sessionList.value[0].isTop).toBe(true);
    });
  });

  describe('Actions - toggleNotDisturb', () => {
    it('should toggle not disturb status', async () => {
      const store = useImStore();
      store.sessionList.value = [
        { id: 's1', notDisturb: false } as any,
      ];

      await store.toggleNotDisturb('s1', false);

      expect(store.sessionList.value[0].notDisturb).toBe(true);
    });
  });

  describe('Actions - createGroup', () => {
    it('should create group and add to list', async () => {
      const store = useImStore();
      const newGroup = { id: 'g1', groupName: 'New Group' } as any;

      const result = await store.createGroup({ groupName: 'New Group' });

      expect(store.groupList.value.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('Actions - fetchSysUnreadCount', () => {
    it('should fetch system unread count', async () => {
      const store = useImStore();
      await store.fetchSysUnreadCount();

      expect(store.sysUnreadCount.value).toBeDefined();
    });
  });

  describe('Actions - toggleImVisible', () => {
    it('should toggle im visible', () => {
      const store = useImStore();
      const initial = store.imVisible.value;

      store.toggleImVisible();

      expect(store.imVisible.value).not.toBe(initial);
    });

    it('should set im visible to specific value', () => {
      const store = useImStore();
      store.imVisible.value = false;

      store.toggleImVisible(true);

      expect(store.imVisible.value).toBe(true);
    });
  });

  describe('Actions - addSession', () => {
    it('should add new session to list', () => {
      const store = useImStore();
      const session = { id: 'new-session', name: 'New Session' } as any;

      store.addSession(session);

      expect(store.sessionList.value.length).toBe(1);
      expect(store.sessionList.value[0].id).toBe('new-session');
    });

    it('should not add duplicate session', () => {
      const store = useImStore();
      const session = { id: 'existing', name: 'Existing' } as any;
      store.sessionList.value = [session];

      store.addSession(session);

      expect(store.sessionList.value.length).toBe(1);
    });
  });

  describe('Actions - updateSessionLastMessage', () => {
    it('should update session last message', () => {
      const store = useImStore();
      store.sessionList.value = [
        { id: 's1', message: [] } as any,
      ];
      const message = { content: 'Hello', timestamp: Date.now() } as any;

      store.updateSessionLastMessage('s1', message);

      expect(store.sessionList.value[0].message.length).toBe(1);
    });
  });

  describe('Actions - resetStore', () => {
    it('should reset all state', () => {
      const store = useImStore();

      // Modify state
      store.sessionList.value = [{ id: '1' }] as any;
      store.groupList.value = [{ id: '1' }] as any;
      store.currentSessionId.value = 's1';
      store.messageList.value = [{ msgId: '1' }] as any;
      store.sysUnreadCount.value = 10;

      store.resetStore();

      expect(store.sessionList.value).toEqual([]);
      expect(store.groupList.value).toEqual([]);
      expect(store.currentSessionId.value).toBeNull();
      expect(store.messageList.value).toEqual([]);
      expect(store.sysUnreadCount.value).toBe(0);
      expect(store.tabValue.value).toBe('1');
      expect(store.searchKeyword.value).toBe('');
    });
  });
});
