/**
 * IM 标识读取（线协议 / 本地消息统一 camelCase）
 */

/** 消息稳定键：优先 msgId */
export function messageKey(msg: { msgId?: unknown; id?: unknown; cid?: unknown } | null | undefined): string {
  if (!msg) return '';
  return String(msg.msgId || msg.id || msg.cid || '');
}

/** 消息发送者 ID */
export function messageFromId(
  msg:
    | {
        fromId?: unknown;
        userId?: unknown;
        fromid?: unknown;
        userid?: unknown;
        uid?: unknown;
      }
    | null
    | undefined
): string {
  if (!msg) return '';
  return String(msg.fromId || msg.userId || msg.fromid || msg.userid || msg.uid || '');
}

/**
 * 会话聊天目标 ID（私聊 peer / 群 groupId）
 * 不用 session 记录主键 id，避免与用户 ID 撞车导致错会话/错头像。
 */
export function sessionPeerId(
  session:
    | {
        type?: unknown;
        sessionType?: unknown;
        groupId?: unknown;
        groupid?: unknown;
        toUserId?: unknown;
        targetUserId?: unknown;
        fromId?: unknown;
        fromid?: unknown;
        userId?: unknown;
      }
    | null
    | undefined
): string {
  if (!session) return '';
  if (session.type === 'group' || session.sessionType === 'group') {
    return String(session.groupId || session.groupid || session.fromId || session.fromid || '');
  }
  return String(session.toUserId || session.targetUserId || session.fromId || session.fromid || session.userId || '');
}
