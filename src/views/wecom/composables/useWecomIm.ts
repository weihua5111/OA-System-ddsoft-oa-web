/**
 * useWecomIm — /wecom 页面与浮动 IM 共享引擎的桥接层
 *
 * 核心职责：
 *   1. 复用 useSystemDesignStore（浮动 IM 的 Pinia Store），不新建 Store
 *   2. 初始化 WebSocket 连接（复用浮动 IM 的 useImWebSocket）
 *   3. 加载会话列表 / 群聊列表 / 联系人 / 用户映射等初始数据
 *   4. 将 Store 数据转换为 /wecom 前端需要的 ChatItem 格式
 *
 * 数据流：
 *   后台 /fe/im/* API → useSystemDesignStore → 本 composable → wecom-chat.vue / wecom-contact.vue
 *
 * ⚠️ 浮动 IM 和 /wecom 共享同一个 Pinia Store 实例 → 未读数 / 在线状态 / 会话列表自动同步
 */
import { type Ref, computed, onUnmounted, ref, watch } from 'vue';
import { useSystemDesignStore } from '@/store/modules/systemDesign';
import {
  addConnectionListener,
  connect,
  disconnect,
  ensureImTabLeadership,
  removeConnectionListener
} from '@/views/_business/im/im/composables/useImWebSocket';
import type { ChatItem, MessageItem } from '../data';
import { getAvatarColor } from '../utils/avatarColor';

/**
 * 提取会话的统一标识（与 systemDesign.ts 中 getMessageSessionId 保持一致）。
 * 优先级：sessionId → msgSessionId → chatSessionId → toUserId → id
 * 这样保证 selectChat 时能找到对应的 session。
 */
function getSessionKey(session: any): string {
  if (!session) return '';
  return String(
    session.sessionId ||
      session.msgSessionId ||
      session.chatSessionId ||
      session.toUserId ||
      session.targetUserId ||
      session.id ||
      ''
  );
}

/** 当前登录用户信息 */
export interface WecomCurrentUser {
  id: string;
  name: string;
  avatar: string;
  avatarColor: string;
}

export function useWecomIm() {
  // ═══════════════════════════════════════════════
  // 复用共享 Store（浮动 IM 同一个实例）
  // ═══════════════════════════════════════════════
  const store = useSystemDesignStore();

  // ═══════════════════════════════════════════════
  // 响应式状态
  // ═══════════════════════════════════════════════
  const loading = ref(false);
  const wsConnected = ref(false);
  const currentUser = ref<WecomCurrentUser>({
    id: '',
    name: '',
    avatar: '',
    avatarColor: 'rgb(var(--primary-color))'
  });

  // ═══════════════════════════════════════════════
  // 计算属性：Store → ChatItem 格式转换
  // ═══════════════════════════════════════════════

  /** 将 Store 的 messageList 项转为 /wecom 的 ChatItem */
  function sessionToChatItem(session: any): ChatItem {
    const msgArr = session.message || [];
    const lastMsg = msgArr.length > 0 ? msgArr[msgArr.length - 1] : null;

    // 提取最后一条消息的文本（兼容多种字段名）
    let lastMessage = '';
    if (lastMsg) {
      const contentType = lastMsg.contentType || lastMsg.type || 'TEXT';
      if (contentType === 'TEXT' || contentType === 'text') {
        lastMessage = lastMsg.content || '';
      } else if (contentType === 'IMAGE' || contentType === 'image') {
        lastMessage = '[图片]';
      } else if (contentType === 'FILE' || contentType === 'file') {
        lastMessage = '[文件]';
      } else if (contentType === 'VOICE' || contentType === 'voice') {
        lastMessage = '[语音]';
      } else if (contentType === 'VIDEO' || contentType === 'video') {
        lastMessage = '[视频]';
      } else if (contentType === 'MERGE_FORWARD' || contentType === 'merge_forward') {
        lastMessage = '[合并转发]';
      } else if (contentType === 'withdraw' || contentType === 'WITHDRAW') {
        // 20261027-修复：撤回消息的会话列表预览应显示占位文案而非被撤回的原文
        lastMessage = '[撤回消息]';
      } else {
        lastMessage = lastMsg.content || '';
      }
    }

    // 头像颜色：与 wecom-contact.vue 共享同一个 getAvatarColor，
    // 保证"通讯录里看到的人 / 聊天列表里看到的人 / 群聊列表里看到的群"颜色完全一致。
    const nameStr = session.name || session.toUserName || session.username || '';

    return {
      // 20260808-修复：原代码 `Number(session.id)` 在后端 id 为非数字字符串（如 "abc123"）时返回 NaN，
      // 导致 `selectChat(NaN)` 时无法匹配 store.messageList 中的会话（点击聊天不切换）。
      // 改为使用统一 session_id（与 systemDesign.ts 中 getMessageSessionId 保持一致）。
      id: getSessionKey(session),
      name: session.name || session.toUserName || session.username || '未知',
      avatar: session.avatar || session.toUserPhoto || nameStr?.charAt(0) || '?',
      avatarColor: getAvatarColor(nameStr),
      type: session.type === 'group' || session.sessionType === 'group' ? 'group' : 'single',
      lastMessage,
      lastTime: formatRelativeTime(session.lastChatTime || session.updateTime),
      unread: Number(session.badge || session.unRead || 0),
      pinned: Boolean(session.top || session.isTop),
      muted: Boolean(session.notDisturb || session.isDisturb),
      members: session.memberCount || session.groupUserCount || undefined,
      onlineStatus: session.onlineStatus || (session.userState ? 'online' : undefined),
      messages: (msgArr || []).map((m: any) => storeMessageToMessageItem(m))
    } as ChatItem;
  }

  /** 将 Store 消息转为 /wecom 的 MessageItem */
  function storeMessageToMessageItem(msg: any): MessageItem {
    const fromId = msg.fromId || msg.fromid || msg.userId || '';
    return {
      id: Number(msg.id || msg.msgId) || Date.now(),
      senderId: fromId,
      senderName: msg.fromUsername || msg.username || msg.senderName || '',
      senderAvatar: msg.avatar || msg.fromUserPhoto || msg.senderAvatar || '',
      senderColor: msg.senderColor || 'rgb(var(--primary-color))',
      type: msg.contentType || msg.type || 'text',
      content: msg.content || '',
      time: formatRelativeTime(msg.timestamp || msg.time),
      isSelf: Boolean(msg.mine || msg.isSelf),
      isRead: msg.readState === 1 || msg.readState === '1' || msg.isRead === true
    };
  }

  /** 会话列表（ChatItem 格式） */
  const chatList = computed<ChatItem[]>(() => {
    return store.messageList.map(sessionToChatItem);
  });

  /** 未读消息总数 */
  const totalUnread = computed(() => {
    return store.messageList.reduce((sum: number, s: any) => sum + Number(s.badge || s.unRead || 0), 0);
  });

  /** 当前选中的会话 ID（Store 格式） */
  const activeSessionId = computed(() => store.selectMsgIndex);

  /** 当前会话的消息列表 */
  const activeMessages = computed<MessageItem[]>(() => {
    return store.currentSessionMessages.map(storeMessageToMessageItem);
  });

  // ═══════════════════════════════════════════════
  // WebSocket 连接管理
  // ═══════════════════════════════════════════════

  function onWsStateChange(connected: boolean) {
    wsConnected.value = connected;
    store.setWebsockState(connected);
  }

  /** 建立 WebSocket 连接 */
  function connectWs() {
    // 20261016-移除 `if (!currentUser.value.id) return;` 门禁。
    // 本连接层取用户身份走的是 utils/auth 的 getImSessionUserId()（读 localStorage sso_user），
    // 与这里的 currentUser（来自 /fe/im/session/userInfo 的展示资料）**毫无关系**。
    // 保留该判断等于让「附属的展示资料接口」去否决「实时通道能否建立」：
    // 该接口一旦慢、失败或字段不符，实时连接就永久不建立，且异常只落在 console 里。
    addConnectionListener(onWsStateChange);
    // 多 Tab：确保选举后再 connect（Follower 会被守卫跳过）
    ensureImTabLeadership();
    connect();
  }

  /** 断开 WebSocket */
  function disconnectWs() {
    // 20260911：全局 IM 通道由布局 bootstrap 持有，离开 /wecom 只卸监听，不断开连接，
    // 否则悬浮球未读/实时推送在其它业务页会失效。
    removeConnectionListener(onWsStateChange);
  }

  /** 强制断开（登出等场景） */
  function forceDisconnectWs() {
    removeConnectionListener(onWsStateChange);
    disconnect();
  }

  // ═══════════════════════════════════════════════
  // 数据加载
  // ═══════════════════════════════════════════════

  /** 获取当前用户信息 */
  async function loadCurrentUser() {
    try {
      // 优先从浮动 IM 的 /fe/im/session/userInfo 获取
      const { request } = await import('@/service/request');
      const res: any = await request.get('/fe/im/session/userInfo');
      const data = res?.data || res;
      // 20261016-修复：后端 ImSessionApplicationServiceImpl#getIMUserInfo 返回的字段是
      // **userId**（见该方法 userInfo.put("userId", row.get("user_id"))），原代码读的是
      // data.id → 恒为 undefined → currentUser.value.id 恒为空串 → initialize() 里的
      // `if (currentUser.value.id)` 与 connectWs() 内的同名判断双双短路，
      // **/wecom 页面 100% 不会调用 connect()**，降级链一次都进不去，
      // websockState 永远停在 null —— 正是「消息收取中…」常驻的直接原因。
      // 这里兼容后端真实字段 userId，并保留 id/user_id 兜底。
      const userId = data?.userId ?? data?.id ?? data?.user_id;
      if (userId) {
        currentUser.value = {
          id: String(userId),
          name: data.userName || data.username || data.nickName || data.name || '',
          avatar: data.avatar || data.photo || '',
          avatarColor: 'rgb(var(--primary-color))'
        };
      }
    } catch {
      console.warn('[useWecomIm] 获取用户信息失败，使用默认值');
    }
  }

  /** 初始化：加载所有数据 + 建立 WS 连接 */
  async function initialize() {
    if (loading.value) return;
    loading.value = true;

    try {
      // 0. IndexedDB 补齐本地会话消息（C3：LS 仅 meta 壳）
      try {
        await store.hydratePersistFromIdb();
      } catch {
        /* ignore */
      }

      // 1. 获取当前用户
      await loadCurrentUser();

      // 2. 加载会话列表（调用 Store 原有 action，会同时写入 store.messageList）
      const { getMsgList } = await import('@/service/api/im-api');
      const msgRes: any = await getMsgList();
      const sessions = Array.isArray(msgRes?.data)
        ? msgRes.data
        : Array.isArray(msgRes?.data?.list)
          ? msgRes.data.list
          : Array.isArray(msgRes)
            ? msgRes
            : [];
      store.setMessageList(sessions);

      // 始终从服务端合并历史（多浏览器互发后刷新必须看到对方内容，不能信本地缓存）
      await store.preloadRecentSessionHistory(5);
      await store.restoreSelectedSessionFromServer();

      // 3. 加载群聊列表
      const { getGroupChatList } = await import('@/service/api/im-api');
      const groupRes: any = await getGroupChatList();
      const groups = Array.isArray(groupRes?.data) ? groupRes.data : Array.isArray(groupRes) ? groupRes : [];
      store.setGroupChatList(groups);

      // 4. 加载用户映射（头像/性别）
      await store.fetchImUserProfileMapAction();

      // 5. 加载联系人数据（部门/常用/收藏）
      // Store 已有 getDeptUserDataAction()，对接 /admin/userselector/tree + /list
      await store.getDeptUserDataAction();
      store.setContactsLoaded(true);

      // 6. 加载 IM 应用列表
      const { getImAppList } = await import('@/service/api/im-app');
      const appRes: any = await getImAppList();
      store.setImAppList(appRes?.data || appRes || []);

      // 20261016-建连从 try 尾部移到 finally：
      // 上面 0~6 步全是串行 await，且共用一个 try。原先第 7 步 connectWs() 排在最后，
      // 任何一步抛错（群聊列表 / 部门树 / IM 应用等接口任一失败）都会跳到 catch，
      // 导致实时通道**永远不建立**，而异常只打在 console.error 里、用户毫无感知 ——
      // 表现就是 /wecom 顶部「消息收取中…」常驻、消息收不到。
      // 建连是页面的必备能力，不能被附属数据加载的失败牵连，故放 finally 保证必达。
    } catch (e) {
      console.error('[useWecomIm] 初始化失败:', e);
    } finally {
      // 7. 建立 WebSocket 连接（无论上面是否出错都要执行）
      // 同理不再判断 currentUser.value.id —— 建连身份取自 sso_user，与该资料无关。
      connectWs();
      loading.value = false;
    }
  }

  // ═══════════════════════════════════════════════
  // 会话操作（委托给 Store）
  // ═══════════════════════════════════════════════

  /** 选中会话：切会话并拉取服务端历史 */
  async function selectSession(sessionId: string, type: string) {
    await store.selectMessage({ id: sessionId, type });
    // 标记已读
    store.markSessionRead(sessionId).catch(() => {});
  }

  /** 从联系人发起新会话 */
  async function startChat(userData: any) {
    await store.clickChat(userData);
  }

  /** 切换置顶 */
  async function togglePin(session: any) {
    await store.setMessageIsTop(session);
  }

  /** 切换免打扰 */
  async function toggleMute(sessionId: string, isDisturb: boolean) {
    await store.setMessageIsDisturb({ id: sessionId, isDisturb });
  }

  /** 标记未读 */
  async function markUnread(sessionId: string) {
    await store.markSessionUnread(sessionId);
  }

  /** 删除会话 */
  async function removeSession(sessionId: string) {
    await store.deleteMessage(sessionId);
  }

  /**
   * 20260808-新增：发送消息（转发到 store.sendMessageAction）。
   * 修复 wecom-chat 发送消息无响应的 bug。
   */
  async function sendMessage(params: { content: string; contentType?: string; file?: File; replyInfo?: any }) {
    if (!store.selectMsgIndex) {
      throw new Error('请先选择会话');
    }
    return await store.sendMessageAction({
      content: params.content,
      contentType: params.contentType || 'TEXT',
      file: params.file,
      replyInfo: params.replyInfo
    });
  }

  // ═══════════════════════════════════════════════
  // 生命周期清理
  // ═══════════════════════════════════════════════
  onUnmounted(() => {
    disconnectWs();
  });

  // ═══════════════════════════════════════════════
  // 导出
  // ═══════════════════════════════════════════════
  return {
    // 状态
    loading,
    wsConnected,
    currentUser,

    // 数据（计算属性）
    chatList,
    totalUnread,
    activeSessionId,
    activeMessages,

    // Store 原始数据引用（传给浮动 IM 组件时需要）
    store,

    // 操作
    initialize,
    selectSession,
    startChat,
    togglePin,
    toggleMute,
    markUnread,
    removeSession,
    sendMessage,
    connectWs,
    disconnectWs,
    forceDisconnectWs
  };
}

/** 时间格式化工具 */
function formatRelativeTime(timestamp: any): string {
  if (!timestamp) return '';
  let date: Date;
  if (typeof timestamp === 'number') {
    date = timestamp > 1e12 ? new Date(timestamp) : new Date(timestamp * 1000);
  } else if (typeof timestamp === 'string') {
    date = new Date(timestamp);
  } else {
    date = new Date();
  }

  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const minute = 60 * 1000;
  const hour = 60 * minute;
  const day = 24 * hour;

  if (diff < minute) return '刚刚';
  if (diff < hour) return `${Math.floor(diff / minute)}分钟前`;
  if (diff < day) {
    const h = date.getHours().toString().padStart(2, '0');
    const m = date.getMinutes().toString().padStart(2, '0');
    return `${h}:${m}`;
  }
  if (diff < 2 * day) return '昨天';
  if (diff < 7 * day) {
    const weekDays = ['日', '一', '二', '三', '四', '五', '六'];
    return `周${weekDays[date.getDay()]}`;
  }
  const m = (date.getMonth() + 1).toString();
  const d = date.getDate().toString();
  return `${m}/${d}`;
}
