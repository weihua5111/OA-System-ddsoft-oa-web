/**
 * 通知消息全局 Store
 *
 * 职责：
 * 1. 维护未读消息计数（站内信 + IM 系统消息，按消息去重后合并计数）
 * 2. 维护内存消息列表（WebSocket 推送的实时消息 + IM 即时消息预览 + 拉取的历史消息）
 * 3. 提供标记已读 / 全部已读 action（调后端 API）
 */
import { reactive, ref } from 'vue';
import { defineStore } from 'pinia';
import {
  fetchMessageList,
  fetchMessageStatistics,
  markAllMessageAsRead,
  markMessageAsRead
} from '@/service/api/notification';
import { getSysMessages, getSysMsgUnreadCount, markAllSysMsgRead, markSysMsgRead } from '@/service/api/im-social';
// 20261121-chenweihua：读 OA 流程通知时联动读助手好友会话（IM 副本已读同步）
import { markAsRead as imMarkAsRead } from '@/service/api/im-message';
// 20261121-chenweihua：已读成功后广播，通知中心页（含其他标签页）角标实时递减
import { emitNoticeRead } from '@/utils/notice-read-sync';
import { SetupStoreId } from '@/enum';

/** 通知项（内存中的实时推送消息） */
export interface NoticeItem {
  id?: number | string;
  title?: string;
  read: boolean;
  /** 展示文案（字符串）或 OA 结构化对象 */
  message: any;
  time: string;
  /** oa=站内信/流程；im=IM 会话预览；sys=IM 系统消息（站内信同步过来的那条） */
  kind?: 'oa' | 'im' | 'sys';
  /** IM：会话键（sessionId / toUserId） */
  sessionId?: string;
  chatType?: 'friend' | 'group' | string;
  msgId?: string;
  /** 点击消息要跳转的地址（新窗口打开） */
  contentUrl?: string;
  /** 20261121-chenweihua：OA 功能编码（201=流程待办、204=流程抄送），用于助手会话镜像去重 */
  functionCode?: string;
  /** 20261121-chenweihua：OA 发送人 userId（流程通知=助手账号），读 OA 时联动读助手会话用 */
  userId?: string;
}

/**
 * 20261109-chenweihua：消息去重键。
 * <p>
 * 为什么需要：一条业务消息（如「XX 把超级表单分享给你」）会同时落到站内信和 IM 系统消息，
 * 两个通道各推一次。如果按到达次数计数，角标会 +2，用户会以为有两条消息。
 * 用「跳转地址 + 正文」做键，两条记录会被认成同一条，只计一次。
 */
function messageKey(contentUrl: string | undefined, content: unknown): string {
  return `${contentUrl || ''}|${typeof content === 'string' ? content : JSON.stringify(content ?? '')}`;
}

export const useNoticeStore = defineStore(SetupStoreId.Notice, () => {
  /** 内存消息列表（WebSocket 推送的最近消息 + 拉取到的历史消息） */
  const state = reactive({
    notices: [] as NoticeItem[]
  });

  /** 未读消息总数（站内信 + IM 系统消息去重后的合计） */
  const unreadCount = ref(0);

  /** 是否已初始化（避免重复请求） */
  const initialized = ref(false);

  /**
   * 20261109-chenweihua：已计入未读角标的消息键。
   * <p>
   * 站内信与 IM 系统消息各到一次时，靠这个集合保证只计一次；
   * 拉取历史列表后也会用它把「本来就未读」的消息预置进去，
   * 避免同一批消息在刷新后又各 +1。
   */
  const countedKeys = new Set<string>();

  /**
   * 20261109-chenweihua：被合并丢弃的 IM 系统消息（与站内信同一条）：去重键 → IM 消息 ID。
   * <p>
   * 同一条消息在站内信和 IM 各存一份，展示时只留一条（站内信优先）。
   * 但标已读时必须两个通道都标：只标站内信的话，IM 那份仍是未读，
   * 下次拉列表时未读数又把它算回来 —— 用户点完消息，角标纹丝不动。
   */
  const mirroredSysMsgId = new Map<string, string>();

  // 消息列表操作

  /** 添加一条实时推送消息（不参与未读计数） */
  const addNotice = (notice: NoticeItem) => {
    state.notices.unshift(notice);
    // 保持最多 50 条
    if (state.notices.length > 50) {
      state.notices = state.notices.slice(0, 50);
    }
  };

  /**
   * 20261109-chenweihua：记一条消息（站内信或 IM 系统消息）。
   * <p>
   * 与 addNotice 的区别：这里会按去重键判断这条消息是不是「新的未读消息」，
   * 只有新的才把未读角标 +1 —— 同一条消息在站内信和 IM 各推一次时不会重复计数。
   *
   * <p>20261211：返回「是否首次收到」，供调用方决定要不要弹窗。
   * 后端 pushNoticeToUser 对同一条通知**无条件先推 WebSocket 再推 SSE**，
   * 而 web 端两条通道都连（base-layout 里 initSSE + 全局 WS），
   * 两侧又都调 $notification.create —— 结果一条通知弹两次、列表里两条，
   * 只有角标因为 countedKeys 才是对的。
   *
   * <p>去重放在这里而不是各通道里：一处生效，将来新增通道也自动受保护。
   * **只对 kind==='oa' 按通知 id 去重**——IM 预览与系统消息有自己的合并语义
   * （addImNotice 按会话合并），不能拿站内信的 id 规则去套。
   */
  const pushMessage = (notice: NoticeItem): boolean => {
    if (notice.kind === 'oa' && notice.id !== undefined && notice.id !== null) {
      const dup = state.notices.some(n => n.kind === 'oa' && String(n.id) === String(notice.id));
      if (dup) {
        return false;
      }
    }
    const key = messageKey(notice.contentUrl, notice.message);
    addNotice(notice);
    if (!notice.read && !countedKeys.has(key)) {
      countedKeys.add(key);
      unreadCount.value += 1;
    }
    return true;
  };

  /**
   * 添加/更新一条 IM 预览通知。
   * 同一会话合并为一条（提到最前），避免连发刷屏。
   */
  const addImNotice = (payload: {
    sessionId: string;
    chatType?: string;
    fromName: string;
    preview: string;
    msgId?: string;
  }) => {
    const sessionId = String(payload.sessionId || '').trim();
    if (!sessionId) return;

    const text = `${payload.fromName || '新消息'}：${payload.preview || '[消息]'}`;
    const time = new Date().toLocaleString();
    const existingIdx = state.notices.findIndex(n => n.kind === 'im' && String(n.sessionId) === sessionId);

    if (existingIdx >= 0) {
      const prev = state.notices[existingIdx];
      state.notices.splice(existingIdx, 1);
      state.notices.unshift({
        ...prev,
        message: text,
        title: payload.fromName || '即时消息',
        time,
        read: false,
        msgId: payload.msgId || prev.msgId,
        chatType: payload.chatType || prev.chatType || 'friend',
        kind: 'im',
        sessionId
      });
      return;
    }

    addNotice({
      kind: 'im',
      sessionId,
      chatType: payload.chatType || 'friend',
      title: payload.fromName || '即时消息',
      message: text,
      msgId: payload.msgId,
      read: false,
      time
    });
  };

  /** 移除一条消息 */
  const removeNotice = (notice: NoticeItem) => {
    const idx = state.notices.indexOf(notice);
    if (idx > -1) state.notices.splice(idx, 1);
  };

  /** 标记单条已读（仅内存） */
  const readNotice = (notice: NoticeItem) => {
    const idx = state.notices.indexOf(notice);
    if (idx > -1) state.notices[idx].read = true;
  };

  /**
   * 20261109-chenweihua：标记一条消息已读（内存 + 后端）。
   * <p>
   * 站内信与 IM 系统消息各走各的接口，所以这里按 kind 分派。
   */
  const markItemRead = async (notice: NoticeItem) => {
    if (notice.read) return;
    readNotice(notice);
    const key = messageKey(notice.contentUrl, notice.message);
    if (countedKeys.delete(key)) {
      unreadCount.value = Math.max(0, unreadCount.value - 1);
    }
    try {
      if (notice.kind === 'sys') {
        if (notice.msgId || notice.id) {
          await markSysMsgRead({ msgId: String(notice.msgId || notice.id) });
        }
      } else if (notice.id) {
        const { error } = await markMessageAsRead(Number(notice.id), true);
        // 20261121-chenweihua：OA 已读落库成功才广播（通知页角标以后端为准刷新）
        if (!error) emitNoticeRead();
        // 同一条消息的 IM 副本也要标已读，否则下次拉列表未读数又把它算回来
        const mirroredId = mirroredSysMsgId.get(key);
        if (mirroredId) {
          await markSysMsgRead({ msgId: mirroredId });
          mirroredSysMsgId.delete(key);
        }
        // 20261121-chenweihua：流程待办/抄送的 IM 副本是助手好友会话，标 OA 已读时联动读该会话，
        // 否则助手会话永远未读、铃铛角标不消（与当年 sys 镜像同类问题）。
        if ((notice.functionCode === '201' || notice.functionCode === '204') && notice.userId) {
          await imMarkAsRead({ fromUserId: notice.userId, type: 'friend' });
        }
      }
    } catch {
      // 标已读失败不打扰用户（静默）
    }
  };

  /** 全部标记已读（内存 + 后端 OA + IM 系统消息） */
  const readAll = async () => {
    try {
      const { error } = await markAllMessageAsRead();
      // 20261121-chenweihua：OA 全读落库成功才广播（通知页角标以后端为准刷新）
      if (!error) emitNoticeRead();
    } catch {
      // 后端失败不阻塞内存操作
    }
    try {
      await markAllSysMsgRead();
    } catch {
      // 同上
    }
    // 20261121-chenweihua：OA 全读不覆盖 IM 好友会话，助手流程会话需逐会话联动已读
    const assistantIds = new Set(
      state.notices
        .filter(n => (n.functionCode === '201' || n.functionCode === '204') && n.userId)
        .map(n => String(n.userId))
    );
    // 并行联动已读（助手账号通常仅 1 个）；每个请求自带 catch，单个失败静默、不影响其余会话与 OA 全读
    await Promise.all([...assistantIds].map(id => imMarkAsRead({ fromUserId: id, type: 'friend' }).catch(() => null)));
    state.notices.forEach(item => {
      item.read = true;
    });
    unreadCount.value = 0;
    countedKeys.clear();
  };

  /**
   * 20261121-chenweihua：IM 助手会话被阅读后，把内存里对应的 OA 流程通知行同步为已读（仅内存）。
   * <p>
   * 后端在 IM 已读接口里已镜像标掉 fe_oa_notice 行（markFlowNoticesReadBySender），
   * 这里只对齐铃铛角标的内存口径：否则 IM 未读清零了、内存 OA 未读还挂着，铃铛数字不减。
   * 不调任何 API、不广播（广播由调用方在 IM 已读成功后统一发）。
   */
  const syncAssistantOaRead = (fromUserId: string) => {
    const senderId = String(fromUserId || '');
    if (!senderId) return;
    state.notices.forEach(item => {
      if (
        item.kind === 'oa' &&
        !item.read &&
        (item.functionCode === '201' || item.functionCode === '204') &&
        String(item.userId) === senderId
      ) {
        item.read = true;
        if (countedKeys.delete(messageKey(item.contentUrl, item.message))) {
          unreadCount.value = Math.max(0, unreadCount.value - 1);
        }
      }
    });
  };

  /** 清空内存消息 */
  const clearNotice = () => {
    state.notices = [];
  };

  // 未读计数操作

  /** 从后端同步未读总数 */
  const syncUnreadCount = async () => {
    try {
      const { data, error } = await fetchMessageStatistics();
      if (!error && data) {
        unreadCount.value = Number(data.totalCount ?? 0);
      }
    } catch {
      // 请求失败保持原值
    }
    initialized.value = true;
  };

  /** 未读数 +1（WebSocket 收到新消息时调用） */
  const incrementUnread = () => {
    unreadCount.value += 1;
  };

  /** 未读数 -1（标记单条已读时调用） */
  const decrementUnread = () => {
    if (unreadCount.value > 0) unreadCount.value -= 1;
  };

  /** 设置未读数 */
  const setUnreadCount = (count: number) => {
    unreadCount.value = Math.max(0, count);
  };

  // 拉取历史消息

  /**
   * 20261109-chenweihua：拉取站内信 + IM 系统消息，合并成一份列表并算好未读角标。
   * <p>
   * 为什么要拉：之前铃铛弹层里的列表只有内存里的实时推送，
   * 刷新页面就没了（弹层显示「无数据」），但角标上的未读数还在 ——
   * 用户看到「有 3 条未读，点开却是空的」。
   * <p>
   * 角标口径：站内信未读总数 + IM 系统消息里没有同时存在站内信的未读数
   * （同一条消息两个通道各存一份，只算一次）。
   */
  const loadNotices = async () => {
    const oaItems: NoticeItem[] = [];
    const imItems: NoticeItem[] = [];
    let oaUnreadTotal = 0;
    let imUnreadTotal = 0;

    try {
      const { data, error } = await fetchMessageList({ pageSize: 20 });
      if (!error && data?.data) {
        data.data.forEach(item => {
          oaItems.push({
            id: item.id,
            title: item.moduleName || item.functionName || '系统通知',
            message: item.content || '',
            contentUrl: item.contentUrl || '',
            read: item.readFlag === '1',
            time: item.createTime || item.createDate || '',
            kind: 'oa',
            // 20261121-chenweihua：带上功能编码/发送人，供助手会话镜像去重与联动已读
            functionCode: item.functionCode || '',
            userId: item.userId || ''
          });
        });
      }
    } catch {
      // 拉取失败不影响已有内容
    }

    try {
      const { data, error } = await fetchMessageStatistics();
      if (!error && data) oaUnreadTotal = Number(data.totalCount ?? 0);
    } catch {
      // 忽略
    }

    try {
      const { data, error } = await getSysMessages();
      if (!error && Array.isArray(data)) {
        data.forEach(item => {
          imItems.push({
            id: item.msgId,
            msgId: item.msgId,
            title: item.title || '系统通知',
            message: item.content || '',
            contentUrl: item.contentUrl || '',
            read: Boolean(item.read),
            time: item.timestamp || '',
            kind: 'sys'
          });
        });
      }
    } catch {
      // 拉取失败不影响已有内容
    }

    try {
      const { data, error } = await getSysMsgUnreadCount();
      if (!error && data !== null && data !== undefined) imUnreadTotal = Number(data);
    } catch {
      // 忽略
    }

    // 合并去重：站内信优先，同一 key 的 IM 系统消息不再重复展示
    const seen = new Set<string>();
    const merged: NoticeItem[] = [];
    mirroredSysMsgId.clear();
    [...oaItems, ...imItems].forEach(item => {
      const key = messageKey(item.contentUrl, item.message);
      if (seen.has(key)) {
        // 被丢掉的那份如果是 IM 系统消息，记下它的 ID：标已读时要一并标掉
        if (item.kind === 'sys' && item.msgId) mirroredSysMsgId.set(key, String(item.msgId));
        return;
      }
      seen.add(key);
      merged.push(item);
    });
    merged.sort((a, b) => String(b.time || '').localeCompare(String(a.time || '')));

    // IM 未读里，与站内信重复的部分不再重复计数
    const oaKeys = new Set(oaItems.filter(i => !i.read).map(i => messageKey(i.contentUrl, i.message)));
    const mirrored = imItems.filter(i => !i.read && oaKeys.has(messageKey(i.contentUrl, i.message))).length;

    // 保留 IM 会话预览（实时推送来的聊天摘要），它们不属于系统消息。
    // 20261121-chenweihua：助手流程通知在 fe_oa_notice 与 IM 好友会话各存一份，
    // 铃铛只保留 OA 行（带已读/跳转口径），丢弃正文相同的助手会话预览，避免同一条消息显示两条。
    // 预览文案格式为 `${fromName}：${content}`，按正文与 OA 流程行精确匹配；
    // 用户关闭 msg 渠道时无 OA 行，预览保留不误丢。
    const wfContents = new Set(
      oaItems.filter(i => i.functionCode === '201' || i.functionCode === '204').map(i => String(i.message))
    );
    const chatPreviews = state.notices.filter(n => {
      if (n.kind !== 'im' || n.chatType !== 'friend') return true;
      const body = String(n.message).slice(String(n.title || '').length + 1);
      return !wfContents.has(body);
    });
    state.notices = [...merged, ...chatPreviews].slice(0, 50);

    countedKeys.clear();
    merged.filter(i => !i.read).forEach(i => countedKeys.add(messageKey(i.contentUrl, i.message)));
    unreadCount.value = oaUnreadTotal + Math.max(0, imUnreadTotal - mirrored);
    initialized.value = true;
  };

  return {
    state,
    unreadCount,
    initialized,
    // 消息列表
    addNotice,
    addImNotice,
    pushMessage,
    removeNotice,
    readNotice,
    markItemRead,
    readAll,
    syncAssistantOaRead,
    clearNotice,
    // 未读计数
    syncUnreadCount,
    incrementUnread,
    decrementUnread,
    setUnreadCount,
    // 历史消息
    loadNotices
  };
});

export default useNoticeStore;
