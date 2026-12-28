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
 *  浮动 IM 和 /wecom 共享同一个 Pinia Store 实例 → 未读数 / 在线状态 / 会话列表自动同步
 */
import { computed, onUnmounted, ref } from 'vue';
import { useSystemDesignStore } from '@/store/modules/systemDesign';
import { extractList } from '@/utils/response';
import {
  addConnectionListener,
  connect,
  disconnect,
  ensureImTabLeadership,
  removeConnectionListener
} from '@/views/_business/im/im/composables/useImWebSocket';
import { draftPreview, readDraft } from '@/views/_business/im/im/utils/im-draft';
import { getCurrentUserId } from '@/views/_business/im/im/utils/user-cache';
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

/**
 * 20261106-chenweihua：会话列表在 /wecom 还要额外渲染两个本机/派生状态，
 * 它们不属于后端会话模型，故在这里扩展而不改 data.ts 的公共 ChatItem：
 *   - mentionUnread：im_session.mention_unread（D2，与 unread 各自独立）
 *   - draftText：本机未发送草稿的单行预览（D8，草稿不落服务端）
 */
export type WecomChatItem = ChatItem & {
  mentionUnread: number;
  draftText: string;
};

/**
 * 会话列表里最后一条消息的占位文案。
 * 后端 contentType 大小写混用（TEXT/text、WITHDRAW/withdraw），统一转大写后查表。
 */
const LAST_MESSAGE_PLACEHOLDER: Record<string, string> = {
  IMAGE: '[图片]',
  FILE: '[文件]',
  VOICE: '[语音]',
  VIDEO: '[视频]',
  MERGE_FORWARD: '[合并转发]',
  // 20261027-修复：撤回消息的会话列表预览显示占位文案而非被撤回的原文
  WITHDRAW: '[撤回消息]'
};

function lastMessagePreview(lastMsg: any): string {
  const contentType = String(lastMsg?.contentType || lastMsg?.type || 'TEXT').toUpperCase();
  return LAST_MESSAGE_PLACEHOLDER[contentType] ?? String(lastMsg?.content || '');
}

function sessionNameOf(session: any): string {
  const name = String(session.name || session.toUserName || session.username || '未知');
  // 20261228-chenweihua：后端系统助手账号默认名「助手」，IM 会话统一展示为「消息助手」，与虚拟 AI 助手区分
  return name === '助手' ? '消息助手' : name;
}

function sessionAvatarOf(session: any, nameStr: string): string {
  return String(session.avatar || session.toUserPhoto || nameStr.charAt(0) || '?');
}

function sessionTypeOf(session: any): 'group' | 'single' {
  return session.type === 'group' || session.sessionType === 'group' ? 'group' : 'single';
}

/** 群人数：无成员数字段时返回 undefined，让列表按「未提供」渲染而不是显示 0 */
function sessionMembersOf(session: any): number | undefined {
  const count = Number(session.memberCount || session.groupUserCount || 0);
  return count > 0 ? count : undefined;
}

function sessionOnlineStatusOf(session: any): string | undefined {
  if (session.onlineStatus) return String(session.onlineStatus);
  return session.userState ? 'online' : undefined;
}

/**
 * 20261228-chenweihua：初始化加载态提升为模块级，
 * 让 /wecom 外壳、浮层与 wecom-chat 各自调用 useWecomIm() 时共享同一份 loading，
 * 避免首屏恢复上次会话的自动选中把默认 AI 助手视图切走。
 */
const loading = ref(false);

export function useWecomIm() {
  // ═══════════════════════════════════════════════
  // 复用共享 Store（浮动 IM 同一个实例）
  // ═══════════════════════════════════════════════
  const store = useSystemDesignStore();

  // ═══════════════════════════════════════════════
  // 响应式状态
  // ═══════════════════════════════════════════════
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

  /**
   * 会话对应的本机草稿。
   * SendBox 落盘用的键是 store.selectMsgIndex，而它在不同入口下可能是 sessionId、
   * 也可能是对端 ID / 记录主键，所以这里按同一组候选键找，避免列表标记与实际恢复的草稿对不上。
   */
  function readSessionDraft(session: any) {
    const userId = String(currentUser.value.id || getCurrentUserId() || '');
    if (!userId) return null;
    const keys = [
      session.sessionId,
      session.msgSessionId,
      session.chatSessionId,
      session.toUserId,
      session.targetUserId,
      session.id
    ].filter((key: any) => key !== undefined && key !== null && key !== '');
    for (const key of keys) {
      const draft = readDraft(userId, String(key));
      if (draft?.text) return draft;
    }
    return null;
  }

  /** 将 Store 的 messageList 项转为 /wecom 的 ChatItem */
  function sessionToChatItem(session: any): WecomChatItem {
    const msgArr = session.message || [];
    const lastMsg = msgArr.length > 0 ? msgArr[msgArr.length - 1] : null;
    const lastMessage = lastMsg ? lastMessagePreview(lastMsg) : '';

    // 头像颜色：与 wecom-contact.vue 共享同一个 getAvatarColor，
    // 保证"通讯录里看到的人 / 聊天列表里看到的人 / 群聊列表里看到的群"颜色完全一致。
    const nameStr = session.name || session.toUserName || session.username || '';

    return {
      // 20260808-修复：原代码 `Number(session.id)` 在后端 id 为非数字字符串（如 "abc123"）时返回 NaN，
      // 导致 `selectChat(NaN)` 时无法匹配 store.messageList 中的会话（点击聊天不切换）。
      // 改为使用统一 session_id（与 systemDesign.ts 中 getMessageSessionId 保持一致）。
      id: getSessionKey(session),
      name: sessionNameOf(session),
      avatar: sessionAvatarOf(session, nameStr),
      avatarColor: getAvatarColor(nameStr),
      type: sessionTypeOf(session),
      lastMessage,
      lastTime: formatRelativeTime(session.lastChatTime || session.updateTime),
      unread: Number(session.badge || session.unRead || 0),
      // D2：「有人@我」与未读数各自独立，@过但未读的消息不会互相顶掉
      mentionUnread: Number(session.mentionUnread || 0),
      draftText: draftPreview(readSessionDraft(session)),
      pinned: Boolean(session.top || session.isTop),
      muted: Boolean(session.notDisturb || session.isDisturb),
      members: sessionMembersOf(session),
      onlineStatus: sessionOnlineStatusOf(session),
      messages: msgArr.map((m: any) => storeMessageToMessageItem(m))
    } as WecomChatItem;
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
      // MessageItem 类型字段名为 read；历史运行时键为 isRead，仅编译期断言保留原对象键
      isRead: msg.readState === 1 || msg.readState === '1' || msg.isRead === true
    } as unknown as MessageItem;
  }

  /** 会话列表（ChatItem 格式） */
  const chatList = computed<WecomChatItem[]>(() => {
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
    // 与这里的 currentUser（来自 /fe/im/session/userInfo 的展示资料）毫无关系。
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
      // userId（见该方法 userInfo.put("userId", row.get("user_id"))），原代码读的是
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

  /** 初始化：并行加载各数据块 + 建立 WS 连接 */
  async function initialize() {
    if (loading.value) return;
    loading.value = true;

    // 各数据块独立失败不影响其它块：原先一个 try 包住全部串行 await，
    // 任一接口失败会跳过后面所有数据（群列表/联系人/应用全空）。并行后逐块兜底。
    const guard = (label: string, task: Promise<unknown>) =>
      task.catch(err => console.error(`[useWecomIm] ${label}加载失败:`, err));

    try {
      // 会话链内部有真实依赖：历史预热/选中恢复都要读 setMessageList 之后的 messageList，
      // 且 IndexedDB 补齐必须先于覆盖，故这条链保持串行。其余数据块与会话列表无关，全部并行。
      const sessionChain = (async () => {
        try {
          await store.hydratePersistFromIdb();
        } catch {
          /* ignore */
        }
        const { getMsgList } = await import('@/service/api/im-api');
        const msgRes: any = await getMsgList();
        store.setMessageList(extractList(msgRes));
        // 20261204-chenweihua：先恢复「当前/上次选中」会话的历史（一次请求即可出消息），
        // 其它会话的预热放后台跑，别让首屏多等 5 次历史请求。
        await store.restoreSelectedSessionFromServer();
        // 20261205-chenweihua：首屏只是把「上次/第一个」会话直接展示出来（秒开），用户并没有主动点进来。
        // 标记为被动展示：聊天区的可视置读会跳过它，未读数保持刚显示的值，不会「1 刚出现就被清成 0」。
        // 用户点开会话、在消息区滚动或发消息后自动解除（见 store.setPassiveReadSession 的调用方）。
        store.setPassiveReadSession(store.selectMsgIndex);
        store.preloadRecentSessionHistory(5).catch(err => console.warn('[useWecomIm] 会话历史预热失败:', err));
      })();

      const groupChatChain = (async () => {
        const { getGroupChatList } = await import('@/service/api/im-api');
        const res: any = await getGroupChatList();
        store.setGroupChatList(extractList(res));
      })();

      const appListChain = (async () => {
        const { getImAppList } = await import('@/service/api/im-app');
        const res: any = await getImAppList();
        store.setImAppList(res?.data || res || []);
      })();

      const contactsChain = (async () => {
        await store.getDeptUserDataAction();
        store.setContactsLoaded(true);
      })();

      await Promise.all([
        guard('会话列表', sessionChain),
        guard('当前用户', loadCurrentUser()),
        guard('群聊列表', groupChatChain),
        guard('用户映射', store.fetchImUserProfileMapAction()),
        guard('通讯录', contactsChain),
        guard('IM 应用', appListChain)
      ]);

      // 建连放 finally：实时通道是页面必备能力，不能被任何附属数据加载失败牵连。
      // 不再判断 currentUser.value.id —— 建连身份取自 sso_user，与该展示资料无关。
    } catch (e) {
      console.error('[useWecomIm] 初始化失败:', e);
    } finally {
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
    // 20261204-chenweihua：不在这里整会话标已读，改由聊天区的可视检测按「真正看到的消息」回写。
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
  async function sendMessage(params: {
    content: string;
    contentType?: string;
    file?: File;
    replyInfo?: any;
    /** 20261106-新增：@提及（仅群聊） */
    atUserIds?: string[];
    atAll?: boolean;
  }) {
    if (!store.selectMsgIndex) {
      throw new Error('请先选择会话');
    }
    return await store.sendMessageAction({
      content: params.content,
      contentType: params.contentType || 'TEXT',
      file: params.file,
      replyInfo: params.replyInfo,
      atUserIds: params.atUserIds,
      atAll: params.atAll
    });
  }

  // ═══════════════════════════════════════════════
  // 生命周期清理
  // ═══════════════════════════════════════════════
  // 20261204-chenweihua：原「回到前台就把当前会话整会话标已读」已移除。
  // 已读口径改为「消息真正出现在可视区域」，由聊天区的可视检测负责，后台期间的消息不再被误判为已读。

  onUnmounted(() => {
    disconnectWs();
    // 20261205-chenweihua：「被动展示」只服务 /wecom 首屏，离页即解除，
    // 避免把限制带去浮动 IM 面板（在面板里看消息仍应正常标已读）。
    store.setPassiveReadSession(null);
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
