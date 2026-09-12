/**
 * 离线消息 envelope → 实时 ingest 形状
 * 信封字段见后端 ImOfflineQueueService.buildEnvelope：
 * msgId / fromId / fromUsername / avatar / content / contentType / type / targetId / timestamp
 * 可选：fileUrl / duration（语音等媒体）
 */
export type ImOfflineEnvelope = Record<string, string>;

export function mapOfflineEnvelopeToRealtime(
  envelope: ImOfflineEnvelope,
  currentUserId: string
): Record<string, unknown> | null {
  if (!envelope.msgId) return null;

  const type = envelope.type || 'friend';
  const fromId = envelope.fromId || envelope.fromUserId || '';
  const targetId = envelope.targetId || envelope.toUserId || '';
  const isGroup = type === 'group';
  const contentType = envelope.contentType || 'TEXT';
  const fileUrl = envelope.fileUrl || '';
  const durationRaw = envelope.duration;
  const duration = durationRaw != null && durationRaw !== '' ? Number(durationRaw) : undefined;

  return {
    type,
    id: isGroup ? targetId : fromId || targetId,
    groupId: isGroup ? targetId : undefined,
    msgId: envelope.msgId,
    fromId,
    fromName: envelope.fromUsername || envelope.fromName || '',
    fromAvatar: envelope.avatar || envelope.fromUserPhoto || envelope.fromAvatar || '',
    // 私聊：targetId 多为接收方；群聊：targetId 为 groupId
    toUserId: targetId || (isGroup ? '' : currentUserId),
    content: envelope.content || '',
    contentType,
    fileUrl: fileUrl || undefined,
    url: fileUrl || undefined,
    duration: duration != null && Number.isFinite(duration) && duration > 0 ? Math.round(duration) : undefined,
    timestamp: envelope.timestamp ? Number(envelope.timestamp) : Date.now()
  };
}

export function ingestOfflineEnvelopes(input: {
  envelopes: ImOfflineEnvelope[];
  currentUserId: string;
  onMessage: (msg: Record<string, unknown>) => void;
  warn?: (...args: unknown[]) => void;
}): { success: number; fail: number } {
  let success = 0;
  let fail = 0;
  for (const envelope of input.envelopes) {
    try {
      const msg = mapOfflineEnvelopeToRealtime(envelope, input.currentUserId);
      if (!msg) {
        input.warn?.('[IM WS] 离线消息缺少msgId: envelope=', envelope);
        fail += 1;
        continue;
      }
      input.onMessage(msg);
      success += 1;
    } catch (e) {
      input.warn?.('[IM WS] 处理离线消息失败: envelope=', envelope, 'error=', e);
      fail += 1;
    }
  }
  return { success, fail };
}
