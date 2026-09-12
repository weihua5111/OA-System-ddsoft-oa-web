/**
 * IM 实时消息入站处理（从 useImWebSocket 抽出）
 * 负责：聊天入库/弹窗、已读回执、撤回、状态推进。
 */
import { useSystemDesignStore } from '@/store/modules/systemDesign';
import { useNoticeStore } from '@/store/modules/notice';
import {
  type ImRealtimePayload,
  getImMessagePreview,
  normalizeImMessage
} from '@/views/_business/im/im/utils/message-normalize';
import { canAcceptMessage, markMessageAccepted } from '@/views/_business/im/im/utils/im-message-dedupe';
import { showImMessagePopup } from '@/views/_business/im/im/utils/im-notification-popup';

const IM_INGEST_DEBUG = import.meta.env.DEV && localStorage.getItem('imWsDebug') === '1';

function ingestLog(...args: any[]) {
  if (IM_INGEST_DEBUG) console.log(...args);
}

function ingestWarn(...args: any[]) {
  if (IM_INGEST_DEBUG) console.warn(...args);
}

export function isHeartbeatMessage(data: any): boolean {
  if (!data) return false;
  const str = typeof data === 'string' ? data.trim() : '';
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
    const keys = [s.sessionId, s.msgSessionId, s.id, s.toUserId, s.targetUserId, s.groupId, s.fromid].map(x =>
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
  const readerId = String(data?.fromid || data?.id || '');
  if (!readerId) return;

  const systemDesignStore = useSystemDesignStore();
  const isMineToReader = (m: any) => {
    const toId = String(m.toUserId ?? m.toid ?? '');
    const mine = m.mine === true || String(m.fromId ?? m.fromid ?? '') === currentUserId;
    return mine && toId === readerId;
  };

  let changed = false;
  systemDesignStore.messageList.forEach((s: any) => {
    if (!Array.isArray(s.message)) return;
    s.message = s.message.map((m: any) => {
      if (isMineToReader(m) && m.readState !== 1) {
        changed = true;
        return { ...m, readState: 1, isRead: true };
      }
      return m;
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

/**
 * 分发非连接控制类实时帧（不含 occupy_user 的断连侧效应）。
 * @returns true=已识别并处理；false=未知 type（由调用方决定）
 */
export function dispatchRealtimePayload(data: any, opts: { currentUserId: string; isAppUnmounted?: boolean }): boolean {
  if (opts.isAppUnmounted) return true;
  if (isHeartbeatMessage(data)) return true;
  if (!data || !data.type) return true;
  if (!canAcceptMessage(data)) return true;

  const systemDesignStore = useSystemDesignStore();

  switch (data.type) {
    case 'friend':
      ingestRealtimeChatMessage(data as ImRealtimePayload, 'friend', opts.currentUserId);
      return true;
    case 'group':
      ingestRealtimeChatMessage(data as ImRealtimePayload, 'group', opts.currentUserId);
      return true;
    case 'user_login': {
      const targetUserId = String(data.userid || '');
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
    case 'occupy_user':
      return false;
    default:
      return true;
  }
}
