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
import { notifyIncomingMessage } from '@/views/_business/im/im/utils/im-browser-notification';
import { showImMessagePopup } from '@/views/_business/im/im/utils/im-notification-popup';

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
      if (isGroup) {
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
    // getOrCreateImTabInstanceId() 写的是 **sessionStorage**（每个标签页一个 id）。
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
