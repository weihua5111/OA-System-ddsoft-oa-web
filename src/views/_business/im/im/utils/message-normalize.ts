/**
 * IM 消息结构化归一（非 LayIM）
 *
 * 约定：
 * - 文本：content = 文本
 * - 图片/文件/音视频：content 与 fileUrl 均为统一附件相对路径（如 /im/yyyy-MM/xxx）
 * - 元数据走独立字段：fileName / fileSize / url
 * - 入站可短暂读 fromid/cid（后端过渡字段），出站一律 camelCase
 */

import type { ChatType, Message, MessageContentType } from '../types/im';

const MEDIA_TYPES = new Set<string>(['IMAGE', 'FILE', 'VOICE', 'VIDEO']);

export interface ImRealtimePayload {
  type?: string;
  id?: string;
  groupId?: string;
  msgId?: string;
  cid?: string;
  fromId?: string;
  fromid?: string;
  toUserId?: string;
  msgSourceId?: string;
  username?: string;
  fromName?: string;
  avatar?: string;
  fromAvatar?: string;
  content?: unknown;
  contentType?: string;
  timestamp?: number | string;
  fileUrl?: string;
  url?: string;
  fileName?: string;
  fileSize?: number | string;
  replyInfo?: unknown;
  [key: string]: unknown;
}

function asString(value: unknown): string {
  if (value == null) return '';
  return String(value).trim();
}

function asNumber(value: unknown): number | undefined {
  if (value == null || value === '') return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}

function fileNameFromPath(path: string): string {
  if (!path) return '';
  const clean = path.split('?')[0].split('#')[0];
  const seg = clean.split('/').pop() || '';
  try {
    return decodeURIComponent(seg);
  } catch {
    return seg;
  }
}

function normalizeContentType(raw: unknown): MessageContentType {
  const t = asString(raw).toUpperCase();
  if (!t) return 'TEXT';
  if (t === 'ARTICLE') return 'article';
  return t as MessageContentType;
}

function resolveMediaUrl(payload: ImRealtimePayload, content: string, contentType: MessageContentType): string {
  if (!MEDIA_TYPES.has(contentType)) return '';
  const fromFields = asString(payload.fileUrl) || asString(payload.url);
  if (fromFields) return fromFields;
  // content 即相对路径；拒绝任何 LayIM 包装串
  if (!content) return '';
  if (content.startsWith('img[') || content.startsWith('file(')) return '';
  return content;
}

function resolveRichContent(content: string, contentType: MessageContentType): string | unknown {
  if (contentType !== 'DATA' && contentType !== 'article' && contentType !== 'SYS_HELPER') {
    return content;
  }
  if (!content) return [];
  try {
    const parsed = JSON.parse(content);
    return Array.isArray(parsed) ? parsed : [parsed];
  } catch {
    return [];
  }
}

/**
 * 将实时推送 / HTTP DTO 归一为前端 Message。
 * O(1) 字段提取，无正则、无 LayIM 字符串解码。
 */
export function normalizeImMessage(
  payload: ImRealtimePayload,
  options: { currentUserId: string; chatType: ChatType }
): Message | null {
  const msgId = asString(payload.msgId) || asString(payload.cid);
  if (!msgId) return null;

  const fromId = asString(payload.fromId) || asString(payload.fromid);
  const contentType = normalizeContentType(payload.contentType);
  const rawContent = asString(payload.content);
  const mediaUrl = resolveMediaUrl(payload, rawContent, contentType);
  const mine = Boolean(fromId) && fromId === options.currentUserId;

  let peerId = '';
  if (options.chatType === 'group') {
    peerId = asString(payload.groupId) || asString(payload.msgSourceId) || asString(payload.id);
  } else {
    // 单聊：优先用后端权威 toUserId；自己发的消息对方是 toUserId，对方发的消息对方是 fromId
    const dtoTo = asString(payload.toUserId);
    if (mine) {
      peerId = dtoTo || asString(payload.id) || asString(payload.msgSourceId);
    } else {
      peerId = fromId || dtoTo;
    }
  }
  // 历史接口常不带实时推送的 id 字段；缺 peer 时用 fromId 兜底，避免把已落库消息丢掉
  if (!peerId) {
    peerId = fromId || asString(payload.toUserId);
  }
  if (!peerId) return null;

  const ts = asNumber(payload.timestamp) ?? Date.now();
  const fileName = asString(payload.fileName) || (mediaUrl ? fileNameFromPath(mediaUrl) : '');
  const fileSize = asNumber(payload.fileSize);
  const isMedia = MEDIA_TYPES.has(contentType);
  // 媒体消息只用结构化 URL；拒绝 LayIM 包装串回落到 content
  const displayContent = isMedia ? mediaUrl : rawContent;

  const message: Message = {
    msgId,
    cid: msgId,
    fromId,
    fromName: asString(payload.fromName) || asString(payload.username),
    fromAvatar: asString(payload.fromAvatar) || asString(payload.avatar),
    toUserId: peerId,
    msgSourceId: peerId,
    type: options.chatType,
    content: displayContent,
    contentType,
    timestamp: ts,
    readState: mine ? 0 : 1,
    msgReceiveType: 0,
    msgSourceType: 1,
    isWithdraw: contentType === ('withdraw' as MessageContentType) ? '1' : '0',
    mine,
    status: 'ok',
    replyInfo: payload.replyInfo as Message['replyInfo']
  };

  if (mediaUrl) {
    message.fileUrl = mediaUrl;
    message.url = mediaUrl;
  }
  if (fileName) message.fileName = fileName;
  if (fileSize != null) message.fileSize = String(fileSize);

  if (contentType === 'DATA' || contentType === 'article' || contentType === 'SYS_HELPER') {
    message.contentArr = resolveRichContent(rawContent, contentType) as Message['contentArr'];
  }

  return message;
}

/** 解析消息时间戳为毫秒（兼容 number / ISO / `yyyy/MM/dd HH:mm:ss`） */
export function getImMessageTimeMs(
  msg: { timestamp?: unknown; sendTime?: unknown; date?: unknown; createTime?: unknown } | null | undefined
): number {
  if (!msg) return 0;
  const raw = msg.timestamp ?? msg.sendTime ?? msg.date ?? msg.createTime;
  if (raw == null || raw === '') return 0;
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  const asNum = Number(raw);
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    // 纯数字字符串（epoch）
    if (/^\d{10,13}$/.test(trimmed) && Number.isFinite(asNum)) {
      return trimmed.length === 10 ? asNum * 1000 : asNum;
    }
    const normalized = trimmed.includes('T') ? trimmed : trimmed.replace(/-/g, '/');
    const parsed = Date.parse(normalized);
    if (Number.isFinite(parsed)) return parsed;
  } else if (Number.isFinite(asNum)) {
    return asNum;
  }
  return 0;
}

/**
 * 按发送时间升序稳定排序（旧→新），两端浏览器渲染顺序一致。
 * 同毫秒用 msgId 二次排序，避免抖动。
 */
export function sortImMessagesChronological<
  T extends { msgId?: unknown; cid?: unknown; id?: unknown; timestamp?: unknown; sendTime?: unknown }
>(messages: T[] | null | undefined): T[] {
  if (!Array.isArray(messages) || messages.length <= 1) return messages ? [...messages] : [];
  return [...messages].sort((a, b) => {
    const ta = getImMessageTimeMs(a);
    const tb = getImMessageTimeMs(b);
    if (ta !== tb) return ta - tb;
    const ka = String(a?.msgId || a?.cid || a?.id || '');
    const kb = String(b?.msgId || b?.cid || b?.id || '');
    if (ka < kb) return -1;
    if (ka > kb) return 1;
    return 0;
  });
}

/** 会话列表/通知用的短预览 */
export function getImMessagePreview(msg: Pick<Message, 'content' | 'contentType' | 'fileName'>): string {
  const type = String(msg.contentType || 'TEXT').toUpperCase();
  switch (type) {
    case 'IMAGE':
      return '[图片]';
    case 'FILE':
      return `[文件]${msg.fileName || ''}`.trim();
    case 'VIDEO':
      return '[视频]';
    case 'VOICE':
      return '[语音]';
    case 'MERGE_FORWARD':
      return '[聊天记录]';
    default: {
      const text = asString(msg.content);
      return text.length > 80 ? `${text.slice(0, 80)}…` : text || '[消息]';
    }
  }
}

/** 从统一附件路径取文件名（展示用） */
export function getImFileNameFromPath(path?: string | null): string {
  return fileNameFromPath(asString(path));
}
