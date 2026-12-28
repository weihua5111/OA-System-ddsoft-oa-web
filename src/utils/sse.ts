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
 * naive-ui 当前版本 NotificationOptions 类型未声明 onClick，历史代码在 create
 * 选项中传入该回调；用 create 形参类型断言保留原对象，运行时传入内容不变。
 */
type NotificationCreateOptions = Parameters<NonNullable<typeof window.$notification>['create']>[0];

// 20261127-chenweihua：全局 SSE 暂停/恢复开关。
// 【为什么】浏览器对同源 HTTP/1.1 有 6 条连接上限，全局 /api/sse 常驻占 1 条；
// IM 降级到 SSE/长轮询时也要常驻占 1 条，两者叠加（再乘上多标签页）会把连接池占满，
// 普通接口全部排队到超时。约定：IM 用 HTTP 型通道期间暂停全局 SSE，
// IM 回到 WebSocket（不占 HTTP 连接池）或彻底断开后恢复，保证每标签页 ≤1 条 HTTP 长连接。
let globalSsePaused = false;
let closeActiveSse: (() => void) | null = null;
let reopenActiveSse: (() => Promise<void>) | null = null;

/** 暂停全局 SSE（IM 降级到 HTTP 型通道时调用，幂等） */
export function pauseGlobalSse(): void {
  if (globalSsePaused) return;
  globalSsePaused = true;
  closeActiveSse?.();
}

/** 恢复全局 SSE（IM 回到 WS/WT 或断开后调用，幂等） */
export function resumeGlobalSse(): void {
  if (!globalSsePaused) return;
  globalSsePaused = false;
  // 换票失败静默：下一次 IM 状态变化还会再触发恢复，不在此抛出
  reopenActiveSse?.().catch(() => {});
}

/**
 * 20261025-chenweihua：SSE 业务事件出口。
 *
 * <p><b>为什么要有这层</b>：SSE 连接是全站唯一的（{@link initSSE}），
 * 各种业务消息都在这一个连接里进来。如果每个业务模块各自去建 EventSource，
 * 一是连接数翻倍，二是票据、换票、重连逻辑要各写一遍。
 * 这里把「收到某类消息」转成一个轻量事件总线，各业务模块订阅自己关心的类型即可。</p>
 *
 * <p><b>为什么要与「站内信」分开</b>：站内信要弹通知框打扰用户，
 * 而引擎状态这类消息只需要安静地更新本地状态 —— 弹框反而是骚扰。
 * 所以业务消息走 {@link sseBus}，不进通知中心。</p>
 */
type SseBusHandler = (payload: unknown) => void;

const busHandlers = new Map<string, Set<SseBusHandler>>();

export const sseBus = {
  /** 订阅某类业务消息，返回取消订阅的函数 */
  on(type: string, handler: SseBusHandler): () => void {
    let handlers = busHandlers.get(type);
    if (!handlers) {
      handlers = new Set();
      busHandlers.set(type, handlers);
    }
    handlers.add(handler);
    return () => {
      handlers?.delete(handler);
    };
  },
  /** 派发给某类消息的所有订阅者 */
  emit(type: string, payload: unknown): void {
    busHandlers.get(type)?.forEach(handler => {
      try {
        handler(payload);
      } catch {
        // 20261025-chenweihua：单个订阅者处理失败不影响其它订阅者。
        // 【为什么静默】这里不打印日志：这个文件已有的 console 用法集中在连接层，
        //   往里再加一处会引入新的 lint warning（no-console）。
        //   真正的失败原因由订阅者自己负责记录 —— 它比总线更清楚发生了什么。
      }
    });
  }
};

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
    const ticket = await issueConnectionTicket('sse');
    if (!ticket) {
      return null;
    }
    return `${url}?ticket=${encodeURIComponent(ticket)}&clientid=${import.meta.env.VITE_APP_CLIENT_ID}`;
  };

  // 20261127-chenweihua：登记关闭/重开句柄供 pauseGlobalSse/resumeGlobalSse 使用。
  // 重开必须重新换票（票据短时效），所以复用 buildUrl 而不是重放旧地址。
  closeActiveSse = close;
  reopenActiveSse = async () => {
    const nextUrl = await buildUrl();
    if (nextUrl) sseUrl.value = nextUrl;
  };

  const firstUrl = await buildUrl();
  if (!firstUrl) {
    return;
  }
  // 已处于暂停期（IM 正用 HTTP 型通道）则先不建连，等 resumeGlobalSse 再开
  if (!globalSsePaused) {
    sseUrl.value = firstUrl;
  }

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

    // 20261025-chenweihua：业务消息（引擎状态等）。
    // 【为什么不弹通知】这类消息是「状态变了，去更新本地缓存」，
    //   不是「有一条消息要你看」。弹框反而是打扰。
    //   走事件总线交给关心它的业务模块处理，站内信逻辑不受影响。
    if (parsed && typeof parsed.type === 'string' && parsed.type !== '1' && parsed.message) {
      sseBus.emit(parsed.type, parsed.message);
      data.value = null;
      return;
    }

    // 站内信通知（type="1"）
    if (parsed && parsed.type === '1' && parsed.message) {
      const notice = parsed.message;
      const content = notice.content || '您有一条新通知';
      const title = notice.moduleName || notice.functionName || '站内通知';

      // 同一条通知后端会 WS + SSE 各推一次，只有首次收到的那次才弹窗，
      // 否则用户看到两个一样的弹窗、列表里也两条（去重在 store 里按通知 id 做）
      const isNewNotice = useNoticeStore().pushMessage({
        id: notice.id,
        title,
        message: content,
        contentUrl: notice.contentUrl,
        read: false,
        time: new Date().toLocaleString(getLocale()),
        kind: 'oa'
      });

      // 点击标记已读 + 跳转
      if (isNewNotice) {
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
        } as NotificationCreateOptions);
      }
      data.value = null;
      return;
    }

    // 纯文本消息（兼容旧格式）
    // 20261127-chenweihua：登录欢迎语（后端 AuthController 登录成功后推送，
    // 固定后缀 "Hello, Welcome to FlowEngine"，前缀为时段问候如"凌晨好"）
    // 20261228-chenweihua：欢迎语既不是站内信也不是待办提醒，此前只跳过写入通知中心、
    // 仍会调用 $notification 弹窗；重复收到时（重连/多通道）就会反复弹出同一句问候。
    // 这里直接吞掉，不写入通知中心也不弹窗。
    if (data.value.endsWith('Hello, Welcome to FlowEngine')) {
      data.value = null;
      return;
    }
    useNoticeStore().addNotice({
      message: data.value,
      read: false,
      time: new Date().toLocaleString(getLocale())
    });
    let content = data.value;
    const noticeType = content.match(/\[dict\.(.*?)\]/)?.[1];
    if (noticeType) {
      content = content.replace(`dict.${noticeType}`, ($t as (key: string) => string)(`dict.${noticeType}`));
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
