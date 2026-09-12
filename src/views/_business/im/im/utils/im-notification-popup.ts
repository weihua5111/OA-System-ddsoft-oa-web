/**
 * IM 应用内消息弹窗（与站内信同款右上角通知）。
 * 从 useImWebSocket 抽出，连接层只负责调用。
 */
import { createDiscreteApi } from 'naive-ui';
import { useNoticeStore } from '@/store/modules/notice';
import { openImChatPage } from '@/views/_business/im/im/utils/im-open-chat';

const imPopupBySession = new Map<string, { destroy: () => void }>();

let discreteNotification: ReturnType<typeof createDiscreteApi>['notification'] | null = null;

function getImNotificationApi() {
  if (window.$notification?.create) return window.$notification;
  if (!discreteNotification) {
    discreteNotification = createDiscreteApi(['notification']).notification;
  }
  return discreteNotification;
}

/**
 * IM 应用内通知：标题「消息」+ success；点击进 /wecom 会话。
 */
export function showImMessagePopup(opts: {
  sessionId: string;
  chatType: 'friend' | 'group' | string;
  fromName: string;
  preview: string;
}) {
  const { sessionId, chatType, fromName, preview } = opts;
  const api = getImNotificationApi();
  if (!api?.create) {
    if (import.meta.env.DEV) {
      console.warn('[IM Notify] 无 notification 实例，跳过弹窗');
    }
    return;
  }

  const prev = imPopupBySession.get(sessionId);
  try {
    prev?.destroy?.();
  } catch {
    /* ignore */
  }

  const name = fromName || (chatType === 'group' ? '群聊' : '好友');
  const body = preview || '[新消息]';
  const content = `${name}：${body}`;

  let n: { destroy?: () => void } | null = null;
  const goChat = () => {
    try {
      useNoticeStore().state.notices.forEach(item => {
        if (item.kind === 'im' && String(item.sessionId) === String(sessionId)) {
          item.read = true;
        }
      });
    } catch {
      /* ignore */
    }
    openImChatPage(sessionId, chatType);
    try {
      n?.destroy?.();
    } catch {
      /* ignore */
    }
    imPopupBySession.delete(sessionId);
  };

  n = api.create({
    title: '消息',
    content,
    type: 'success',
    duration: 5000,
    onClick: goChat
  });

  if (n && typeof n.destroy === 'function') {
    imPopupBySession.set(sessionId, n as { destroy: () => void });
  }
}
