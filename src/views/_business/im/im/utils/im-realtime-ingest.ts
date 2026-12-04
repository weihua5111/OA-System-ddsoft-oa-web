/**
 * IM 实时消息入站处理（从 useImWebSocket 抽出）
 * 负责：聊天入库/弹窗、已读回执、撤回、状态推进。
 */
import { useSystemDesignStore } from '@/store/modules/systemDesign';
import { useNoticeStore } from '@/store/modules/notice';
import { IM_TAB_INSTANCE_STORAGE_KEY } from '@/utils/websocket';
import {
  type ImRealtimePayload,
  getImMessagePreview,
  normalizeImMessage
} from '@/views/_business/im/im/utils/message-normalize';
import { canAcceptMessage, markMessageAccepted } from '@/views/_business/im/im/utils/im-message-dedupe';
import { notifyIncomingMessage, playImIncomingSound } from '@/views/_business/im/im/utils/im-browser-notification';
import { showImMessagePopup } from '@/views/_business/im/im/utils/im-notification-popup';

// 20261126-chenweihua：跨窗口弹窗认领。同一条消息 Leader 直收、Follower 经 BroadcastChannel
// 转发会各 ingest 一次，此前每个窗口都弹（主窗口+独立窗口各一份）。用同源共享的 localStorage
// 记录已弹过的消息键，谁先认领谁弹，其余窗口只入库不弹。5 分钟过期清理防无限增长；
// 读写失败（隐私模式等）降级为照弹，不影响收消息主链路。
const POPUP_CLAIM_KEY = 'fe-im-popup-claim';
const POPUP_CLAIM_TTL = 5 * 60 * 1000;
// 隐藏窗口让位时长：可见窗口优先弹，隐藏窗口等一拍再认领，没人弹才轮到自己
const HIDDEN_YIELD_MS = 300;

function tryClaimPopup(key: string): boolean {
  if (!key) return true;
  try {
    const now = Date.now();
    const claims: Record<string, number> = JSON.parse(localStorage.getItem(POPUP_CLAIM_KEY) || '{}');
    if (claims[key]) return false;
    // 重建而非 delete：顺带清过期键，规避 no-dynamic-delete
    const fresh: Record<string, number> = {};
    for (const k of Object.keys(claims)) {
      if (now - claims[k] <= POPUP_CLAIM_TTL) fresh[k] = claims[k];
    }
    fresh[key] = now;
    localStorage.setItem(POPUP_CLAIM_KEY, JSON.stringify(fresh));
    return true;
  } catch {
    return true;
  }
}

const IM_INGEST_DEBUG = import.meta.env.DEV && localStorage.getItem('imWsDebug') === '1';

function ingestLog(...args: any[]) {}

function ingestWarn(...args: any[]) {
  if (IM_INGEST_DEBUG) console.warn(...args);
}

export function isHeartbeatMessage(data: any): boolean {
  if (data == null) return false;

  // 已解析的对象帧：仅按 type/event/kind 判断
  if (typeof data === 'object') {
    const t = String(data.type || data.event || data.kind || '').toLowerCase();
    return ['heartbeat', 'heartcheck', 'keepalive', 'ping', 'probe'].includes(t);
  }

  if (typeof data !== 'string') return false;
  const str = data.trim();
  // 空串 / 纯心跳文本
  if (!str || str === '{}' || str === 'heartCheck' || str === '"heartCheck"' || str === 'ping' || str === '"ping"') {
    return true;
  }
  try {
    const obj = JSON.parse(str);
    const t = obj && (obj.type || obj.event || obj.kind) ? String(obj.type || obj.event || obj.kind).toLowerCase() : '';
    if (t && ['heartbeat', 'heartcheck', 'keepalive', 'ping', 'probe'].includes(t)) return true;
  } catch {
    /* ignore */
  }
  return false;
}

export function ingestRealtimeChatMessage(
  data: ImRealtimePayload,
  chatType: 'friend' | 'group',
  currentUserId: string
) {
  const systemDesignStore = useSystemDesignStore();
  const msgObj = normalizeImMessage(data, { currentUserId, chatType });
  if (!msgObj) return;

  const attached = systemDesignStore.addMessageToSession(msgObj);
  if (attached) {
    markMessageAccepted(data);
  }

  if (msgObj.mine) return;

  const sessionId = String(msgObj.toUserId || msgObj.msgSourceId || msgObj.fromId || '');
  if (!sessionId) return;

  const onWecom =
    typeof location !== 'undefined' && (location.pathname === '/wecom' || location.pathname.startsWith('/wecom/'));
  const pageHidden = typeof document !== 'undefined' && document.hidden;
  const selectKey = String(systemDesignStore.selectMsgIndex || '');
  const viewingThisSession =
    onWecom &&
    !pageHidden &&
    Boolean(selectKey) &&
    (selectKey === sessionId ||
      selectKey.endsWith(`_${sessionId}`) ||
      selectKey.startsWith(`${sessionId}_`) ||
      selectKey.includes(sessionId));

  if (viewingThisSession) return;

  const session = systemDesignStore.messageList.find((s: any) => {
    const keys = [s.sessionId, s.msgSessionId, s.id, s.toUserId, s.targetUserId, s.groupId, s.fromId].map(x =>
      String(x || '')
    );
    return keys.includes(sessionId);
  });
  const muted = Boolean(session?.notDisturb || session?.isDisturb);

  const preview = getImMessagePreview(msgObj);
  const sessionTitle =
    (session && (session.name || session.toUserName || session.groupName)) ||
    msgObj.fromName ||
    (chatType === 'group' ? '群消息' : '新消息');
  const fromName = chatType === 'group' ? sessionTitle : msgObj.fromName || sessionTitle;

  if (!muted) {
    // 20261126-chenweihua：弹窗/系统通知/声音跨窗口只发一份，认领失败的本窗口只入库不提醒
    const alertKey = String(msgObj.msgId || '') || `${sessionId}:${msgObj.timestamp || ''}`;
    const fireAlert = () => {
      const claimAndAlert = () => {
        if (!tryClaimPopup(alertKey)) return;
        // 20261204-chenweihua：页面可见时系统通知整体不触发（含提示音），
        // 这里补一声，避免「有弹窗没声音」；页面隐藏时由 notifyIncomingMessage 自己响，别重复。
        if (!pageHidden) playImIncomingSound();
        showImMessagePopup({
          sessionId,
          chatType,
          fromName,
          preview
        });
        // 页面不可见时应用内弹窗没人看见 —— 由系统通知 + 提示音接手（模块内部自己判可见性）
        notifyIncomingMessage({
          sessionId,
          chatType,
          fromName,
          preview,
          muted,
          mention: msgObj.mentionMe === true
        });
      };
      // 20261126-chenweihua：跨窗口互斥认领。两窗口几乎同时 ingest 时（典型：都隐藏、
      // 让位定时对齐到同一拍），localStorage 读-改-写会竞态——都读到旧表、都认领成功、各弹一份。
      // Web Locks 把「认领+弹窗」串行化：后进者必能看到先进者的认领记录。API 不可用时降级直跑。
      if (navigator.locks?.request) {
        navigator.locks.request(POPUP_CLAIM_KEY, claimAndAlert).catch(() => claimAndAlert());
      } else {
        claimAndAlert();
      }
    };
    if (pageHidden) {
      setTimeout(fireAlert, HIDDEN_YIELD_MS);
    } else {
      fireAlert();
    }
  }

  try {
    useNoticeStore().addImNotice({
      sessionId,
      chatType,
      fromName,
      preview,
      msgId: msgObj.msgId
    });
  } catch (e) {
    ingestWarn('[IM Ingest] 写入头部通知失败', e);
  }
}

/** 处理已读回执（msg_state） */
export function handleReadReceipt(data: any, currentUserId: string) {
  const readerId = String(data?.fromId || data?.id || '');
  if (!readerId || readerId === currentUserId) return;
  const endMsgId = String(data?.endMsgId || '');
  // 20261204-chenweihua：可视即已读的回执带精确 msgIds（对方真正看到的那几条），
  // 有它时只标这几条，不能用位点/会话兜底，否则更早没看到的消息也会被标成已读。
  const receiptMsgIds: string[] = Array.isArray(data?.msgIds)
    ? data.msgIds.map((x: any) => String(x || '')).filter(Boolean)
    : [];
  // 群回执可选带 groupId/sessionId，避免无位点时串改所有群
  const groupHint = String(data?.groupId || data?.sessionId || '').trim();

  const systemDesignStore = useSystemDesignStore();
  let changed = false;

  systemDesignStore.messageList.forEach((s: any) => {
    if (!Array.isArray(s.message)) return;
    const isGroup = String(s.type || s.sessionType || '') === 'group';

    if (isGroup && groupHint) {
      const keys = [s.groupId, s.toUserId, s.sessionId, s.msgSessionId, s.chatSessionId, s.id].map(x =>
        String(x || '')
      );
      if (!keys.includes(groupHint)) return;
    }

    let endTs = 0;
    let hasEndInSession = false;
    if (endMsgId) {
      const endMsg = s.message.find((m: any) => String(m.msgId || m.id || '') === endMsgId);
      if (endMsg) {
        hasEndInSession = true;
        endTs = Number(endMsg.timestamp || 0);
      }
    }

    s.message = s.message.map((m: any) => {
      const mine = m.mine === true || String(m.fromId ?? '') === currentUserId;
      if (!mine || m.readState === 1) return m;

      let match = false;
      if (receiptMsgIds.length) {
        // 精确回执：只标对方真正看到的那几条
        const mid = String(m.msgId || m.id || '');
        match = receiptMsgIds.includes(mid);
        // 单聊再校验收件人，避免串到别的会话
        if (match && !isGroup) match = String(m.toUserId ?? '') === readerId;
      } else if (isGroup) {
        // 群聊 toUserId=groupId，不能用 readerId 比对
        if (endMsgId) {
          // 只动包含该位点的会话；无位点命中则不动（防串群）
          if (!hasEndInSession && !groupHint) return m;
          const mid = String(m.msgId || m.id || '');
          match = mid === endMsgId || (endTs > 0 && Number(m.timestamp || 0) <= endTs);
        } else if (groupHint) {
          match = true;
        } else {
          // 无群提示且无位点：拒绝全量标已读
          match = false;
        }
      } else {
        match = String(m.toUserId ?? '') === readerId;
      }

      if (!match) return m;
      changed = true;
      return { ...m, readState: 1, isRead: true };
    });
  });
  if (changed) systemDesignStore.saveStateToStorage();
}

/** 处理消息撤回通知（message_withdraw） */
export function handleWithdrawNotification(data: any) {
  const msgId = String(data?.msgId || '');
  if (!msgId) {
    ingestLog('[IM Ingest] 撤回通知缺少msgId: data=', data);
    return;
  }

  const withdrawUserId = data?.userId;
  const withdrawReason = data?.reason || '';
  const withdrawTime = new Date(data.timestamp || Date.now()).toISOString();

  const systemDesignStore = useSystemDesignStore();
  let changed = false;
  let matchCount = 0;

  systemDesignStore.messageList.forEach((s: any) => {
    if (!Array.isArray(s.message)) return;
    s.message = s.message.map((m: any) => {
      if (String(m.msgId || m.id || '') === msgId) {
        matchCount += 1;
        changed = true;
        return {
          ...m,
          contentType: 'withdraw',
          withdrawInfo: {
            withdrawTime,
            withdrawUserId,
            withdrawReason
          }
        };
      }
      return m;
    });
    // 20261027-修复：被撤回消息若为该会话时间序尾条，同步会话列表预览字段，
    // 否则会话列表仍展示被撤回的原文（撤回实时一致性缺陷，与 systemDesign 发送方同口径）
    const tail = s.message.length > 0 ? s.message[s.message.length - 1] : null;
    if (tail && String(tail.msgId || tail.id || '') === msgId) {
      s.lastMessageContent = '[撤回消息]';
      s.lastMessageType = 'withdraw';
      if (s.lastMsg) {
        s.lastMsg.content = '[撤回消息]';
        s.lastMsg.contentType = 'withdraw';
      }
    }
  });

  if (changed) {
    systemDesignStore.saveStateToStorage();
    ingestLog('[IM Ingest] 撤回成功: msgId=', msgId, 'matchCount=', matchCount);
  } else {
    ingestLog('[IM Ingest] 撤回未匹配: msgId=', msgId);
  }
}

/** 处理已读回执通知（message_read） */
export function handleReadNotification(data: any) {
  const msgId = String(data?.msgId || '');
  if (!msgId) {
    ingestLog('[IM Ingest] 已读通知缺少msgId: data=', data);
    return;
  }

  const readUserId = data?.userId;
  const readCount = data?.readCount;
  const readTime = new Date(data.timestamp || Date.now()).toISOString();

  const systemDesignStore = useSystemDesignStore();
  let changed = false;

  systemDesignStore.messageList.forEach((s: any) => {
    if (!Array.isArray(s.message)) return;
    s.message = s.message.map((m: any) => {
      if (String(m.msgId || m.id || '') === msgId) {
        changed = true;
        const currentReadStats = m.readStats || { readCount: 0, readUserIds: '', lastReadTime: '' };
        let readUserIds: string[] = [];
        try {
          readUserIds = currentReadStats.readUserIds ? JSON.parse(currentReadStats.readUserIds) : [];
        } catch {
          readUserIds = [];
        }
        if (readUserId && !readUserIds.includes(readUserId)) {
          readUserIds.push(readUserId);
        }
        return {
          ...m,
          readStats: {
            readCount: readCount || readUserIds.length,
            readUserIds: JSON.stringify(readUserIds),
            lastReadTime: readTime
          }
        };
      }
      return m;
    });
  });

  if (changed) {
    systemDesignStore.saveStateToStorage();
    ingestLog('[IM Ingest] 已读通知: msgId=', msgId, 'userId=', readUserId);
  }
}

/** 处理消息状态变更通知（message_state） */
export function handleStateChangeNotification(data: any) {
  const msgId = String(data?.msgId || '');
  if (!msgId) {
    ingestLog('[IM Ingest] 状态变更缺少msgId: data=', data);
    return;
  }

  const state = String(data?.state || '').toUpperCase();
  if (!state) {
    ingestLog('[IM Ingest] 状态变更缺少state: data=', data);
    return;
  }

  const systemDesignStore = useSystemDesignStore();
  let changed = false;
  const stateOrder: Record<string, number> = { SENDING: 0, SENT: 1, DELIVERED: 2, READ: 3 };

  systemDesignStore.messageList.forEach((s: any) => {
    if (!Array.isArray(s.message)) return;
    s.message = s.message.map((m: any) => {
      if (String(m.msgId || m.id || '') !== msgId) return m;
      const currentState = String(m.detailStatus || m.status || '').toUpperCase();
      const currentOrder = stateOrder[currentState] ?? 0;
      const newOrder = stateOrder[state] ?? 0;
      if (newOrder > currentOrder) {
        changed = true;
        return { ...m, detailStatus: state, status: state };
      }
      ingestLog('[IM Ingest] 状态倒退忽略: msgId=', msgId, 'current=', currentState, 'new=', state);
      return m;
    });
  });

  if (changed) {
    systemDesignStore.saveStateToStorage();
    ingestLog('[IM Ingest] 状态变更: msgId=', msgId, 'state=', state);
  }
}

/** 处理正在输入（typing） */
export function handleTypingNotification(data: any, currentUserId: string) {
  const fromUserId = String(data?.fromUserId || data?.fromId || data?.userId || '').trim();
  if (!fromUserId || fromUserId === String(currentUserId || '')) return;

  const sessionType = String(data?.sessionType || 'friend').toLowerCase();
  const isGroup = sessionType === 'group' || sessionType === 'groupchat';
  // 私聊：会话键=对方(from)；群聊：会话键=群ID
  const sessionId = String(
    data?.sessionId || (isGroup ? data?.toUserId || data?.groupId : fromUserId) || fromUserId
  ).trim();
  if (!sessionId) return;

  const rawFlag = data?.isTyping;
  const isTyping =
    rawFlag === true ||
    rawFlag === 1 ||
    String(rawFlag).toLowerCase() === 'true' ||
    String(data?.action || '').toLowerCase() === 'start';

  useSystemDesignStore().updateTypingStatus({
    fromUserId,
    sessionId,
    isTyping,
    ttlMs: 5000
  });
  ingestLog('[IM Ingest] typing:', { fromUserId, sessionId, isTyping });
}

/**
 * 20261109-chenweihua：处理系统消息（业务系统消息，站内信同步到 IM 的那一条）。
 * <p>
 * 为什么单独处理：它不是聊天消息 —— 不能进会话列表（那是「谁发的」语义），
 * 但要出现在铃铛消息列表里，未读时角标 +1，点击进详情页。
 */
export function handleSystemMessage(data: any) {
  const content = String(data?.content || '').trim();
  if (!content) return;
  const title = String(data?.title || '系统通知');
  const contentUrl = String(data?.contentUrl || '');
  useNoticeStore().pushMessage({
    id: data?.msgId,
    msgId: data?.msgId,
    title,
    message: content,
    contentUrl,
    read: false,
    time: new Date().toLocaleString(),
    kind: 'sys'
  });
}

/**
 * 分发非连接控制类实时帧（不含 occupy_user 的断连侧效应）。
 * @returns true=已识别并处理；false=未知 type（由调用方决定）
 */
export function dispatchRealtimePayload(data: any, opts: { currentUserId: string; isAppUnmounted?: boolean }): boolean {
  if (opts.isAppUnmounted) return true;
  if (isHeartbeatMessage(data)) return true;
  if (!data || !data.type) return true;

  // 去重仅针对聊天消息；撤回/已读/状态等控制帧常复用 msgId，不能挡掉
  const frameType = String(data.type);
  if ((frameType === 'friend' || frameType === 'group') && !canAcceptMessage(data)) {
    return true;
  }

  const systemDesignStore = useSystemDesignStore();

  switch (data.type) {
    case 'friend':
      ingestRealtimeChatMessage(data as ImRealtimePayload, 'friend', opts.currentUserId);
      return true;
    case 'group':
      ingestRealtimeChatMessage(data as ImRealtimePayload, 'group', opts.currentUserId);
      return true;
    case 'user_login': {
      const targetUserId = String(data.userId || data.userid || '');
      const isOnline = data.content === 'online';
      const status = isOnline ? 'online' : 'offline';
      if (isOnline) {
        if (!systemDesignStore.onlineUserList.includes(targetUserId)) {
          systemDesignStore.onlineUserList.push(targetUserId);
        }
      } else {
        const idx = systemDesignStore.onlineUserList.indexOf(targetUserId);
        if (idx > -1) systemDesignStore.onlineUserList.splice(idx, 1);
      }
      systemDesignStore.updateUserOnlineStatus({ userId: targetUserId, status });
      return true;
    }
    case 'msg_state':
      handleReadReceipt(data, opts.currentUserId);
      return true;
    case 'message_withdraw':
      handleWithdrawNotification(data);
      return true;
    case 'message_read':
      handleReadNotification(data);
      return true;
    case 'message_state':
      handleStateChangeNotification(data);
      return true;
    case 'typing':
      handleTypingNotification(data, opts.currentUserId);
      return true;
    case 'user_status': {
      const targetUserId = String(data.userId || data.userid || '');
      const status = String(data.status || data.content || 'online').toLowerCase();
      if (targetUserId) {
        systemDesignStore.updateUserOnlineStatus({
          userId: targetUserId,
          status: status === 'offline' ? 'offline' : 'online'
        });
        systemDesignStore.updateUserPresenceStatus({ userId: targetUserId, status });
      }
      return true;
    }
    case 'device_kick': {
      handleDeviceKick(data, opts.currentUserId);
      return true;
    }
    case 'sys_message':
      handleSystemMessage(data);
      return true;
    case 'occupy_user':
      return false;
    default:
      return true;
  }
}

/** 被踢出：本端 deviceId 匹配则断开 */
export function handleDeviceKick(data: any, currentUserId: string) {
  const targetUserId = String(data?.userId || '').trim();
  const deviceId = String(data?.deviceId || '').trim();
  if (!deviceId) return;
  if (targetUserId && currentUserId && targetUserId !== String(currentUserId)) return;

  let localDeviceId = '';
  try {
    // 20261016-修复：原先这里读 localStorage，但写入方 utils/websocket.ts 的
    // getOrCreateImTabInstanceId() 写的是 sessionStorage（每个标签页一个 id）。
    // 两边存储介质不一致 → localDeviceId 恒为 '' → 下面的匹配恒为假 →
    // device_kick（同账号互踢）这条逻辑从来没有真正生效过，且完全静默。
    // 统一按写入方的口径读 sessionStorage。
    localDeviceId = sessionStorage.getItem(IM_TAB_INSTANCE_STORAGE_KEY) || '';
  } catch {
    /* ignore */
  }

  if (localDeviceId && localDeviceId === deviceId) {
    ingestLog('[IM Ingest] 本端被踢出，断开连接:', deviceId);
    import('@/views/_business/im/im/composables/useImWebSocket')
      .then(mod => {
        mod.disconnect?.();
      })
      .catch(() => {
        /* ignore */
      });
  }
}
