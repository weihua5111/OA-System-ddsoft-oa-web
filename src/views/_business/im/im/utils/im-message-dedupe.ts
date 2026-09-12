/**
 * IM 消息去重环（稳定 msgId）。
 * 从 useImWebSocket 抽出，避免连接层与去重状态搅在一起。
 */

import { messageKey } from './im-ids';

const recentMessageIds = new Set<string>();
const recentMessageQueue: string[] = [];
const MAX_RECENT_MESSAGE_IDS = 1000;

export function trackRecentMessageId(id: string) {
  if (!id) return;
  if (recentMessageIds.has(id)) return;
  recentMessageIds.add(id);
  recentMessageQueue.push(id);
  if (recentMessageQueue.length > MAX_RECENT_MESSAGE_IDS) {
    const old = recentMessageQueue.shift();
    if (old) recentMessageIds.delete(old);
  }
}

/** 仅探测是否已见；真正 track 应在入库成功后调用 markMessageAccepted */
export function canAcceptMessage(data: { msgId?: unknown; id?: unknown; cid?: unknown } | null | undefined): boolean {
  const dedupId = messageKey(data);
  if (!dedupId) return true;
  return !recentMessageIds.has(dedupId);
}

export function markMessageAccepted(data: { msgId?: unknown; id?: unknown; cid?: unknown } | null | undefined) {
  const dedupId = messageKey(data);
  if (dedupId) trackRecentMessageId(dedupId);
}

/** 测试/热更新用 */
export function resetMessageDedupeForTest() {
  recentMessageIds.clear();
  recentMessageQueue.length = 0;
}
