import { ref, watch } from 'vue';
import { useEventSource } from '@vueuse/core';
// 20261017-chenweihua：站内信标已读原为裸 fetch（无 Authorization/clientid，后端鉴权必 401），
// 改用与通知中心同一封装 API，走统一请求层自动携带凭据。
import { markMessageAsRead } from '@/service/api/notification';
import useNoticeStore from '@/store/modules/notice';
import { issueConnectionTicket } from '@/utils/auth/tokenStore';
import { getLocale } from '@/utils/format';
// 20261019-安全加固（SEC-15-07）：通知 contentUrl 统一走项目既有的安全 URL 收口。
import { safeOpenUrl } from '@/utils/safeUrl';
import { $t } from '@/locales';

/** 重连次数上限与间隔，与改造前 autoReconnect 的配置保持一致 */
const SSE_MAX_RETRY = 5;
const SSE_RETRY_DELAY = 5000;

/**
 * 初始化 SSE（Server-Sent Events）
 *
 * 消息格式：
 * - JSON: {"type":"1","message":{...}}  → 站内信通知（解析后走通知中心逻辑）
 * - 纯文本: 直接显示为通知内容
 *
 * @param url - SSE 地址
 */
export const initSSE = async (url: string) => {
  if (import.meta.env.VITE_APP_SSE === 'N') {
    return;
  }
  // 握手 URL 上放短时效票据而不是 access token：连接地址会进浏览历史与访问日志，
  // 放长期凭据等于公开会话。服务端凭票解析登录用户。
  // 代价是票据会过期，重连必须重新换一张 —— 所以地址做成 ref，换票后赋值即可触发重连，
  // 不能用 vueuse 自带的 autoReconnect（它只会拿旧地址重试，票据过期后必然一直失败）。
  const sseUrl = ref<string>();
  const { data, error, close } = useEventSource(sseUrl, [], { autoReconnect: false });

  let retries = 0;

  const buildUrl = async () => {
    const ticket = await issueConnectionTicket();
    if (!ticket) {
      return null;
    }
    return `${url}?ticket=${encodeURIComponent(ticket)}&clientid=${import.meta.env.VITE_APP_CLIENT_ID}`;
  };

  const firstUrl = await buildUrl();
  if (!firstUrl) {
    return;
  }
  sseUrl.value = firstUrl;

  watch(error, async () => {
    if (!error.value || error.value?.isTrusted) {
      return;
    }
    console.error('SSE connection error:\n', error.value);
    error.value = null;
    // 原生 EventSource 会自己一直重连同一个地址，票据过期后那是白费力气，先彻底关掉
    close();
    if (retries >= SSE_MAX_RETRY) {
      console.warn('SSE 连接失败，已重试 5 次。');
      return;
    }
    retries += 1;
    await new Promise(resolve => {
      setTimeout(resolve, SSE_RETRY_DELAY);
    });
    const nextUrl = await buildUrl();
    if (!nextUrl) {
      return;
    }
    sseUrl.value = nextUrl;
  });

  watch(data, () => {
    if (!data.value) return;
    // 收到消息说明连接是通的，重连计数归零，别把偶发抖动累计成永久放弃
    retries = 0;

    // 尝试解析 JSON（后端推送的站内信通知格式）
    let parsed: any = null;
    try {
      parsed = JSON.parse(data.value);
    } catch {
      // 非 JSON，按纯文本处理
    }

    // 站内信通知（type="1"）
    if (parsed && parsed.type === '1' && parsed.message) {
      const notice = parsed.message;
      const content = notice.content || '您有一条新通知';
      const title = notice.moduleName || notice.functionName || '站内通知';

      useNoticeStore().addNotice({
        id: notice.id,
        title,
        message: content,
        read: false,
        time: new Date().toLocaleString(getLocale())
      });
      useNoticeStore().incrementUnread();

      // 点击标记已读 + 跳转
      window.$notification?.create({
        title,
        content,
        type: 'info',
        duration: 5000,
        onClick: () => {
          // 20261017-chenweihua：原裸 fetch 不带鉴权头必 401；改用封装 API，
          // silent=true 静默失败（后台标已读不打扰用户）
          if (notice.id) {
            markMessageAsRead(Number(notice.id), true).catch(() => {});
          }
          // 20261019-安全加固（SEC-15-07）：改走 safeOpenUrl。
          // 原先是 window.open(notice.contentUrl, '_blank')，contentUrl 由服务端下发、
          // 无协议白名单；javascript:/data: 载荷会在受害者浏览器以 OA 域执行。
          // 与 websocket.ts、message-button.vue 收口到同一处（@/utils/safeUrl）。
          if (notice.contentUrl && !safeOpenUrl(notice.contentUrl, '_blank')) {
            console.warn('[sse notice] contentUrl 被安全协议白名单拦截:', notice.contentUrl);
          }
        }
      });
      data.value = null;
      return;
    }

    // 纯文本消息（兼容旧格式）
    useNoticeStore().addNotice({
      message: data.value,
      read: false,
      time: new Date().toLocaleString(getLocale())
    });
    let content = data.value;
    const noticeType = content.match(/\[dict\.(.*?)\]/)?.[1];
    if (noticeType) {
      content = content.replace(`dict.${noticeType}`, $t(`dict.${noticeType}` as App.I18n.I18nKey));
    }
    window.$notification?.create({
      title: '消息',
      content,
      type: 'success',
      duration: 3000
    });
    data.value = null;
  });
};
