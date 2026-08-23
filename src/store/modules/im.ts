/**
 * FlowEngine IM 模块状态管理
 * 高性能企业级即时通讯状态管理（内测应用版本）
 * @author chenweihua
 * @version 1.0.0
 */

import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { localStg } from '@/utils/storage';
import type {
  Session,
  Message,
  Group,
  Contact,
  ContactCategoryData,
  AssistantSetting,
  SysMessage,
  MessageContentType,
  SendMessageParams,
} from '@/views/_business/im/im/types/im';
import * as imApi from '@/views/_business/im/im/api/index';

/** IM Store（内测应用版本）*/
export const useImStore = defineStore('im', () => {
  // ========== 状态定义 ==========

  /** 当前用户信息 */
  const currentUser = ref<{ id: string; name: string; avatar: string }>({
    id: localStg.get('user_id') || '',
    name: localStg.get('user_name') || '',
    avatar: localStg.get('user_avatar') || '',
  });

  /** 会话列表 */
  const sessionList = ref<Session[]>([]);

  /** 群聊列表 */
  const groupList = ref<Group[]>([]);

  /** 当前选中的会话ID */
  const currentSessionId = ref<string | null>(null);

  /** 当前选中的会话类型 */
  const currentSessionType = ref<'friend' | 'group'>('friend');

  /** 消息列表（当前会话的消息） */
  const messageList = ref<Message[]>([]);

  /** 联系人分类数据 */
  const contactData = ref<ContactCategoryData[]>([]);

  /** 小助手设置 */
  const assistantSetting = ref<AssistantSetting | null>(null);

  /** 系统消息列表 */
  const sysMessageList = ref<SysMessage[]>([]);

  /** 系统消息未读数 */
  const sysUnreadCount = ref(0);

  /** IM总未读数 */
  const totalUnreadCount = computed(() => {
    return sessionList.value.reduce((sum, session) => sum + (session.unRead || 0), 0) + sysUnreadCount.value;
  });

  /** IM窗口显示状态 */
  const imVisible = ref(false);

  /** IM加载状态 */
  const loading = ref(false);

  /** 当前Tab值：1-消息 2-群聊 3-联系人 */
  const tabValue = ref('1');

  /** 搜索关键词 */
  const searchKeyword = ref('');

  // ========== 计算属性 ==========

  /** 筛选后的会话列表 */
  const filteredSessionList = computed(() => {
    if (!searchKeyword.value) return sessionList.value;
    return sessionList.value.filter((session) => session.name?.includes(searchKeyword.value));
  });

  /** 筛选后的群聊列表 */
  const filteredGroupList = computed(() => {
    if (!searchKeyword.value) return groupList.value;
    return groupList.value.filter((group) => group.groupName?.includes(searchKeyword.value));
  });

  /** 当前会话对象 */
  const currentSession = computed(() => {
    return sessionList.value.find((s) => s.id === currentSessionId.value) || null;
  });

  // ========== Actions ==========

  /**
   * 初始化IM数据
   */
  async function initIM() {
    loading.value = true;
    try {
      await Promise.all([fetchSessionList(), fetchMyGroups(), fetchSysUnreadCount()]);
    } finally {
      loading.value = false;
    }
  }

  /**
   * 获取会话列表
   */
  async function fetchSessionList() {
    try {
      const res = await imApi.fetchSessionList();
      sessionList.value = res || [];
    } catch {
      sessionList.value = [];
    }
  }

  /**
   * 获取群聊列表
   */
  async function fetchMyGroups() {
    try {
      const res = await imApi.fetchMyGroups();
      groupList.value = res || [];
    } catch {
      groupList.value = [];
    }
  }

  /**
   * 选择会话
   */
  function selectSession(session: Session) {
    currentSessionId.value = session.id;
    currentSessionType.value = session.type;

    // 加载历史消息
    loadHistoryMessages(session.id, session.type);

    // 更新未读数
    if (session.unRead && session.unRead > 0) {
      markAsRead(session.id, session.type);
    }
  }

  /**
   * 加载历史消息
   */
  async function loadHistoryMessages(toUserId: string, type: 'friend' | 'group') {
    try {
      const res = await imApi.fetchChatHistory({ toUserId, type, limit: 20 });
      messageList.value = res || [];
    } catch {
      messageList.value = [];
    }
  }

  /**
   * 切换Tab
   */
  function changeTab(tab: string) {
    tabValue.value = tab;
  }

  /**
   * 搜索会话
   */
  function searchSession(keyword: string) {
    searchKeyword.value = keyword;
  }

  /**
   * 发送消息
   */
  async function sendMessage(params: {
    content: string;
    contentType: MessageContentType;
    type?: 'friend' | 'group';
    toUserId?: string;
    replyInfo?: Message['replyInfo'];
    file?: File;
  }) {
    const targetId = params.toUserId || currentSessionId.value;
    const type = params.type || currentSessionType.value;

    if (!targetId) {
      throw new Error('未选择会话');
    }

    // 构建消息参数
    const messageParams: SendMessageParams = {
      fromId: currentUser.value.id,
      toUserId: targetId,
      content: params.content,
      type: type,
      contentType: params.contentType,
      cid: `temp_${Date.now()}_${Math.random().toString(36).substring(7)}`,
      replyInfo: params.replyInfo,
    };

    // 乐观更新：先添加到本地消息列表
    const tempMessage: Message = {
      msgId: messageParams.cid!,
      fromId: currentUser.value.id,
      toUserId: targetId,
      msgSourceId: targetId,
      type: type,
      content: params.content,
      contentType: params.contentType,
      timestamp: Date.now(),
      readState: 0,
      msgReceiveType: 0,
      msgSourceType: 1,
      isWithdraw: '0',
      mine: true,
      cid: messageParams.cid,
      status: 'sending',
    };

    messageList.value = [...messageList.value, tempMessage];

    // 如果有文件，先上传
    if (params.file) {
      const formData = new FormData();
      formData.append('file', params.file);
      formData.append('direName', 'im');

      try {
        const uploadRes = await imApi.fetchUploadFile(formData);
        tempMessage.content = uploadRes.relativeUrl;
        tempMessage.fileUrl = uploadRes.relativeUrl;
        tempMessage.fileName = uploadRes.name;
        tempMessage.fileSize = uploadRes.size.toString();
        tempMessage.fileStatus = 'ok';
        tempMessage.status = 'ok';
      } catch {
        tempMessage.status = 'error';
        tempMessage.fileStatus = 'error';
      }
    }

    try {
      // 调用API发送
      await imApi.fetchSendMessage(messageParams);
      tempMessage.status = 'ok';
    } catch {
      tempMessage.status = 'error';
    }
  }

  /**
   * 标记已读
   */
  async function markAsRead(toUserId: string, type: 'friend' | 'group' = 'friend') {
    try {
      await imApi.fetchMarkAsRead({ fromUserId: toUserId, type });
      // 更新本地状态
      const session = sessionList.value.find((s) => s.id === toUserId);
      if (session) {
        session.unRead = 0;
      }
    } catch {
      console.error('标记已读失败');
    }
  }

  /**
   * 撤回消息
   */
  async function withdrawMessage(msgId: string) {
    try {
      await imApi.fetchWithdrawMessage({ msgId });
      // 从消息列表移除
      messageList.value = messageList.value.filter((m) => m.msgId !== msgId);
    } catch {
      console.error('撤回消息失败');
    }
  }

  /**
   * 删除会话
   */
  async function deleteSession(toUserId: string) {
    try {
      await imApi.fetchDeleteSession({ toUserId });
      sessionList.value = sessionList.value.filter((s) => s.id !== toUserId);
      if (currentSessionId.value === toUserId) {
        currentSessionId.value = null;
        messageList.value = [];
      }
    } catch {
      console.error('删除会话失败');
    }
  }

  /**
   * 置顶/取消置顶会话
   */
  async function togglePinSession(toUserId: string, isTop: boolean) {
    try {
      if (isTop) {
        await imApi.fetchUnpinSession({ toUserId });
      } else {
        await imApi.fetchPinSession({ toUserId });
      }
      // 更新本地状态
      const session = sessionList.value.find((s) => s.id === toUserId);
      if (session) {
        session.isTop = !isTop;
      }
    } catch {
      console.error('置顶会话失败');
    }
  }

  /**
   * 设置免打扰
   */
  async function toggleNotDisturb(toUserId: string, notDisturb: boolean) {
    try {
      await imApi.fetchSetNotDisturb({
        toUserId,
        notDisturb: notDisturb ? '1' : '0',
      });
      // 更新本地状态
      const session = sessionList.value.find((s) => s.id === toUserId);
      if (session) {
        session.notDisturb = !notDisturb;
      }
    } catch {
      console.error('设置免打扰失败');
    }
  }

  /**
   * 创建群聊
   */
  async function createGroup(params: { groupName: string; memberIds?: string[] }) {
    try {
      const res = await imApi.fetchCreateGroup({
        groupName: params.groupName,
        ids: params.memberIds?.join(','),
      });
      // 添加到群聊列表
      groupList.value = [...groupList.value, res];
      return res;
    } catch {
      console.error('创建群聊失败');
      return null;
    }
  }

  /**
   * 获取聊天记录
   */
  async function fetchChatHistory(toUserId: string, type: 'friend' | 'group', msgId?: string, limit = 20) {
    try {
      const res = await imApi.fetchChatHistory({ toUserId, type, msgId, limit });
      return res || [];
    } catch {
      console.error('获取聊天记录失败');
      return [];
    }
  }

  /**
   * 获取系统消息未读数
   */
  async function fetchSysUnreadCount() {
    try {
      const res = await imApi.fetchSysMsgUnreadCount();
      sysUnreadCount.value = res || 0;
    } catch {
      console.error('获取系统消息未读数失败');
    }
  }

  /**
   * 显示/隐藏IM窗口
   */
  function toggleImVisible(visible?: boolean) {
    imVisible.value = visible !== undefined ? visible : !imVisible.value;
  }

  /**
   * 添加新会话
   */
  function addSession(session: Session) {
    const exists = sessionList.value.some((s) => s.id === session.id);
    if (!exists) {
      sessionList.value = [session, ...sessionList.value];
    }
  }

  /**
   * 更新会话最新消息
   */
  function updateSessionLastMessage(sessionId: string, message: Message) {
    const session = sessionList.value.find((s) => s.id === sessionId);
    if (session) {
      session.message = session.message || [];
      session.message.push(message);
      session.lastChatTime = new Date().toISOString();
    }
  }

  /**
   * 重置状态
   */
  function resetStore() {
    sessionList.value = [];
    groupList.value = [];
    currentSessionId.value = null;
    messageList.value = [];
    contactData.value = [];
    sysMessageList.value = [];
    sysUnreadCount.value = 0;
    tabValue.value = '1';
    searchKeyword.value = '';
  }

  return {
    // 状态
    currentUser,
    sessionList,
    groupList,
    currentSessionId,
    currentSessionType,
    messageList,
    contactData,
    assistantSetting,
    sysMessageList,
    sysUnreadCount,
    totalUnreadCount,
    imVisible,
    loading,
    tabValue,
    searchKeyword,
    filteredSessionList,
    filteredGroupList,
    currentSession,

    // Actions
    initIM,
    fetchSessionList,
    fetchMyGroups,
    selectSession,
    loadHistoryMessages,
    changeTab,
    searchSession,
    sendMessage,
    markAsRead,
    withdrawMessage,
    deleteSession,
    togglePinSession,
    toggleNotDisturb,
    createGroup,
    fetchChatHistory,
    fetchSysUnreadCount,
    toggleImVisible,
    addSession,
    updateSessionLastMessage,
    resetStore,
  };
});
