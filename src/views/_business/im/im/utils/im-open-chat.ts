/**
 * 打开 IM 会话页（铃铛 / 弹窗 / 桌面通知 / 扫码深链共用）
 */
import { router } from '@/router';
import { parseImDeepLink } from '@/views/_business/im/im/utils/im-deeplink';

export function openImChatPage(sessionIdOrLink: string, chatType: string = 'friend') {
  const raw = String(sessionIdOrLink || '').trim();
  if (!raw) {
    router.push('/wecom').catch(() => {});
    return;
  }

  let sid = raw;
  let type = chatType === 'group' ? 'group' : 'friend';
  const parsed = parseImDeepLink(raw);
  if (parsed?.sessionId) {
    sid = parsed.sessionId;
    type = parsed.chatType;
  }

  router
    .push({
      path: '/wecom',
      query: { sessionId: sid, type }
    })
    .catch(() => {
      window.location.assign(
        `/wecom?sessionId=${encodeURIComponent(sid)}&type=${type === 'group' ? 'group' : 'friend'}`
      );
    });
}
