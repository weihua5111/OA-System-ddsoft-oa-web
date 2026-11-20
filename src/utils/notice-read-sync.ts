/**
 * 20261121-chenweihua：OA 通知「已读」跨标签页实时同步。
 *
 * 背景：通知中心页（/notification/notification）的 tab 角标是页内局部状态，
 * 而「铃铛-查看全部」「点消息详情」「IM 助手会话」都在新浏览器标签页打开，
 * 任意入口读掉消息后，其他已打开的通知页角标必须实时递减。
 *
 * 方案（极简、零轮询）：
 * - 已读 API 成功后调用 emitNoticeRead() 广播一个「有消息被读了」信号；
 * - 通知页通过 onNoticeRead() 订阅，收到信号后从后端刷新未读计数
 *   （后端已提交为准，不做本地猜测递减，天然零漂移）。
 *
 * 通道：
 * - BroadcastChannel：跨标签页送达（不会回声给发送者所在标签页）；
 * - window CustomEvent：恰好补上「本标签页」这一份（如铃铛与通知页同页时）。
 * 两者合起来 = 每个标签页恰好收到一次，无重复刷新。
 */

/** 广播通道名（跨标签页）与本页事件名共用，语义一致 */
const NOTICE_READ_EVENT = 'oa-notice-read';

/** 惰性单例通道：仅在支持 BroadcastChannel 的环境创建一次 */
let channel: BroadcastChannel | null = null;

function getChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === 'undefined') return null;
  if (!channel) channel = new BroadcastChannel(NOTICE_READ_EVENT);
  return channel;
}

/**
 * 广播「有 OA 通知被标记已读」。
 * 必须在已读 API 成功之后调用（保证订阅方刷新时后端已是最新状态）。
 */
export function emitNoticeRead() {
  // 跨标签页（BC 不回声本标签页）
  getChannel()?.postMessage(NOTICE_READ_EVENT);
  // 本标签页（与 BC 互补，恰好一次）
  window.dispatchEvent(new CustomEvent(NOTICE_READ_EVENT));
}

/**
 * 订阅「有 OA 通知被标记已读」（本标签页 + 其他标签页）。
 * @returns 解绑函数（组件 onUnmounted 时调用，防泄漏）
 */
export function onNoticeRead(callback: () => void): () => void {
  const bc = getChannel();
  const onMessage = () => callback();
  bc?.addEventListener('message', onMessage);
  window.addEventListener(NOTICE_READ_EVENT, onMessage);
  return () => {
    bc?.removeEventListener('message', onMessage);
    window.removeEventListener(NOTICE_READ_EVENT, onMessage);
  };
}
