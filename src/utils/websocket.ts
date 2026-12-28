import { type UseWebSocketOptions, useWebSocket } from '@vueuse/core';
import { router } from '@/router';
// 20261017-chenweihua：通知点击后的「标已读」原来是裸 fetch（无 /dev-api 前缀、无鉴权头），
// 必然 404/401。改走统一请求层：request 客户端 + 通知中心已有的 markMessageAsRead API。
import { markMessageAsRead } from '@/service/api/notification';
import { request } from '@/service/request';
import useNoticeStore from '@/store/modules/notice';
import { issueConnectionTicket } from '@/utils/auth/tokenStore';
import { getLocale } from '@/utils/format';
import { genUUID } from '@/utils/uuid';
// 20261019-安全加固（SEC-15-07）：通知 contentUrl / targetUrl 统一走项目既有的
// 安全 URL 收口，避免 javascript:/data: 载荷在 OA 域执行。
import { resolveSafeUrl, safeOpenUrl } from '@/utils/safeUrl';

const IM_SOCKET_DEBUG = import.meta.env.DEV && localStorage.getItem('imSocketDebug') === '1';

/**
 * naive-ui 当前版本 NotificationOptions 类型未声明 onClick（运行时仍可能透传/忽略），
 * 历史代码在 create 选项中传入 onClick；用 create 形参类型做断言以保留原对象，
 * 不删除回调、不改变运行时传入内容。
 */
type NotificationCreateOptions = Parameters<NonNullable<typeof window.$notification>['create']>[0];

function socketLog(...args: any[]) {}

function socketWarn(...args: any[]) {
  if (IM_SOCKET_DEBUG) console.warn(...args);
}

/**
 * 初始化 WebSocket
 *
 * @param url - WebSocket 地址
 */
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let manualClose = false;
let reconnectAttempts = 0;
let activeSocket: ReturnType<typeof useWebSocket> | null = null;
let activeUrl = '';

/** sessionStorage key: one per browser tab; pairs with backend userId + instanceId */
export const IM_TAB_INSTANCE_STORAGE_KEY = 'im_client_instance_id';

/**
 * Returns stable tab-scoped instance id for WebSocket query parameter instanceId.
 */
export function getOrCreateImTabInstanceId(): string {
  const key = IM_TAB_INSTANCE_STORAGE_KEY;
  try {
    let id = sessionStorage.getItem(key);
    if (!id || id.length < 8) {
      id = genUUID();
      sessionStorage.setItem(key, id);
    }
    return id;
  } catch {
    return genUUID();
  }
}

/** 清理重连定时器，避免页面多次初始化后重复建立连接。 */
function clearReconnectTimer() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
}

/**
 * 计算重连延迟。
 * 20250515-陈伟华-优化：增加抖动 + 最大延迟上限 + 快速失败检测
 * 使用指数退避 + 上限，避免服务端重启或网络抖动时大量并发重连压垮服务。
 */
function getReconnectDelay() {
  // 快速失败检测：前 3 次快速重连（1s, 2s, 4s）
  if (reconnectAttempts <= 3) {
    return 1000 * 2 ** (reconnectAttempts - 1) + Math.floor(Math.random() * 500);
  }
  // 后续指数退避，最大 30 秒
  const baseDelay = Math.min(30000, 1000 * 2 ** Math.min(reconnectAttempts - 3, 5));
  // 增加随机抖动（±20%），避免多客户端同时重连
  const jitter = baseDelay * 0.2 * (Math.random() - 0.5);
  return Math.floor(baseDelay + jitter);
}

/**
 * 拼接 WebSocket 地址
 *
 * URL 上带的是短时效票据而不是 access token：连接地址会写进浏览器日志、
 * 代理访问日志和 Referer，放长期凭据等于公开会话。票据由 issueConnectionTicket
 * 换发，服务端凭票解析登录用户；每次重连都重新换一张，避免旧票据残留。
 */
async function buildSocketUrl(url: string) {
  const ticket = await issueConnectionTicket('websocket');
  if (!ticket) return '';
  const separator = url.includes('?') ? '&' : '?';
  const instanceId = getOrCreateImTabInstanceId();
  return `${url}${separator}ticket=${encodeURIComponent(ticket)}&clientid=${import.meta.env.VITE_APP_CLIENT_ID}&instanceId=${encodeURIComponent(instanceId)}`;
}

export const initWebSocket = (url: string) => {
  if (import.meta.env.VITE_APP_WEBSOCKET === 'N') {
    return;
  }

  clearReconnectTimer();
  manualClose = false;

  const connect = async () => {
    const socketUrl = await buildSocketUrl(url);
    if (!socketUrl) {
      console.warn('WebSocket 未获取到连接票据，等待登录态恢复后重连');
      scheduleReconnect(connect);
      return;
    }

    // 同一端点已存在连接时不再重复创建，避免后建连接把前一条连接挤掉后触发反复重连。
    if (activeSocket && activeUrl === socketUrl && activeSocket.status.value === 'OPEN') {
      return;
    }
    activeSocket?.close();
    activeUrl = socketUrl;

    const socket = useWebSocket(socketUrl, {
      immediate: true,
      autoReconnect: false,
      heartbeat: {
        message: JSON.stringify({ type: 'ping' }),
        // 20250515-陈伟华-优化：心跳间隔改为 30 秒（与后端主动 Ping 配合）
        // 注意：@vueuse/core 15 的 heartbeat 类型已移除 interval（运行时改由 scheduler
        // 驱动，默认 1s）。此处保留原字段并做精确断言，避免类型修复改变当前实际运行行为；
        // 若要恢复 30s 间隔，应改用 scheduler: (cb) => useIntervalFn(cb, 30000)。
        interval: 30000,
        // 20250515-陈伟华-优化：心跳超时改为 10 秒（更宽容，减少误判）
        pongTimeout: 10000
      } as NonNullable<UseWebSocketOptions['heartbeat']>,
      onConnected() {
        reconnectAttempts = 0;
        clearReconnectTimer();
        socketLog('WebSocket 已经连接');
      },
      onDisconnected() {
        socketWarn('WebSocket 已经断开连接');
        if (!manualClose) {
          scheduleReconnect(connect);
        }
      },
      onError(_, event) {
        socketWarn('WebSocket 连接异常，准备自动重连', event);
        if (!manualClose) {
          socket.close();
          scheduleReconnect(connect);
        }
      },
      onMessage: (_, e) => {
        if (typeof e.data === 'string' && e.data.includes('ping')) {
          return;
        }

        // 20260804-重构：解析后端主动推送的 JSON 消息，按 type 走不同分支。
        // 后端 eventType 与 payload.type 对照（统一权威定义见后端 NotifyEventType 枚举）：
        // - workflow_todo / WORKFLOW_TODO   ：流程待办（主办人/经办人/转交/加签）
        // - CARBON_COPY                     ：抄送（被抄送人）
        // - TRANSFER / ADD_SIGN / URGE      ：转交/加签/催办
        // payload 字段：notifyId, instId, title, content, processName, stepName, targetUrl, level
        // level 字段（20260804-新增）：info / success / warning / urgent
        //   - 取代之前的硬编码 type → 颜色的映射
        // 通用行为：1) n-notification 弹窗  2) 点击跳转到 targetUrl  3) 标记已读
        let parsed: any = null;
        try {
          parsed = JSON.parse(e.data);
        } catch {
          // 老的非 JSON 字符串消息，按原始逻辑处理
        }

        // 抄送 / 待办 / 转交 / 加签 统一定义为"业务通知"，走同一份处理逻辑（标题文案由后端统一好）。
        const WORKFLOW_NOTICE_TYPES = new Set([
          'workflow_todo', // 兼容后端旧的硬编码 type（仍是 WORKFLOW_TODO 来的）
          'WORKFLOW_TODO',
          'CARBON_COPY',
          'TRANSFER',
          'ADD_SIGN',
          'URGE',
          'STATUS_CHANGE',
          'SUBSCRIPTION'
        ]);

        if (parsed && typeof parsed.type === 'string' && WORKFLOW_NOTICE_TYPES.has(parsed.type)) {
          // 20260804-解析内容：后端有时把 payload.content 当成原始 JSON 字符串塞过来，
          // 弹窗体里直接渲染这种 raw JSON 不可读。这里做一层兜底：
          // 1) 如果 content 看起来像 JSON（以 { 或 [ 开头且能 parse），尝试取里面的 .message/.content/.text
          // 2) 如果最终内容还是 JSON 字符串（说明拿不到可读字段），降级显示"您有一条新的工作流通知"
          // 3) 否则原样返回
          const humanizeContent = (raw: any): string => {
            const fallback = '您有一条新的工作流通知，请点击查看';
            if (raw === null || raw === undefined) return fallback;
            if (typeof raw !== 'string') return String(raw);
            const text = raw.trim();
            if (!text) return fallback;
            const firstChar = text[0];
            const looksLikeJson =
              (firstChar === '{' || firstChar === '[') && (text.endsWith('}') || text.endsWith(']'));
            if (looksLikeJson) {
              try {
                const inner = JSON.parse(text);
                if (inner && typeof inner === 'object') {
                  const candidate = inner.message ?? inner.content ?? inner.text ?? inner.title ?? inner.msg;
                  if (typeof candidate === 'string' && candidate.trim() && !candidate.trim().startsWith('{')) {
                    return candidate;
                  }
                  if (
                    inner.type &&
                    (inner.content || inner.message) &&
                    typeof (inner.content || inner.message) === 'string'
                  ) {
                    // user_login / user_logout 等状态消息的友好提示
                    const stateText = (inner.content || inner.message) as string;
                    if (inner.type === 'user_login') return `用户 ${inner.userid ?? ''} 上线`;
                    if (inner.type === 'user_logout') return `用户 ${inner.userid ?? ''} 离线`;
                    if (stateText) return stateText;
                  }
                }
                return fallback;
              } catch {
                return text;
              }
            }
            return text;
          };
          const humanContent = humanizeContent(parsed.content);

          // 20260804-按 level 字段映射 naive-ui 弹窗颜色；找不到时按 type 兜底
          const LEVEL_MAP: Record<string, string> = {
            info: 'info',
            success: 'success',
            warning: 'warning',
            urgent: 'error' // naive-ui 用 'error' 表示红色（紧急/催办）
          };
          const TYPE_DEFAULT: Record<string, string> = {
            workflow_todo: 'success',
            WORKFLOW_TODO: 'success',
            CARBON_COPY: 'info',
            TRANSFER: 'warning',
            ADD_SIGN: 'warning',
            URGE: 'error',
            STATUS_CHANGE: 'info',
            SUBSCRIPTION: 'info'
          };
          const level =
            parsed.level && LEVEL_MAP[parsed.level] ? LEVEL_MAP[parsed.level] : TYPE_DEFAULT[parsed.type] || 'success';
          const fallbackTitle =
            parsed.type === 'CARBON_COPY'
              ? '流程抄送通知'
              : parsed.type === 'URGE'
                ? '催办提醒'
                : parsed.type === 'TRANSFER'
                  ? '任务被转交给您'
                  : parsed.type === 'ADD_SIGN'
                    ? '加签通知'
                    : parsed.type === 'STATUS_CHANGE'
                      ? '流程状态变更'
                      : parsed.type === 'SUBSCRIPTION'
                        ? '订阅通知'
                        : '您有一条待办';
          const title = parsed.title || fallbackTitle;

          useNoticeStore().addNotice({
            // 20261121-chenweihua：与 fe_oa_notice 落库行同口径（标题整句 + contentUrl）：
            // ① 铃铛实时条目可点击跳转（原来无 contentUrl 点了没反应）；
            // ② 去重键 messageKey(contentUrl|content) 与 DB 行一致，loadNotices 合并/计数不会错配。
            message: parsed.title || humanContent,
            contentUrl: parsed.targetUrl || '',
            kind: 'oa',
            read: false,
            time: new Date().toLocaleString(getLocale())
          });

          // 标已读的统一入口
          // 20261017-chenweihua：修复原裸 fetch 的两个必坏点——
          // ① URL 缺 /dev-api 前缀：dev 环境 vite 只代理 /dev-api（及 design-proxy 名单路径），
          //    /fe/... 不在名单，请求直接打到 dev server 拿回 404 HTML，永远标不上已读；
          // ② 无 Authorization / clientid 头：即使 URL 正确，后端 sa-token 校验也会直接 401。
          // 改走统一 request 客户端，由拦截器负责令牌保障（冷启动等待换发、401 静默刷新重发）；
          // skipGlobalError 静默失败（后台标已读不该弹全局错误），平铺请求本身失败不抛异常，
          // 末尾 .catch 仅兜底网络层意外，避免未处理的 Promise 拒绝。
          const markRead = () => {
            if (parsed.notifyId) {
              request({ url: `/fe/message/read/${parsed.notifyId}`, method: 'put', skipGlobalError: true }).catch(
                () => {}
              );
            }
          };
          // 跳详情页（使用 vue-router，避免整页刷新；targetUrl 已带 /workflow/workflow/mine/detail/{instId}）
          const jumpToTarget = () => {
            if (parsed.targetUrl) {
              const target = String(parsed.targetUrl);
              // 20261019-安全加固（SEC-15-07）：三个 location.href 兜底分支原先都直接赋值。
              // targetUrl 由服务端下发，未经协议白名单；虽属低频路径，但同源同风险。
              // 统一过一遍 resolveSafeUrl：站内相对路径照常可用，被拦下时不再裸跳。
              const safeTarget = resolveSafeUrl(target);
              if (!safeTarget) {
                console.warn('[workflow notice] targetUrl 被安全协议白名单拦截:', target);
                return;
              }
              try {
                if (router && typeof router.push === 'function') {
                  const path = safeTarget.startsWith('/') ? safeTarget : `/${safeTarget}`;
                  router.push(path).catch(err => {
                    console.warn('[workflow notice] router.push failed, fallback to location.href:', err);
                    window.location.href = safeTarget;
                  });
                } else {
                  window.location.href = safeTarget;
                }
              } catch (err) {
                console.warn('[workflow notice] jump error:', err);
                window.location.href = safeTarget;
              }
            }
          };

          window.$notification?.create({
            title,
            content: humanContent,
            type: level as any,
            duration: parsed.type === 'URGE' ? 8000 : 5000, // 催办弹久一点
            onClick: () => {
              markRead();
              jumpToTarget();
            },
            onPositiveClick: () => {
              markRead();
              jumpToTarget();
            },
            onClose: () => {
              markRead();
            }
          } as NotificationCreateOptions);
          return;
        }

        // 站内信通知（后端 FlowEngineNoticeUtils 推送，type="1"）
        // 消息格式: {type:"1", message:{id, content, moduleCode, functionName, contentUrl, userName, ...}}
        if (parsed && parsed.type === '1' && parsed.message) {
          const notice = parsed.message;
          const content = notice.content || '您有一条新通知';
          const title = notice.moduleName || notice.functionName || '站内通知';

          // 写入通知 Store（内存列表 + 未读计数 +1）
          // 20261109-chenweihua：改用 pushMessage —— 同一条消息在站内信与 IM 两个通道各推一次时，
          // 未读角标只 +1（pushMessage 内部按「跳转地址+正文」去重）。
          // 20261211：接住返回值。后端对同一条通知 WS 与 SSE 各推一次，
          // 只有首次收到的那次才弹窗，否则一条通知弹两遍、列表里也两条。
          const isNewNotice = useNoticeStore().pushMessage({
            id: notice.id,
            title,
            message: content,
            contentUrl: notice.contentUrl,
            read: false,
            time: new Date().toLocaleString(getLocale()),
            kind: 'oa'
          });

          // 标已读：点击后调后端 readNotice 接口
          // 20261017-chenweihua：原裸 fetch 不带 Authorization/clientid，后端鉴权必 401。
          // 改用与通知中心同一封装 API markMessageAsRead（silent=true 静默失败，不打扰用户）。
          const markNoticeRead = () => {
            if (notice.id) {
              markMessageAsRead(Number(notice.id), true).catch(() => {});
            }
          };
          // 跳转详情
          // 20261019-安全加固（SEC-15-07）：改走 safeOpenUrl。
          // 原先是 window.open(notice.contentUrl, '_blank')，contentUrl 由服务端
          // FlowEngineSysNotice.contentUrl 原样下发，无协议白名单。
          // 一旦有人接上通知推送、且 contentUrl 来自表单/会议等用户可填字段，
          // 攻击者填 `javascript:...` 就能在受害者浏览器以 OA 域执行（等同存储型 XSS，可读 token）。
          // 同一个字段在 message-button.vue 里本来就走了 safeOpenUrl —— 这里只是漏接。
          // 正常 http/https 链接行为不变；javascript:/data: 等会被拦下并返回 false。
          const openNoticeUrl = () => {
            if (notice.contentUrl && !safeOpenUrl(notice.contentUrl, '_blank')) {
              console.warn('[notice] contentUrl 被安全协议白名单拦截:', notice.contentUrl);
            }
          };

          if (isNewNotice) {
            window.$notification?.create({
              title,
              content,
              type: 'info',
              duration: 5000,
              onClick: () => {
                markNoticeRead();
                openNoticeUrl();
              }
            } as NotificationCreateOptions);
          }
          return;
        }

        // 兜底：老逻辑（IM user_login 等非工作流通知）
        // 20260804-修复：之前直接把 e.data 原始 JSON 字符串弹成通知，体里就是 '{"type":"user_login"...}'，
        // 看起来像 bug 也不友好。这里先解析 JSON，并按 type 给出友好文案；
        // user_login / user_logout / ping 等 IM 状态消息不弹通知（属于 IM 内部同步信号）。
        const parsedFallback = (() => {
          if (typeof e.data !== 'string') return null;
          try {
            return JSON.parse(e.data);
          } catch {
            return null;
          }
        })();
        const fallbackType = parsedFallback?.type;
        const SILENT_TYPES = new Set(['user_login', 'user_logout', 'ping', 'pong', 'heartbeat', 'online', 'offline']);
        if (fallbackType && SILENT_TYPES.has(fallbackType)) {
          // IM 状态消息：写一条普通日志，不弹通知也不写通知中心
          return;
        }
        const fallbackText =
          parsedFallback?.content ||
          parsedFallback?.message ||
          parsedFallback?.msg ||
          (typeof e.data === 'string' && e.data.length <= 200 ? e.data : '您有一条新消息');
        // 20261228-chenweihua：登录欢迎语（固定后缀 "Hello, Welcome to FlowEngine"）不是站内信，
        // WS 兜底分支此前未过滤，收到就会追加通知并反复弹窗，这里与 SSE 通道保持一致直接丢弃。
        if (typeof fallbackText === 'string' && fallbackText.endsWith('Hello, Welcome to FlowEngine')) {
          return;
        }
        useNoticeStore().addNotice({
          message: fallbackText,
          read: false,
          time: new Date().toLocaleString(getLocale())
        });

        window.$notification?.create({
          title: '消息',
          content: fallbackText,
          type: 'success',
          duration: 3000
        });
      }
    });
    activeSocket = socket;
  };

  connect();
};

/** 统一调度重连，保证同一时刻最多只有一个重连任务。 */
function scheduleReconnect(connect: () => void) {
  if (reconnectTimer || manualClose) return;
  reconnectAttempts += 1;
  const delay = getReconnectDelay();
  socketWarn(`WebSocket 将在 ${delay}ms 后第 ${reconnectAttempts} 次重连`);
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    connect();
  }, delay);
}
