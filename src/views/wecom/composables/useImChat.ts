/**
 * IM 聊天状态管理
 *
 * 管理：会话列表、消息历史、发送消息、会话操作（置顶/免打扰/删除）
 */
import { ref, computed, watch, type Ref } from 'vue';
import type { ImSession, ImMessage, Conversation, ChatMessage, ImGroup } from '../types/im';
import {
  fetchSessionList,
  fetchChatHistory,
  fetchSendMessage,
  fetchPinSession,
  fetchUnpinSession,
  fetchSetNotDisturb,
  fetchDeleteSession,
  fetchClearUnread,
  fetchMarkAsRead,
  fetchWithdrawMessage,
  fetchMyGroups,
  fetchGroupInfo,
  fetchGroupMembers,
  fetchIMUserInfo,
} from '../api/index';

interface UseImChatOptions {
  currentUserId: Ref<string>;
}

/** 头像背景色池（统一主题色：按用户决策，所有头像同色，识别度由名字承担） */
const avatarColors = [
  'rgb(var(--primary-color))', 'rgb(var(--primary-color))', 'rgb(var(--primary-color))', 'rgb(var(--primary-color))',
  'rgb(var(--primary-color))', 'rgb(var(--primary-color))', 'rgb(var(--primary-color))', 'rgb(var(--primary-color))',
  'rgb(var(--primary-color))', 'rgb(var(--primary-color))', 'rgb(var(--primary-color))', 'rgb(var(--primary-color))',
];

function hashColor(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) hash = str.charCodeAt(i) + ((hash << 5) - hash);
  return avatarColors[Math.abs(hash) % avatarColors.length];
}

/** 格式化时间 */
function formatTime(timeStr: string | number): string {
  if (!timeStr) return '';
  const d = typeof timeStr === 'number' ? new Date(timeStr) : new Date(timeStr);
  const now = new Date();
  const diff = now.getTime() - d.getTime();
  const dayDiff = Math.floor(diff / 86400000);

  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');

  if (dayDiff === 0) return `${hh}:${mm}`;
  if (dayDiff === 1) return `昨天 ${hh}:${mm}`;
  if (d.getFullYear() === now.getFullYear()) {
    return `${d.getMonth() + 1}/${d.getDate()} ${hh}:${mm}`;
  }
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
}

/** 将 ImSession 转换为前端展示 Conversation */
function sessionToConversation(s: ImSession, currentUserId: string, onlineUsers: Set<string>): Conversation {
  const targetUserId = s.type === 'friend'
    ? (s.toUserId === currentUserId ? s.userId : s.toUserId)
    : s.toUserId;
  const name = s.type === 'friend'
    ? (s.toUserId === currentUserId ? s.userName : s.toUserName)
    : s.toUserName;
  const avatar = s.type === 'friend'
    ? (s.toUserId === currentUserId ? s.userPhoto : s.toUserPhoto)
    : s.toUserPhoto;

  return {
    id: targetUserId,
    name: name || targetUserId,
    avatar: avatar || '',
    avatarColor: hashColor(targetUserId),
    lastMsg: s.lastMessageContent || '',
    lastTime: formatTime(s.lastChatTime),
    unread: s.unRead || 0,
    pinned: s.isTop || false,
    muted: s.notDisturb || false,
    type: s.type,
    onlineStatus: onlineUsers.has(targetUserId) ? 'online' : 'offline',
    typingUsers: [],
    groupId: s.groupId,
    rawSession: s,
  };
}

/** 将 ImMessage 转换为前端展示 ChatMessage */
function imMsgToChatMsg(m: ImMessage, currentUserId: string): ChatMessage {
  const senderId = m.fromId || m.fromUserId;
  const isMe = senderId === currentUserId || m.mine === true;

  return {
    id: m.msgId || m.cid || '',
    msgId: m.msgId || m.cid || '',
    type: (m.contentType?.toLowerCase() === 'image' ? 'image'
      : m.contentType?.toLowerCase() === 'file' ? 'file'
      : m.contentType?.toLowerCase() === 'voice' ? 'voice'
      : 'text') as ChatMessage['type'],
    content: m.isWithdrawn === '1' ? '[消息已撤回]' : (m.content || ''),
    time: formatTime(m.timestamp || m.sendTime),
    isSelf: isMe,
    isRead: m.readState === 1 || (m.readState as any) === '1',
    senderName: m.username || m.fromUsername || '',
    senderAvatar: m.avatar || m.fromUserPhoto || '',
    fileInfo: m.fileName ? {
      name: m.fileName,
      size: m.fileSize || 0,
      url: m.fileUrl || '',
    } : undefined,
    replyInfo: m.replyCid ? { cid: m.replyCid, content: m.replyContent || '' } : undefined,
    isWithdrawn: m.isWithdrawn === '1',
    rawMessage: m,
  };
}

export function useImChat(options: UseImChatOptions) {
  const { currentUserId } = options;

  // 会话列表
  const sessions = ref<ImSession[]>([]);
  const conversations = ref<Conversation[]>([]);
  const sessionLoading = ref(false);

  // 消息
  const messages = ref<Record<string, ChatMessage[]>>({});
  const messageLoading = ref(false);
  const hasMore = ref<Record<string, boolean>>({});

  // 激活会话
  const activeChatId = ref<string>('');

  // 群组
  const groups = ref<ImGroup[]>([]);
  const groupMembers = ref<Record<string, any[]>>({});

  // 在线用户
  const onlineUsers = ref<Set<string>>(new Set());

  // 当前用户信息
  const currentUser = ref({
    id: '',
    name: '',
    avatar: '',
  });

  // 排序后的会话列表
  const sortedConversations = computed(() => {
    return [...conversations.value].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      if (a.unread > 0 && b.unread === 0) return -1;
      if (b.unread > 0 && a.unread === 0) return 1;
      return (b.lastTime || '').localeCompare(a.lastTime || '');
    });
  });

  // 当前激活的 conversation
  const activeConversation = computed(() =>
    conversations.value.find(c => c.id === activeChatId.value)
  );

  // 当前会话的消息
  const activeMessages = computed(() =>
    messages.value[activeChatId.value] || []
  );

  // ========== 会话操作 ==========

  /** 加载会话列表 */
  async function loadSessions() {
    sessionLoading.value = true;
    try {
      const { data, error } = await fetchSessionList();
      if (!error && data) {
        sessions.value = data;
        conversations.value = data.map(s =>
          sessionToConversation(s, currentUserId.value, onlineUsers.value)
        );
      }
    } finally {
      sessionLoading.value = false;
    }
  }

  /** 加载群组列表 */
  async function loadGroups() {
    try {
      const { data } = await fetchMyGroups();
      if (data) groups.value = data;
    } catch { /* 静默 */ }
  }

  /** 创建新会话（发消息前） */
  function findOrCreateConversation(targetId: string, type: 'friend' | 'group' = 'friend'): Conversation {
    let conv = conversations.value.find(c => c.id === targetId && c.type === type);
    if (!conv) {
      conv = {
        id: targetId,
        name: targetId,
        avatar: '',
        avatarColor: hashColor(targetId),
        lastMsg: '',
        lastTime: formatTime(Date.now()),
        unread: 0,
        pinned: false,
        muted: false,
        type,
        onlineStatus: 'offline',
        typingUsers: [],
      };
      conversations.value.unshift(conv);
    }
    return conv;
  }

  /** 选择会话 */
  function selectConversation(id: string) {
    activeChatId.value = id;
    if (id && !messages.value[id]) {
      loadMessages(id);
    }
    // 标记已读
    const conv = conversations.value.find(c => c.id === id);
    if (conv && conv.unread > 0) {
      conv.unread = 0;
      fetchClearUnread(id, conv.type).catch(() => {});
      fetchMarkAsRead(id, conv.type).catch(() => {});
    }
  }

  // ========== 消息操作 ==========

  /** 加载消息历史 */
  async function loadMessages(targetId: string, msgId?: string, limit: number = 30) {
    messageLoading.value = true;
    try {
      const conv = conversations.value.find(c => c.id === targetId);
      const params: any = {
        toUserId: targetId,
        type: conv?.type || 'friend',
        limit,
      };
      if (msgId) params.msgId = msgId;

      const { data, error } = await fetchChatHistory(params);
      if (!error && data) {
        const chatMsgs = data.map(m => imMsgToChatMsg(m, currentUserId.value));
        if (msgId) {
          // 加载更多：往前插入
          messages.value[targetId] = [...chatMsgs, ...(messages.value[targetId] || [])];
        } else {
          messages.value[targetId] = chatMsgs;
        }
        hasMore.value[targetId] = chatMsgs.length >= limit;
      }
    } finally {
      messageLoading.value = false;
    }
  }

  /** 加载更多历史消息 */
  async function loadMoreMessages(targetId: string) {
    const existing = messages.value[targetId] || [];
    const oldestMsg = existing[0];
    if (oldestMsg) {
      await loadMessages(targetId, oldestMsg.msgId);
    }
  }

  /** 发送消息 */
  async function sendMessage(content: string, type: string = 'TEXT') {
    if (!activeChatId.value || !content.trim()) return;

    const conv = conversations.value.find(c => c.id === activeChatId.value);
    if (!conv) return;

    const command = {
      toUserId: activeChatId.value,
      content: content.trim(),
      contentType: type,
      type: conv.type || 'friend',
    };

    // 乐观更新：先添加本地消息
    const tempId = `temp_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const tempMsg: ChatMessage = {
      id: tempId,
      msgId: tempId,
      type: 'text',
      content: content.trim(),
      time: formatTime(Date.now()),
      isSelf: true,
      isRead: false,
      senderName: currentUser.value.name,
      senderAvatar: currentUser.value.avatar,
      isWithdrawn: false,
    };

    if (!messages.value[activeChatId.value]) {
      messages.value[activeChatId.value] = [];
    }
    messages.value[activeChatId.value].push(tempMsg);

    // 更新会话预览
    conv.lastMsg = content.trim();
    conv.lastTime = formatTime(Date.now());

    try {
      const { data, error } = await fetchSendMessage(command);
      if (!error && data) {
        // 替换临时消息
        const idx = messages.value[activeChatId.value].findIndex(m => m.id === tempId);
        if (idx >= 0) {
          messages.value[activeChatId.value][idx] = imMsgToChatMsg(data, currentUserId.value);
        }
      }
    } catch {
      // 发送失败标记
      const idx = messages.value[activeChatId.value].findIndex(m => m.id === tempId);
      if (idx >= 0) {
        messages.value[activeChatId.value][idx].content = tempMsg.content + ' ⚠️';
      }
    }
  }

  /** 撤回消息 */
  async function withdrawMessage(msgId: string) {
    try {
      await fetchWithdrawMessage(msgId);
    } catch { /* 静默 */ }
  }

  /** 处理 WebSocket 收到的私聊消息 */
  function handleWsFriendMessage(wsMsg: { fromid?: string; id?: string; content?: string; username?: string; avatar?: string; cid?: string; timestamp?: number; contentType?: string }) {
    const fromId = wsMsg.fromid || wsMsg.id || '';
    if (!fromId) return;

    // 确保会话存在
    findOrCreateConversation(fromId, 'friend');

    // 添加到消息列表
    if (!messages.value[fromId]) messages.value[fromId] = [];
    messages.value[fromId].push({
      id: wsMsg.cid || `ws_${Date.now()}`,
      msgId: wsMsg.cid || '',
      type: 'text',
      content: wsMsg.content || '',
      time: formatTime(wsMsg.timestamp || Date.now()),
      isSelf: false,
      isRead: false,
      senderName: wsMsg.username || fromId,
      senderAvatar: wsMsg.avatar || '',
      isWithdrawn: false,
    });

    // 更新会话预览 + 未读
    const conv = conversations.value.find(c => c.id === fromId);
    if (conv) {
      conv.lastMsg = wsMsg.content || '';
      conv.lastTime = formatTime(wsMsg.timestamp || Date.now());
      if (activeChatId.value !== fromId) {
        conv.unread = (conv.unread || 0) + 1;
      }
    }
  }

  /** 处理 WebSocket 收到的群聊消息 */
  function handleWsGroupMessage(wsMsg: { id?: string; groupId?: string; fromid?: string; content?: string; username?: string; avatar?: string; cid?: string; timestamp?: number }) {
    const groupId = wsMsg.id || wsMsg.groupId || '';
    if (!groupId) return;

    findOrCreateConversation(groupId, 'group');

    if (!messages.value[groupId]) messages.value[groupId] = [];
    messages.value[groupId].push({
      id: wsMsg.cid || `ws_${Date.now()}`,
      msgId: wsMsg.cid || '',
      type: 'text',
      content: wsMsg.content || '',
      time: formatTime(wsMsg.timestamp || Date.now()),
      isSelf: wsMsg.fromid === currentUserId.value,
      isRead: false,
      senderName: wsMsg.username || '',
      senderAvatar: wsMsg.avatar || '',
      isWithdrawn: false,
    });

    const conv = conversations.value.find(c => c.id === groupId);
    if (conv) {
      conv.lastMsg = `[群聊] ${wsMsg.username}: ${wsMsg.content || ''}`;
      conv.lastTime = formatTime(wsMsg.timestamp || Date.now());
      if (activeChatId.value !== groupId) {
        conv.unread = (conv.unread || 0) + 1;
      }
    }
  }

  /** 处理 WebSocket 用户上线/离线 */
  function handleWsUserStatus(wsMsg: { userid?: string; userId?: string; content?: string }) {
    const uid = wsMsg.userid || wsMsg.userId || '';
    if (!uid) return;

    if (wsMsg.content === 'online') {
      onlineUsers.value.add(uid);
    } else {
      onlineUsers.value.delete(uid);
    }

    // 更新相关会话的在线状态
    const conv = conversations.value.find(c => c.id === uid);
    if (conv) {
      conv.onlineStatus = onlineUsers.value.has(uid) ? 'online' : 'offline';
    }
  }

  // ========== 会话管理操作 ==========

  async function pinConversation(id: string) {
    const conv = conversations.value.find(c => c.id === id);
    if (!conv) return;
    conv.pinned = !conv.pinned;
    try {
      if (conv.pinned) {
        await fetchPinSession(id, conv.type);
      } else {
        await fetchUnpinSession(id, conv.type);
      }
    } catch {
      conv.pinned = !conv.pinned; // 回滚
    }
  }

  async function muteConversation(id: string) {
    const conv = conversations.value.find(c => c.id === id);
    if (!conv) return;
    conv.muted = !conv.muted;
    try {
      await fetchSetNotDisturb(id, conv.type, conv.muted);
    } catch {
      conv.muted = !conv.muted;
    }
  }

  async function markUnread(id: string) {
    const conv = conversations.value.find(c => c.id === id);
    if (conv) {
      conv.unread = 1;
    }
  }

  async function deleteConversation(id: string) {
    const conv = conversations.value.find(c => c.id === id);
    if (!conv) return;
    try {
      await fetchDeleteSession(id, conv.type);
      conversations.value = conversations.value.filter(c => c.id !== id);
      delete messages.value[id];
      if (activeChatId.value === id) {
        activeChatId.value = '';
      }
    } catch { /* 静默 */ }
  }

  /** 获取当前用户信息 */
  async function loadCurrentUser() {
    try {
      const { data } = await fetchIMUserInfo();
      if (data) {
        currentUser.value = {
          id: currentUserId.value,
          name: (data as any).userName || (data as any).name || '',
          avatar: (data as any).avatar || (data as any).userPhoto || '',
        };
      }
    } catch { /* 静默 */ }
  }

  return {
    // 状态
    sessions,
    conversations,
    sortedConversations,
    sessionLoading,
    messages,
    messageLoading,
    hasMore,
    activeChatId,
    activeConversation,
    activeMessages,
    groups,
    groupMembers,
    onlineUsers,
    currentUser,

    // 方法
    loadSessions,
    loadGroups,
    loadMessages,
    loadMoreMessages,
    sendMessage,
    withdrawMessage,
    selectConversation,
    findOrCreateConversation,
    pinConversation,
    muteConversation,
    markUnread,
    deleteConversation,
    loadCurrentUser,

    // WS 消息处理
    handleWsFriendMessage,
    handleWsGroupMessage,
    handleWsUserStatus,
  };
}
